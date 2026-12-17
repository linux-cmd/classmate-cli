import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { seal, unseal } from "./backup.js";
import { Store } from "./store.js";
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
const rev = z.int().min(0).max(999999);
const pairing = z.object({
  port: z.int().min(1).max(65535),
  workspace: z.uuid(),
  revision: rev,
  base: z.string(),
  remote: z.string(),
});
const envelope = z.object({
  workspace: z.uuid(),
  revision: rev,
  content: z.string(),
});
export const pair = (d: Store) => d.read("pair", pairing);
export function syncStatus(d: Store) {
  const p = pair(d);
  return p
    ? "Loopback " +
        p.port +
        " · revision " +
        p.revision +
        " · " +
        (digest(d.snapshot(true)) === p.base ? "unchanged" : "local changes")
    : "Not paired";
}
const conflict =
  "Snapshot conflict. Both copies kept. Export your local backup and download the remote revision separately.";
export class Snapshots {
  constructor(
    private d: Store,
    private port: number,
    private token: string,
  ) {
    if (
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      !/^[-_a-zA-Z0-9]{32,128}$/.test(token)
    )
      throw Error("Check tunnel port and snapshot service credential.");
  }
  private async request(
    path: string,
    signal: AbortSignal,
    body?: string,
    base?: number,
  ) {
    const r = await fetch("http://127.0.0.1:" + this.port + "/v1/" + path, {
      method: body ? "PUT" : "GET",
      body,
      headers: {
        Authorization: "Bearer " + this.token,
        ...(body ? { "If-Match": '"' + base + '"' } : {}),
      },
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    });
    if (r.status === 412) throw Error(conflict);
    if (!r.ok || !r.body)
      throw Error(
        "Snapshot service HTTP " +
          r.status +
          ". Check the SSH tunnel and service key.",
      );
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of r.body) {
      bytes += chunk.length;
      if (bytes > 32000000) throw Error("Snapshot exceeds 32 MB");
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString();
  }
  async head(signal: AbortSignal) {
    const text = await this.request("head", signal);
    if (!/^\d+$/.test(text)) throw Error("Invalid snapshot service");
    return rev.parse(Number(text));
  }
  private async read(n: number, pw: string, signal: AbortSignal) {
    const encrypted = await this.request(String(rev.parse(n)), signal);
    if (!encrypted.startsWith("CM2."))
      throw Error("Expected encrypted snapshot");
    const data = envelope.parse(JSON.parse(unseal(encrypted, pw)));
    if (data.revision !== n) throw Error("Revision mismatch");
    const p = pair(this.d);
    if (
      p &&
      (p.port !== this.port ||
        p.workspace !== data.workspace ||
        (p.revision === n && digest(encrypted) !== p.remote))
    )
      throw Error(conflict);
    return { ...data, remote: digest(encrypted) };
  }
  async push(pw: string, signal: AbortSignal) {
    const d = this.d,
      p = pair(d),
      base = await this.head(signal);
    if (base !== (p?.revision ?? 0) || (p && this.port !== p.port))
      throw Error(conflict);
    if (p) {
      const prev = await this.read(base, pw, signal);
      if (prev.workspace !== p.workspace) throw Error(conflict);
    }
    const workspace = p?.workspace ?? randomUUID(),
      revision = base + 1;
    const content = d.transaction(() => d.snapshot(true));
    const temp = new Store();
    try {
      temp.replace(content, true);
    } finally {
      temp.db.close();
    }
    const payload = seal(JSON.stringify({ workspace, revision, content }), pw);
    if (payload.length > 32000000) throw Error("Snapshot exceeds 32 MB");
    signal.throwIfAborted();
    const saved = await this.request("head", signal, payload, base);
    if (saved !== String(revision))
      throw Error("Unconfirmed write. Inspect remote revision.");
    d.transaction(() => {
      if (JSON.stringify(pair(d)) !== JSON.stringify(p)) throw Error(conflict);
      d.put("pair", pairing, {
        port: this.port,
        base: digest(content),
        revision,
        workspace,
        remote: digest(payload),
      });
    });
    return revision;
  }
  async pull(pw: string, signal: AbortSignal) {
    const d = this.d,
      p = pair(d),
      revision = await this.head(signal);
    if (!revision || revision < (p?.revision ?? 0))
      throw Error("Remote history is empty or older. Pull stopped.");
    const data = await this.read(revision, pw, signal);
    signal.throwIfAborted();
    d.replace(
      data.content,
      true,
      () => {
        const local = d.snapshot(true);
        if (JSON.stringify(pair(d)) !== JSON.stringify(p))
          throw Error(conflict);
        if (
          digest(local) !== digest(data.content) &&
          (p
            ? digest(local) !== p.base
            : JSON.parse(local).rows.length || JSON.parse(local).planner)
        )
          throw Error(conflict);
      },
      () => {
        d.put("pair", pairing, {
          port: this.port,
          base: digest(d.snapshot(true)),
          revision,
          workspace: data.workspace,
          remote: data.remote,
        });
      },
    );
    return revision;
  }
  async recover(n: number, path: string, pw: string, signal: AbortSignal) {
    const { content } = await this.read(n, pw, signal);
    const check = new Store();
    try {
      check.replace(content, true);
      check.backup(path, pw);
    } finally {
      check.db.close();
    }
  }
}
