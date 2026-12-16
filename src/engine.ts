import {
  cloud,
  provider,
  usage,
  type Provider,
  type Delta,
} from "./provider.js";
import { Store, type Row } from "./store.js";
export const summary = (rows: Row[]) =>
  rows.map((r) => "#" + r.id + "  " + r.title.slice(0, 85)).join("\n") ||
  "Nothing here yet.";
export class Engine {
  constructor(
    public db: Store,
    private custom?: Provider,
  ) {}
  get name() {
    return this.db.pref("provider", "Offline");
  }
  get ai() {
    return (
      this.custom ??
      provider(
        this.name,
        this.db.pref("model", "auto"),
        this.db.pref("host") || undefined,
      )
    );
  }
  async run(
    line: string,
    signal = new AbortController().signal,
    delta: Delta = () => {},
  ): Promise<string> {
    const db = this.db;
    const [cmd, ...words] = line.trim().split(/\s+/),
      arg = words.join(" "),
      id = Number(words[0]);
    switch (cmd) {
      case "/status": {
        const s = await cloud.getSession();
        return (
          this.name +
          " · ChatGPT " +
          s.status +
          " " +
          (s.profileLabel ?? "") +
          " · plan " +
          (s.sharing ? "authorized" : "unavailable")
        );
      }
      case "/login":
        if (arg !== "consent")
          return "Sign in with ChatGPT · /login consent opens your browser and tests one request using your ChatGPT allowance.";
        if (!(await cloud.signIn({ signal, reconsent: true })).sharing)
          return "Identity only. Enable plan use and reconnect.";
        return this.run("/cloud", signal, delta);
      case "/cloud":
        if (!(await cloud.getSession()).sharing)
          throw Error("Authorize with /login consent");
        await provider("ChatGPT").ask("Reply OK", signal, () => {});
        db.set("provider", "ChatGPT");
        db.set("model", "auto");
        return "ChatGPT plan verified · /usage to manage";
      case "/logout":
        if (this.name === "ChatGPT") db.set("provider", "Offline");
        await cloud.disconnect();
        return "Disconnected";
      case "/usage":
        await usage();
        return "Opened ChatGPT usage settings";
      case "/ollama": {
        const list = await provider("Ollama", "auto", arg || undefined).models(
          signal,
        );
        if (!list.length) throw Error("Install an Ollama chat model");
        db.set("host", arg);
        db.set("provider", "Ollama");
        db.set("model", "auto");
        return "Ollama connected\n" + list.join("\n");
      }
      case "/models":
        return (await this.ai.models(signal)).join("\n");
      case "/model":
        if (arg !== "auto" && !(await this.ai.models(signal)).includes(arg))
          throw Error("See /models");
        db.set("model", arg);
        return arg;
      case "/history":
        return summary(db.list("chat").slice(0, 20));
      case "/open": {
        const r = db.get(id);
        return r.title + "\n\n" + r.body;
      }
      case "/new":
        db.set("thread", crypto.randomUUID());
        return "New session";
      default: {
        if (cmd.startsWith("/") && !["/ask", "/quick"].includes(cmd))
          throw Error("Unknown command");
        const question = cmd.startsWith("/") ? arg : line;
        const thread = db.pref("thread", "first");
        const history =
          cmd === "/ask"
            ? db
                .list("chat")
                .filter((r) => JSON.parse(r.meta).thread === thread)
                .slice(0, 4)
                .reverse()
                .map((r) => r.title + "\n" + r.body)
                .join("\n")
                .slice(-6000)
            : "";
        const answer = await this.ai.ask(
          history +
            "\nTeach accurately. Check your assumptions. Give a concrete example and a short self-check.\n" +
            question,
          signal,
          delta,
        );
        signal.throwIfAborted();
        db.add("chat", question, answer, { thread, provider: this.name });
        return answer;
      }
    }
  }
}
