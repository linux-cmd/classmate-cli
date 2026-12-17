import { z } from "zod";
import { Entry } from "@napi-rs/keyring";
import { randomUUID, createHash } from "node:crypto";
import { resolve4 } from "node:dns/promises";
import { get } from "node:https";
import { setTimeout as sleep } from "node:timers/promises";
import { safeURL, publicAddress, extract } from "./sources.js";
import { safe } from "./format.js";
import type { Store } from "./store.js";

const id = z.string().regex(/^\d{1,20}$/);
const course = z.object({
  id,
  title: z.string().max(240),
  syllabus: z.string().max(6000),
});
const item = z.object({
  key: z.string().max(100),
  course: id,
  title: z.string().max(240),
  body: z.string().max(6000),
  kind: z.enum([
    "Assignment",
    "Quiz",
    "Module",
    "Announcement",
    "Event",
    "Planner",
  ]),
  due: z.number().nullable(),
  available: z.number().nullable(),
  updated: z.number().nullable(),
  status: z.enum([
    "Unknown",
    "Submitted",
    "Not submitted",
    "Missing",
    "Excused",
    "Graded",
  ]),
  grade: z.string().max(100).optional(),
  feedback: z.string().max(2000).optional(),
  url: z.string().max(2048),
});
export const schoolSchema = z
  .object({
    origin: z.string(),
    account: id,
    stamp: z.number(),
    courses: z.array(course).min(1).max(40),
    items: z.array(item).max(15000),
    grades: z.boolean(),
    warnings: z.array(z.string()),
    credential: z.uuid().optional(),
  })
  .refine(
    (s) =>
      s.items.every((i) => s.courses.some((c) => c.id === i.course)) &&
      new Set(s.items.map((i) => i.key)).size === s.items.length,
  );
