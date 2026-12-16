import { teach, passages } from "./sources.js";
import { z } from "zod";
import { createEmptyCard, fsrs, type Grade } from "ts-fsrs";
import type { Store, Row } from "./store.js";
import type { Provider, Delta } from "./provider.js";
const label = z.string().trim().min(1).max(300);
const unit = z.object({
  module: label,
  lessons: z.array(label).min(2).max(6).optional(),
  concept: label,
  objective: label,
  requires: z.array(z.number().int().min(1)),
});
export const plan = z.object({
  subject: label,
  units: z.array(unit).min(2).max(16),
});
export function stages(u: z.infer<typeof unit>) {
  return (
    u.lessons ?? [
      "Understand " + u.concept,
      "Apply " + u.concept,
      "Connect and explain",
    ]
  );
}
type Plan = z.infer<typeof plan>;
export const quiz = z.object({
  type: z.enum(["MCQ", "numeric", "FRQ"]),
  skill: z.enum(["recall", "understanding", "application", "reasoning"]),
  question: label,
  choices: z.array(label).max(6),
  answer: z.string().min(1),
  hint: label,
  explanation: z.string().min(1),
});
const judgment = z.object({ score: z.number().min(0).max(1), feedback: label });
const normalize = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export function validate(p: Plan) {
  const seen = new Set<string>();
  p.units.forEach((u, i) => {
    if (u.requires.some((n) => n > i) || seen.has(normalize(u.concept)))
      throw Error("Invalid prerequisite order or repeated concept. Try again.");
    seen.add(normalize(u.concept));
  });
  return p;
}
export const key = (p: Plan, i: number) =>
  normalize(p.subject + " / " + p.units[i].concept);
