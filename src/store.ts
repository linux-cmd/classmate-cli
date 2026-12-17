import { plannerSchema } from "./planner.js";
import { checkSession, sessionSchema } from "./assessment.js";
import { seal, unseal } from "./backup.js";
import { validate, plan, quiz } from "./learn.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
const row = z.object({
  id: z.number().int().positive(),
  kind: z.string(),
  title: z.string(),
  body: z.string(),
  meta: z.string().refine((s) => {
    try {
      return !!JSON.parse(s) && typeof JSON.parse(s) === "object";
    } catch {
      return false;
    }
  }),
  at: z.number().int(),
});
export type Row = z.infer<typeof row>;
function validateLearningRow(r: Row) {
  const m = JSON.parse(r.meta);
  if (Array.isArray(m)) return false;
  switch (r.kind) {
    case "assessment":
      return sessionSchema.safeParse(m).success;
    case "setting":
      return /^(paper|active|profile|thread|unit|step|last|skip:\d+:\d+)$/.test(
        r.title,
      );
    case "course":
      validate(plan.parse(m));
      return true;
    case "quiz": {
      const q = quiz.parse(m.q);
      return (
        q.type !== "MCQ" ||
        (/^[A-F]$/.test(q.answer) && !!q.choices[q.answer.charCodeAt(0) - 65])
      );
    }
    case "attempt":
      return (
        [
          "recall",
          "understanding",
          "application",
          "reasoning",
          "retention",
        ].includes(m.skill) &&
        Number.isFinite(m.score) &&
        m.score >= 0 &&
        m.score <= 1 &&
        Number.isInteger(m.xp) &&
        m.xp >= 0 &&
        m.xp <= 10
      );
    case "card":
      return (
        typeof m.concept === "string" &&
        Number.isFinite(Date.parse(m.state?.due)) &&
        [
          "stability",
          "difficulty",
          "reps",
          "state",
          "scheduled_days",
          "lapses",
          "learning_steps",
        ].every((k) => Number.isFinite(m.state[k]))
      );
    case "lesson":
      return Number.isInteger(m.course) && Number.isInteger(m.i);
    default:
      return ["note", "document", "goal", "chat"].includes(r.kind);
  }
}
export class Store {
  db: DatabaseSync;
  constructor(file = ":memory:") {
    this.db = new DatabaseSync(file);
    this.db.exec("pragma busy_timeout=4000; pragma secure_delete=on;");
    const v = this.db.prepare("pragma user_version").get()!.user_version;
    if (v === 0)
      this.db.exec(`begin immediate;
create table records(id integer primary key autoincrement,kind text not null,title text not null,body text not null,meta text not null check(json_valid(meta)),at integer not null) strict;
create index byKind on records(kind,id);
create virtual table search using fts5(title,body);
create trigger added after insert on records begin insert into search(rowid,title,body) values(new.id,new.title,new.body);end;
create trigger removed after delete on records begin delete from search where rowid=old.id;end;
create trigger changed after update on records begin update search set title=new.title,body=new.body where rowid=new.id;end;
pragma user_version=1;commit;`);
    else if (v !== 1 && v !== 2 && v !== 3)
      throw Error("Unsupported database version");
    if (Number(v) < 2)
      this.transaction(() => {
        if (
          (this.db.prepare("pragma user_version").get()!
            .user_version as number) >= 2
        )
          return;
        this.db.exec(
          "create index timeline on records(kind,at); create index courseLinks on records(json_extract(meta,'$.course')) where kind in ('lesson','assessment'); pragma user_version=2",
        );
      });
    if (Number(v) < 3)
      this.transaction(() => {
        if (this.db.prepare("pragma user_version").get()!.user_version === 3)
          return;
        this.db.exec(
          "create table connected(space text primary key check(space in ('school','planner','pair')), data text not null check(json_valid(data))) strict; pragma user_version=3",
        );
      });
  }
  read<T>(space: string, schema: z.ZodType<T>): T | undefined {
    const r = this.db
      .prepare("select data from connected where space=?")
      .get(space);
    return r ? schema.parse(JSON.parse(String(r.data))) : undefined;
  }
  put<T>(space: string, schema: z.ZodType<T>, value: T) {
    this.db
      .prepare(
        "insert into connected values(?,?) on conflict(space) do update set data=excluded.data",
      )
      .run(space, JSON.stringify(schema.parse(value)));
  }
  clear(space: string) {
    this.db.prepare("delete from connected where space=?").run(space);
  }
  transaction<T>(fn: () => T) {
    this.db.exec("begin immediate");
    try {
      const value = fn();
      this.db.exec("commit");
      return value;
    } catch (e) {
      this.db.exec("rollback");
      throw e;
    }
  }
  add(kind: string, title: string, body = "", meta: object = {}) {
    return Number(
      this.db
        .prepare(
          "insert into records(kind,title,body,meta,at) values(?,?,?,?,?)",
        )
        .run(kind, title, body, JSON.stringify(meta), Date.now())
        .lastInsertRowid,
    );
  }
  update(r: Row, body: string, meta = JSON.parse(r.meta)) {
    if (
      !this.db
        .prepare(
          "update records set body=?,meta=? where id=? and meta=? and body=?",
        )
        .run(body, JSON.stringify(meta), r.id, r.meta, r.body).changes
    )
      throw Error("Record changed. Reopen it.");
  }
  list(kind: string) {
    return this.db
      .prepare("select * from records where kind=? order by id desc")
      .all(kind) as Row[];
  }
  find(q: string) {
    return this.db
      .prepare(
        "select * from records where kind!='setting' and id in(select rowid from search where search match ? order by rank limit 25)",
      )
      .all('"' + q.replaceAll('"', '""') + '"') as Row[];
  }
  get(id: number, kind?: string) {
    const r = this.db.prepare("select * from records where id=?").get(id) as
      Row | undefined;
    if (!r || (kind && r.kind !== kind))
      throw Error("Select a valid " + (kind ?? "record") + " ID");
    return r;
  }
  pref(k: string, fallback = "") {
    return this.list("setting").find((r) => r.title === k)?.body ?? fallback;
  }
  set(k: string, v: string) {
    const r = this.list("setting").find((r) => r.title === k);
    if (r) this.update(r, v);
    else this.add("setting", k, v);
  }
  snapshot(portable = false) {
    const planner = this.read("planner", plannerSchema);
    return JSON.stringify({
      planner:
        portable && planner
          ? {
              ...planner,
              calendar: [],
              tasks: planner.tasks.filter((t) => !t.source),
              blocks: planner.blocks.filter((b) =>
                planner.tasks.some((t) => t.id === b.task && !t.source),
              ),
            }
          : planner,
      version: 1,
      rows: this.db
        .prepare(
          "select * from records where kind!='setting' or title in ('paper','active','profile','thread','last','unit','step') or title like 'skip:%' order by id",
        )
        .all(),
    });
  }
  backup(path: string, password?: string) {
    const raw = this.snapshot();
    writeFileSync(path, password === undefined ? raw : seal(raw, password), {
      flag: "wx",
      mode: 0o600,
    });
  }
  restore(path: string, password?: string) {
    this.replace(unseal(readFileSync(path, "utf8"), password));
  }
  replace(
    raw: string,
    sync = false,
    confirm?: () => void,
    commit?: () => void,
  ) {
    const data = z
      .object({
        planner: plannerSchema.optional(),
        version: z.literal(1),
        rows: z.array(row.refine(validateLearningRow)),
      })
      .parse(JSON.parse(raw));
    this.transaction(() => {
      confirm?.();
      const prefs = this.list("setting").filter(
        (r) =>
          (sync &&
            !/^(paper|active|profile|thread|last|unit|step|skip:.*)$/.test(
              r.title,
            )) ||
          r.title.startsWith("speech") ||
          r.title === "voice" ||
          r.title === "theme",
      );
      this.db.exec("delete from records");
      for (const r of data.rows)
        this.db
          .prepare("insert into records values(?,?,?,?,?,?)")
          .run(r.id, r.kind, r.title, r.body, r.meta, r.at);
      for (const r of data.rows) {
        const m = JSON.parse(r.meta);
        if (
          ["assessment", "lesson", "quiz"].includes(r.kind) &&
          (r.kind !== "quiz" || m.course != null)
        ) {
          if (r.kind === "assessment") checkSession(r, this);
          const units = plan.parse(
            JSON.parse(this.get(m.course, "course").meta),
          ).units;
          if (r.kind !== "assessment" && !units[m.i])
            throw Error("Invalid unit reference");
        }
        if (r.kind === "attempt" && m.quiz) this.get(m.quiz, "quiz");
        if (r.kind === "attempt" && m.session)
          this.get(m.session, "assessment");
      }
      if (
        sync &&
        (data.planner?.calendar.length ||
          data.planner?.tasks.some((t) => t.source))
      )
        throw Error("Unexpected school or calendar data");
      const local = this.read("planner", plannerSchema);
      if (sync && local) {
        const own = local.tasks.filter((t) => t.source);

        const merged = data.planner ?? { ...local, blocks: [], tasks: [] };
        merged.calendar = local.calendar;
        merged.tasks = [...merged.tasks, ...own];
        merged.blocks.push(
          ...local.blocks.filter((b) => own.some((t) => t.id === b.task)),
        );
        this.put("planner", plannerSchema, merged);
      } else if (data.planner) this.put("planner", plannerSchema, data.planner);
      else this.clear("planner");
      for (const r of prefs) this.set(r.title, r.body);
      if (this.pref("paper"))
        this.get(Number(this.pref("paper")), "assessment");
      if (this.pref("active")) this.get(Number(this.pref("active")), "course");
      commit?.();
    });
  }
}