export type School = z.infer<typeof schoolSchema>;
export type Coursework = z.infer<typeof item>;
export const school = (d: Store) => d.read("school", schoolSchema);
export function institution(raw: string) {
  const u = safeURL(raw);
  if (u.pathname !== "/" || u.search || raw.includes("#"))
    throw Error("Enter the institution HTTPS origin only");
  return u.origin;
}
export function identity(
  origin: string,
  account: string,
  course: string,
  kind: string,
  remote: string,
) {
  return createHash("sha256")
    .update(JSON.stringify([origin, account, course, kind, remote]))
    .digest("hex");
}
type Reply = { status: number; link?: string; retry?: string; body: string };
export type Transport = (
  u: URL,
  token: string,
  signal: AbortSignal,
) => Promise<Reply>;
export const request: Transport = async (u, token, signal) => {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(16000)]);
  const ip = publicAddress(await resolve4(u.hostname));
  deadline.throwIfAborted();
  return new Promise((ok, no) => {
    const req = get(
      u,
      {
        signal: deadline,
        agent: false,
        family: 4,
        lookup: (_h, _o, cb) => cb(null, ip, 4),
        headers: {
          Accept: "application/json+canvas-string-ids",
          "Accept-Encoding": "identity",
          Authorization: "Bearer " + token,
        },
      },
      (r) => {
        const chunks: Buffer[] = [];
        let bytes = 0;
        r.on("data", (c: Buffer) => {
          bytes += c.length;
          if (bytes > 4000000) r.destroy(Error("Oversized response"));
          else chunks.push(c);
        });
        r.on("error", no);
        r.on("end", () =>
          ok({
            status: r.statusCode ?? 0,
            link: r.headers.link?.toString(),
            retry: r.headers["retry-after"]?.toString(),
            body: Buffer.concat(chunks).toString(),
          }),
        );
      },
    );
    req.on("error", no);
  });
};
type Row = Record<string, unknown>;
const record = z.record(z.string(), z.unknown());
const asId = (v: unknown) => id.parse(String(v));
const clean = (s: unknown, n = 240) =>
  safe(typeof s === "string" ? s : "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
function html(s: unknown) {
  if (typeof s !== "string" || !s) return "";
  try {
    return clean(extract(s).text, 6000);
  } catch {
    return "";
  }
}
function date(v: unknown) {
  if (v == null) return null;
  if (typeof v !== "string" || !Number.isFinite(Date.parse(v)))
    throw Error("Invalid Canvas date");
  return Date.parse(v);
}
export function submission(v: unknown, user: string, grades = false) {
  const r = record.safeParse(v);
  if (!r.success || String(r.data.user_id) !== user)
    return { status: "Unknown" as const };
  const a = r.data;
  const status: Coursework["status"] =
    a.excused === true
      ? "Excused"
      : a.missing === true
        ? "Missing"
        : a.workflow_state === "graded"
          ? "Graded"
          : a.submitted_at || a.workflow_state === "submitted"
            ? "Submitted"
            : a.workflow_state === "unsubmitted"
              ? "Not submitted"
              : "Unknown";
  return {
    status,
    grade: grades && status === "Graded" ? clean(a.grade, 100) : undefined,
  };
}
export interface Connector {
  discover(
    signal: AbortSignal,
  ): Promise<{ account: string; courses: z.infer<typeof course>[] }>;
  collect(
    selected: string[],
    grades: boolean,
    signal: AbortSignal,
  ): Promise<School>;
}
class Denied extends Error {}
export class Canvas implements Connector {
  origin: string;
  private bytes = 0;
  constructor(
    origin: string,
    private token: string,
    private transport: Transport = request,
  ) {
    this.origin = institution(origin);
    if (!/^[!-~]{8,2048}$/.test(token))
      throw Error("Invalid Canvas credential");
  }
  private async list(path: string, signal: AbortSignal, single = false) {
    const initial = new URL("/api/v1/" + path, this.origin);
    initial.searchParams.set("per_page", "50");
    let next = initial.href;
    const rows: Row[] = [];
    for (let page = 0; next; page++) {
      signal.throwIfAborted();
      if (page >= 40)
        throw Error("Canvas page limit exceeded. Select fewer courses.");
      const u = safeURL(next);
      if (
        u.origin !== this.origin ||
        u.pathname !== initial.pathname ||
        u.searchParams.has("access_token")
      )
        throw Error("Unsafe Canvas pagination link");
      let res: Reply;
      for (let attempt = 0; ; attempt++) {
        res = await this.transport(u, this.token, signal).catch(() => {
          throw Error(
            "Canvas connection failed or cancelled. Check the public institution URL.",
          );
        });
        if (res.status !== 429 && res.status !== 503) break;
        const delay = Number(res.retry ?? 1);
        if (attempt >= 2 || !Number.isFinite(delay) || delay > 5)
          throw Error("Canvas rate limit or maintenance. Refresh later.");
        await sleep(Math.max(100, 1000 * delay), undefined, { signal });
      }
      signal.throwIfAborted();
      if (res.status === 401)
        throw Error(
          "Canvas credential expired or revoked. Reconnect through your institution.",
        );
      if (res.status === 403 || res.status === 404)
        throw new Denied(
          "Canvas permission unavailable. Try a calendar export.",
        );
      if (res.status !== 200)
        throw Error("Canvas HTTP " + res.status + " · redirects are blocked");
      this.bytes += Buffer.byteLength(res.body);
      if (this.bytes > 24000000 || Buffer.byteLength(res.body) > 4000000)
        throw Error("Canvas size limit. Select fewer courses.");
      try {
        const body = JSON.parse(res.body);
        rows.push(
          ...(single
            ? [record.parse(body)]
            : z.array(record).max(500).parse(body)),
        );
      } catch {
        throw Error("Unexpected Canvas response");
      }
      next = single
        ? ""
        : (res.link?.match(/<([^>]+)>\s*;\s*rel="?next"?/i)?.[1] ?? "");
      if (!next && !single && res.link?.includes('rel="next"'))
        throw Error("Invalid Canvas pagination");
    }
    return rows;
  }
  async discover(signal: AbortSignal) {
    const account = asId(
      (await this.list("users/self/profile", signal, true))[0].id,
    );
    const courses = (
      await this.list(
        "courses?enrollment_type=student&enrollment_state=active&include[]=syllabus_body",
        signal,
      )
    ).map((r) =>
      course.parse({
        id: asId(r.id),
        title: clean(r.name) || "Course " + asId(r.id),
        syllabus: html(r.syllabus_body),
      }),
    );
    if (JSON.stringify(courses).includes(this.token))
      throw Error("Refused echoed Canvas credential");
    return { account, courses };
  }
  async collect(selected: string[], grades: boolean, signal: AbortSignal) {
    const { account, courses: all } = await this.discover(signal);
    const courses = all.filter((c) => selected.includes(c.id));
    if (
      !courses.length ||
      courses.length !== selected.length ||
      courses.length > 40
    )
      throw Error("Choose up to 40 active student courses");
    const items = new Map<string, Coursework>(),
      warnings: string[] = [];
    for (const c of courses) {
      const prefix = "courses/" + c.id + "/",
        base = this.origin + "/" + prefix;
      const optional = async (path: string, name: string, single = false) => {
        try {
          return await this.list(path, signal, single);
        } catch (err) {
          if (!(err instanceof Denied)) throw err;
          warnings.push(c.title + " · " + name + " unavailable");
          return [];
        }
      };
      function add(
        kind: Coursework["kind"],
        r: Row,
        url: string,
        body?: string,
      ) {
        const rid = asId(r.id),
          key = identity(new URL(base).origin, account, c.id, kind, rid);
        const value = item.parse({
          kind,
          key,
          course: c.id,
          url: base + url,
          title: clean(r.name ?? r.title) || kind,
          body: body ?? html(r.description ?? r.message),
          due: date(r.due_at ?? r.start_at ?? r.plannable_date),
          available: date(r.unlock_at),
          updated: date(r.updated_at ?? r.posted_at),
          ...submission(r.submission, account, grades),
        });
        items.set(key, value);
        return value;
      }
      for (const r of await this.list(
        prefix + "assignments?include[]=submission",
        signal,
      )) {
        const path = "assignments/" + asId(r.id);
        const a = add("Assignment", r, path);
        if (grades && a.status === "Graded") {
          const [own] = await optional(
            prefix + path + "/submissions/self?include[]=submission_comments",
            "feedback",
            true,
          );
          if (
            own &&
            String(own.user_id) === account &&
            Array.isArray(own.submission_comments)
          )
            a.feedback = clean(
              own.submission_comments
                .map((x) => clean(x?.comment, 500))
                .join(" "),
              2000,
            );
        }
      }
      for (const r of await optional(prefix + "quizzes", "quizzes"))
        add("Quiz", r, "quizzes/" + asId(r.id));
      for (const r of await optional(
        prefix + "modules?include[]=items",
        "modules",
      )) {
        const parts = Array.isArray(r.items)
          ? r.items
          : await optional(
              prefix + "modules/" + asId(r.id) + "/items",
              "module items",
            );
        add(
          "Module",
          r,
          "modules",
          clean(parts.map((x) => clean(x?.title)).join(" · "), 6000),
        );
      }
      const ctx = "context_codes[]=course_" + c.id;
      for (const r of await optional("announcements?" + ctx, "announcements"))
        if (r.context_code === "course_" + c.id)
          add("Announcement", r, "discussion_topics/" + asId(r.id));
      for (const r of await optional(
        "calendar_events?type=event&" +
          ctx +
          "&start_date=" +
          new Date().toISOString().slice(0, 10) +
          "&end_date=" +
          new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10),
        "calendar",
      ))
        if (r.context_code === "course_" + c.id) add("Event", r, "");
      for (const r of await optional("planner/items?" + ctx, "planner"))
        if (String(r.course_id) === c.id && r.plannable_id) {
          if (
            ["assignment", "quiz", "announcement", "calendar_event"].includes(
              String(r.plannable_type),
            )
          )
            continue;
          const p = record.parse(r.plannable);
          add(
            "Planner",
            {
              id: r.plannable_id,
              title: p.title,
              plannable_date: r.plannable_date,
            },
            "",
            "",
          );
        }
    }
    if (JSON.stringify([courses, ...items.values()]).includes(this.token))
      throw Error("Refused echoed Canvas credential");
    return schoolSchema.parse({
      origin: this.origin,
      account,
      courses,
      stamp: Date.now(),
      items: [...items.values()],
      grades,
      warnings,
    });
  }
}
const key = (uid: string) => new Entry("classmate-canvas", uid);
export function removeSchool(d: Store) {
  const s = school(d);
  if (s?.credential) key(s.credential).deleteCredential();
  d.clear("school");
  d.set("canvasInterval", "off");
}
export function connectSchool(d: Store, data: School, token?: string) {
  if (school(d)) throw Error("Remove the previous connection first");
  const uid = token ? randomUUID() : undefined;
  if (token && uid) {
    const entry = key(uid);
    const sealed = JSON.stringify({
      token,
      origin: data.origin,
      account: data.account,
    });
    entry.setPassword(sealed);
    if (entry.getPassword() !== sealed)
      throw Error("Unlock your system keyring");
  }
  try {
    d.put("school", schoolSchema, { ...data, credential: uid });
  } catch (e) {
    if (uid) key(uid).deleteCredential();
    throw e;
  }
}
export async function refresh(
  d: Store,
  signal: AbortSignal,
  fixture?: Connector,
) {
  const old = school(d);
  if (!old) throw Error("Connect a school first");
  const raw = old.credential ? key(old.credential).getPassword() : null;
  const grant = raw ? JSON.parse(raw) : null;
  const token =
    grant?.origin === old.origin && grant?.account === old.account
      ? grant.token
      : null;
  if (!fixture && !token)
    throw Error("No active credential. Reconnect or use calendar import.");
  const fresh = await (fixture ?? new Canvas(old.origin, token!)).collect(
    old.courses.map((c) => c.id),
    old.grades,
    signal,
  );
  signal.throwIfAborted();
  if (
    old.origin !== fresh.origin ||
    old.account !== fresh.account ||
    fresh.warnings.some((w) => !old.warnings.includes(w)) ||
    old.courses.some(
      (c) =>
        old.items.some((i) => i.course === c.id && i.kind === "Assignment") &&
        !fresh.items.some((i) => i.course === c.id && i.kind === "Assignment"),
    ) ||
    (old.items.length && !fresh.items.length)
  )
    throw Error(
      "Refresh incomplete or account changed. Previous school snapshot kept.",
    );
  d.transaction(() => {
    if (JSON.stringify(school(d)) !== JSON.stringify(old))
      throw Error("School cache changed. Refresh again.");
    d.put("school", schoolSchema, { ...fresh, credential: old.credential });
  });
}
export function example(now = Date.now()) {
  const courses = ["AP Statistics", "AP Physics", "Computer Science"].map(
    (title, i) => ({
      title,
      id: String(i + 1),
      syllabus: [
        "Sampling distributions",
        "Momentum and impulse",
        "Sorting algorithms",
      ][i],
    }),
  );
  const items = courses.map((c, i) => ({
    key: identity("fixture", "0", c.id, "Assignment", "1"),
    kind: "Assignment",
    course: c.id,
    title: ["Sampling exam", "Momentum review", "Sorting lab"][i],
    body: [
      "Compare sampling variability across sample sizes.",
      "Explain conservation of momentum for two interacting carts.",
      "Compare two sorting algorithms on small inputs.",
    ][i],
    due: now + (i + 2) * 86400000,
    available: null,
    updated: now,
    status: "Not submitted",
    url: "",
  }));
  return schoolSchema.parse({
    origin: "Demo · fictional coursework",
    account: "0",
    stamp: now,
    courses,
    items,
    grades: false,
    warnings: [],
  });
}