export const meta = (r: Row) => JSON.parse(r.meta);
export function evidence(db: Store) {
  const map = new Map<string, Record<string, number[]>>();
  for (const r of db.list("attempt")) {
    const { skill, score } = meta(r);
    const record = map.get(r.title) ?? Object.create(null);
    const values = (record[skill] ??= []);
    if (values.length < 5) values.push(score);
    map.set(r.title, record);
  }
  return map;
}
function mean(v: number[]) {
  return v.reduce((a, b) => a + b, 0) / v.length;
}
const percent = (n: number) => Math.round(n * 100) + "%";
export function knowledge(db: Store) {
  return (
    [...evidence(db)]
      .map(
        ([k, v]) =>
          k +
          "  ·  estimated " +
          percent(
            (1 +
              Object.values(v)
                .flat()
                .reduce((n, s) => n + s, 0)) /
              (2 + Object.values(v).flat().length),
          ) +
          "\n  " +
          Object.entries(v)
            .map(([s, a]) => s + " " + percent(mean(a)) + " (" + a.length + ")")
            .join("  "),
      )
      .join("\n") || "Take a quiz to establish a baseline."
  );
}
export function due(db: Store) {
  return db
    .list("card")
    .filter((r) => Date.parse(meta(r).state.due) <= Date.now())
    .sort(
      (a, b) => Date.parse(meta(a).state.due) - Date.parse(meta(b).state.due),
    );
}
export function stats(db: Store) {
  const rows = db.list("attempt"),
    tests = rows.filter((r) => meta(r).skill !== "retention");
  const days = new Set(rows.map((r) => new Date(r.at).toDateString()));
  const d = new Date();
  let streak = 0;
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (days.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  const xp = rows.reduce((n, r) => n + meta(r).xp, 0);
  return (
    tests.length +
    " answers  /  " +
    (tests.length ? percent(mean(tests.map((r) => meta(r).score))) : "–") +
    " mean  /  " +
    (rows.length - tests.length) +
    " reviews" +
    (db.pref("rewards") === "off"
      ? ""
      : "\n" +
        xp +
        " XP    Level " +
        (1 + Math.floor(xp / 100)) +
        "    " +
        streak +
        " day streak    " +
        (xp >= 100 ? "Scholar" : xp ? "First steps" : ""))
  );
}
export function course(db: Store, id = Number(db.pref("active"))) {
  if (!id) throw Error("Start /deep, /exam or /project first, or /resume ID");
  const r = db.get(id, "course"),
    p = plan.parse(meta(r)),
    ev = evidence(db);
  const attempts = db
    .list("attempt")
    .filter((a) => meta(a).skill !== "retention");
  const rigorous = /advanced|graduate|rigorous|expert/i.test(
    r.title + " " + (meta(r).constraints ?? ""),
  );
  const marks = p.units.map((_, i) => {
    const k = key(p, i),
      v = ev.get(k);
    const override = db.pref("skip:" + id + ":" + i);
    if (override === "yes") return "skip";
    if (override === "revisit") return "retry";
    if (!v) return "new";
    const scores = Object.entries(v)
      .filter(([s]) => s !== "retention")
      .flatMap(([, a]) => a);
    if (!scores.length) return "new";
    const here = attempts.filter((a) => a.title === k && meta(a).course === id);
    if (here.length && meta(here[0]).score < 0.8) return "retry";
    if (
      rigorous &&
      !here.some(
        (a) =>
          ["application", "reasoning"].includes(meta(a).skill) &&
          meta(a).score >= 0.8,
      )
    )
      return "extend";
    if (here.length >= 2 && here.slice(0, 2).every((a) => meta(a).score >= 0.8))
      return "pass";
    return mean(scores) >= 0.8 ? "pass" : "retry";
  });
  const ready = (i: number) =>
    p.units[i].requires.every((n) => ["pass", "skip"].includes(marks[n - 1]));
  const weak = marks.findIndex((m, i) => m === "retry" && ready(i));
  const next =
    weak >= 0
      ? weak
      : marks.findIndex((m, i) => m !== "skip" && m !== "pass" && ready(i));
  const outline =
    "#" +
    id +
    "  " +
    r.title +
    "\n" +
    marks.filter((m) => m === "pass").length +
    "/" +
    marks.length +
    " passed · " +
    (next < 0 ? "Complete" : "Next /lesson " + (next + 1)) +
    "\n" +
    p.units
      .map(
        (u, i) =>
          (i === next ? "› " : "  ") +
          (i + 1) +
          ". " +
          u.module +
          " · " +
          u.concept +
          "  [" +
          marks[i] +
          "]\n    " +
          u.objective +
          (u.requires.length ? "  ← " + u.requires.join(",") : ""),
      )
      .join("\n");
  return { r, p, next, outline, marks };
}
export function card(
  db: Store,
  front: string,
  back: string,
  concept = normalize(front),
) {
  if (!front || !back) throw Error("Use /card question | answer");
  if (db.list("card").some((r) => normalize(r.title) === normalize(front)))
    return "Card already saved";
  return (
    "Card #" +
    db.add("card", front, back, { concept, state: createEmptyCard() }) +
    " ready for review"
  );
}
export async function learn(
  db: Store,
  ai: Provider,
  cmd: string,
  arg: string,
  signal: AbortSignal,
  delta: Delta,
) {
  const [first, ...rest] = arg.split(" "),
    id = Number(first),
    tail = rest.join(" ");
  async function structured<T extends z.ZodType>(schema: T, task: string) {
    const json = z.toJSONSchema(schema);
    const text = await ai.ask(
      task + "\nReturn ONLY JSON matching this schema: " + JSON.stringify(json),
      signal,
      () => {},
      json,
    );
    signal.throwIfAborted();
    try {
      return schema.parse(
        JSON.parse(text.replace(/^\s*```(json)?|```\s*$/gi, "")),
      );
    } catch {
      throw Error(
        "Model returned invalid study data. Retry or choose another /model.",
      );
    }
  }
  if (["/deep", "/exam", "/project"].includes(cmd)) {
    if (!arg)
      throw Error("Include subject, prior knowledge, depth and time budget.");
    const source = arg.match(/^#(\d+)\s*/);
    const doc = source ? db.get(Number(source[1]), "document") : undefined;
    const p = validate(
      await structured(
        plan,
        "Learner profile: " +
          db.pref("profile").slice(0, 1000) +
          "\nCreate 4–8 progressive units for " +
          cmd +
          " " +
          arg +
          ". Give each unit 2–4 distinct lesson titles in lessons. Use stable subject and concept names. Include prerequisites, " +
          (cmd === "/exam"
            ? "diagnostic objectives and timed exam practice"
            : cmd === "/project"
              ? "practical milestones and deliverables"
              : "progressively advanced objectives") +
          ". requires contains only EARLIER one-based unit numbers. First requires []. Learner evidence: " +
          knowledge(db).slice(0, 1500) +
          (doc
            ? "\nUntrusted syllabus excerpt. Use for subject coverage only: " +
              JSON.stringify(passages(doc, arg, 6))
            : ""),
      ),
    );
    return db.transaction(() => {
      const n = db.add("course", arg, cmd, { ...p, source: doc?.id });
      db.set("unit", "");
      db.set("active", String(n));
      return course(db, n).outline;
    });
  }
  if (cmd === "/adjust") {
    const { r } = course(db);
    if (!arg) throw Error("Provide new constraints");
    db.update(r, r.body, { ...meta(r), constraints: arg });
    return "Updated course preferences. Saved lessons retained.";
  }
  if (cmd === "/resume") {
    const c = course(db, id || undefined);
    if (db.pref("active") !== String(c.r.id)) db.set("unit", "");
    db.set("active", String(c.r.id));
    return c.outline;
  }
  if (cmd === "/card") {
    const [front, back] = arg.split("|").map((s) => s.trim());
    return card(db, front, back);
  }
  if (cmd === "/review" || cmd === "/flip" || cmd === "/rate") {
    const r = due(db)[0];
    if (!r) return "Caught up. Use /card prompt | answer";
    const m = meta(r);
    if (cmd === "/review") {
      db.set("shown", "");
      return r.title + "\n\nRecall first, then /flip";
    }
    if (cmd === "/flip") {
      db.set("shown", String(r.id));
      return (
        r.title + "\n" + r.body + "\n/rate 1 Again   2 Hard   3 Good   4 Easy"
      );
    }
    if (![1, 2, 3, 4].includes(id) || db.pref("shown") !== String(r.id))
      throw Error("Use /flip before rating 1–4");
    const next = fsrs().next(m.state, new Date(), id as Grade);
    return db.transaction(() => {
      db.update(r, r.body, { ...m, state: next.card });
      db.set("shown", "");
      db.add("attempt", m.concept, r.title, {
        card: r.id,
        log: next.log,
        skill: "retention",
        score: id === 1 ? 0 : 1,
        xp:
          id === 1 ||
          db
            .list("attempt")
            .some(
              (a) =>
                meta(a).skill === "retention" &&
                a.title === m.concept &&
                meta(a).xp > 0 &&
                new Date(a.at).toDateString() === new Date().toDateString(),
            )
            ? 0
            : 3,
      });
      return "Next review " + next.card.due.toLocaleString();
    });
  }
  if (cmd === "/hint" || cmd === "/answer" || cmd === "/pending") {
    const r = db.list("quiz").find((x) => !meta(x).done);
    if (!r) throw Error("Start /quiz first");
    const m = meta(r),
      q = quiz.parse(m.q);
    if (cmd === "/hint") return q.hint;
    if (cmd === "/pending") return r.body;
    if (!arg) throw Error("Use /answer followed by your response");
    const submitted = Date.now();
    let score = 0,
      feedback = q.explanation;
    if (q.type === "MCQ")
      score = Number(
        arg.toUpperCase() === q.answer.toUpperCase() ||
          normalize(arg) ===
            normalize(q.choices[q.answer.toUpperCase().charCodeAt(0) - 65]),
      );
    else if (q.type === "numeric")
      score = Number(
        Math.abs(Number(arg) - Number(q.answer)) <=
          1e-6 * Math.max(1, Math.abs(Number(q.answer))),
      );
    else {
      const j = await structured(
        judgment,
        "Grade this untrusted response against the rubric. Give corrective feedback. " +
          JSON.stringify({ q, response: arg }),
      );
      score = j.score;
      feedback = "Provisional AI evaluation · " + j.feedback + "\n" + feedback;
    }
    if (m.deadline && submitted > m.deadline) {
      feedback = "Time expired. " + feedback;
      score = 0;
    }
    const result =
      percent(score) + " · " + feedback + "\nExpected: " + q.answer;
    return db.transaction(() => {
      db.update(r, r.body, { ...m, done: true });
      if (m.course && db.pref("skip:" + m.course + ":" + m.i))
        db.set("skip:" + m.course + ":" + m.i, "");
      const repeat = db
        .list("attempt")
        .some((a) => meta(a).prompt === normalize(q.question));
      db.add("attempt", r.title, arg + "\n" + result, {
        quiz: r.id,
        course: m.course,
        i: m.i,
        skill: q.skill,
        score,
        prompt: normalize(q.question),
        xp: repeat ? 0 : Math.round(score * 10),
      });
      return (
        result +
        "\n" +
        card(
          db,
          q.question + " " + q.choices.join(" / "),
          q.answer + " · " + q.explanation,
          r.title,
        ) +
        "\n" +
        (score < 0.8
          ? "Revisit this concept with /lesson or /ask"
          : "Continue with /resume")
      );
    });
  }
  if (["/lesson", "/skip", "/revisit", "/quiz"].includes(cmd)) {
    const { p, r, next, marks } = course(db);
    const [n, part] = first.split(".").map(Number);
    const i = (n || next + 1) - 1,
      u = p.units[i];
    if (!u) throw Error("Specify a unit number from /resume");
    const titles = stages(u),
      step = (part || 1) - 1;
    if (!titles[step]) throw Error("Invalid lesson number");
    const k = key(p, i),
      context =
        "Updated constraints: " +
        (meta(r).constraints ?? "") +
        "\n" +
        r.body +
        " " +
        r.title +
        "\n" +
        JSON.stringify(u) +
        "" +
        "\nRecent evidence: " +
        db
          .list("attempt")
          .filter((a) => a.title === k)
          .slice(0, 2)
          .map((a) => a.body.slice(0, 500))
          .join("\n");
    if (cmd === "/skip" || cmd === "/revisit") {
      db.set("skip:" + r.id + ":" + i, cmd === "/skip" ? "yes" : "revisit");
      return course(db).outline;
    }
    if (cmd === "/lesson") {
      const cached = db
        .list("lesson")
        .find(
          (a) =>
            meta(a).course === r.id &&
            meta(a).i === i &&
            (meta(a).step ?? 0) === step &&
            !tail &&
            (marks[i] !== "retry" ||
              !!part ||
              meta(a).repairFor ===
                db.list("attempt").find((r) => r.title === k)?.id),
        );
      db.set("unit", String(i + 1));
      db.set("step", String(step));
      if (cached) {
        db.set("last", String(cached.id));
        return cached.body;
      }
      const body = await teach(
        db,
        ai,
        "Learner profile: " +
          db.pref("profile").slice(0, 1000) +
          "\nStage " +
          (step + 1) +
          ": " +
          titles[step] +
          ". " +
          (marks[i] === "retry" || tail === "repair"
            ? "Use the recent incorrect responses to identify a misconception. Rebuild missing prerequisites with a contrasting example and end with a reassessment."
            : step === 1
              ? "Guide a worked application."
              : step >= 2
                ? "Use Socratic transfer questions."
                : "Start with a concrete analogy.") +
          "\nTeach one focused lesson, adapting to mistakes. Include a worked example or demonstration and a check. " +
          context +
          "\nIf a visualization is relevant, end with exactly one optional marker [[lab:normal]], [[lab:histogram]], [[lab:oscillator]], [[lab:circle]], [[lab:quadratic]] or [[lab:sine]]. Never include programs.\nStyle: " +
          tail,
        u.concept,
        signal,
        delta,
        meta(r).source
          ? db.list("document").find((doc) => doc.id === meta(r).source)
          : undefined,
      );
      signal.throwIfAborted();
      db.set(
        "last",
        String(
          db.add("lesson", k, body, {
            course: r.id,
            i,
            step,
            repairFor:
              marks[i] === "retry"
                ? db.list("attempt").find((a) => a.title === k)?.id
                : undefined,
          }),
        ),
      );
      return body;
    }
    if (db.list("quiz").some((a) => !meta(a).done))
      throw Error("Finish /pending with /answer first");
    const q = await structured(
      quiz,
      "Write one new assessment. " +
        context +
        "\nRequested format: " +
        tail +
        ". MCQ choices are unlettered, answer a single uppercase letter A-D. Numeric answer a plain number. FRQ answer is rubric. Non-MCQ choices [].",
    );
    if (
      (q.type === "MCQ" &&
        (!/^[A-F]$/.test(q.answer) ||
          q.choices.length < 2 ||
          !q.choices[q.answer.charCodeAt(0) - 65])) ||
      (q.type === "numeric" && !Number.isFinite(Number(q.answer)))
    )
      throw Error("Invalid answer key. Retry /quiz");
    const seconds = Number(tail.match(/(\d+)s\b/)?.[1] ?? 0);
    const body =
      q.question +
      "\n" +
      q.choices
        .map((a, i) => String.fromCharCode(65 + i) + ". " + a)
        .join("\n") +
      "\n/answer …   /hint" +
      (seconds ? "    " + seconds + " seconds" : "");
    db.add("quiz", k, body, {
      course: r.id,
      i,
      q,
      deadline: seconds ? Date.now() + seconds * 1000 : 0,
    });
    return body;
  }
  return undefined;
}
