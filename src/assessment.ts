import { calculate, compare } from "./math.js";
import { z } from "zod";
import {
  mean,
  median,
  sampleStandardDeviation,
  sampleVariance,
  sum,
} from "simple-statistics";
import { course, meta, key, card } from "./learn.js";
import type { Store, Row } from "./store.js";
import type { Provider } from "./provider.js";
const short = z.string().trim().min(1).max(1500);
const question = z.object({
  type: z.enum(["MCQ", "numeric", "short", "essay", "FRQ", "reasoning"]),
  skill: z.enum(["recall", "understanding", "application", "reasoning"]),
  question: short,
  choices: z.array(short).max(6),
  answer: short,
  hint: short,
  explanation: short,
  rubric: short,
  calculation: z.enum([
    "none",
    "mean",
    "median",
    "sample SD",
    "sample variance",
    "sum",
    "range",
    "derivative",
  ]),
  values: z.array(z.number().min(-1e8).max(1e8)).max(30),
});
const review = z.object({
  score: z.number().min(0).max(1),
  feedback: short,
  uncertain: z.boolean(),
});
const item = question.extend({
  unit: z.number().int().positive(),
  response: z.string(),
  flag: z.boolean(),
  verified: z.boolean(),
  grade: review.optional(),
});
const mode = z.enum(["exam", "diagnostic", "practice"]);
export const sessionSchema = z.object({
  version: z.literal(1),
  course: z.number().int().positive(),
  mode,
  status: z.enum(["building", "active", "paused", "grading", "complete"]),
  topics: z.array(z.number().int().positive()).min(1).max(100),
  format: z.string(),
  seconds: z.number().int().nonnegative(),
  deadline: z.number(),
  started: z.number(),
  submitted: z.number(),
  cursor: z.number().int().nonnegative(),
  items: z.array(item).max(100),
  edits: z.array(
    z.object({ index: z.number(), answer: z.string(), at: z.number() }),
  ),
});
type Session = z.infer<typeof sessionSchema>;
type Q = z.infer<typeof item>;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const pct = (s: number) => Math.round(s * 100) + "%";
const numberPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
export function verify(raw: unknown, unit: number): Q {
  const q = question.parse(raw);
  let verified = false;
  if (q.type === "MCQ") {
    if (
      q.choices.length < 2 ||
      !/^[A-F]$/.test(q.answer) ||
      !q.choices[q.answer.charCodeAt(0) - 65] ||
      new Set(q.choices.map(norm)).size !== q.choices.length ||
      q.choices.some((x) => /^(all|none) of (the )?above/i.test(x))
    )
      throw Error("Ambiguous choices or invalid key");
  } else if (q.choices.length) throw Error("Unexpected choices");
  if (q.calculation === "derivative") {
    if (
      q.type !== "reasoning" ||
      q.values.length < 2 ||
      q.values.length > 9 ||
      q.values.some((v) => !Number.isSafeInteger(v))
    )
      throw Error("Use integer polynomial coefficients");
    const input = q.values.map((v, i) => v + (i ? "*x^" + i : "")).join("+");
    q.question =
      "Differentiate " +
      calculate(input) +
      " over the reals. Give a polynomial.";
    q.answer = calculate("diff " + input);
    q.explanation = "Exact power rule applied to each coefficient.";
    q.hint =
      "Reduce each positive exponent by one and multiply by its original value.";
    q.rubric = "Exact polynomial identity";
    verified = true;
  } else if (q.type === "numeric") {
    if (q.calculation !== "none") {
      if (q.values.length < 2) throw Error("Missing data for calculation");
      const answer = {
        mean: mean,
        median,
        "sample SD": sampleStandardDeviation,
        "sample variance": sampleVariance,
        sum,
        range: (a: number[]) => Math.max(...a) - Math.min(...a),
      }[q.calculation](q.values);
      q.question =
        "Compute the " +
        q.calculation +
        " of [" +
        q.values.join(", ") +
        "]. Give at least 6 decimal places if needed.";
      q.answer = String(answer);
      q.explanation =
        "Computed locally from the listed data using " + q.calculation + ".";
      q.hint =
        q.calculation === "median"
          ? "Order the observations first."
          : q.calculation === "mean"
            ? "Divide the sum by the count."
            : q.calculation === "sum"
              ? "Add the observations."
              : q.calculation === "range"
                ? "Compare extremes."
                : "Use n − 1 in the variance denominator.";
      verified = true;
    }
    if (!numberPattern.test(q.answer) || !Number.isFinite(Number(q.answer)))
      throw Error("Invalid numerical answer");
  }
  return { ...q, unit, response: "", flag: false, verified };
}
export function checkSession(r: Row, db: Store) {
  const m = sessionSchema.parse(meta(r)),
    p = course(db, m.course).p;
  if (
    m.topics.some((n) => !p.units[n - 1]) ||
    m.items.length > m.topics.length ||
    m.items.some(
      (q, i) =>
        q.unit !== m.topics[i] ||
        verify(q, q.unit).answer !== q.answer ||
        q.verified !==
          (q.calculation === "derivative" ||
            (q.type === "numeric" && q.calculation !== "none")) ||
        (m.status === "complete" && !q.grade),
    ) ||
    m.cursor >= m.topics.length ||
    (m.status !== "building" && m.items.length !== m.topics.length)
  )
    throw Error("Invalid assessment references");
  return m;
}
export async function generate<T extends z.ZodType>(
  ai: Provider,
  schema: T,
  prompt: string,
  signal: AbortSignal,
) {
  const spec = z.toJSONSchema(schema);
  const raw = await ai.ask(
    prompt + "\nReturn JSON only: " + JSON.stringify(spec),
    signal,
    () => {},
    spec,
  );
  signal.throwIfAborted();
  try {
    return schema.parse(
      JSON.parse(raw.trim().replace(/^```(?:json)?|```$/gi, "")),
    );
  } catch {
    throw Error(
      "Invalid assessment data. Resume to retry the unfinished batch.",
    );
  }
}
export function sheet(db: Store, id = Number(db.pref("paper"))) {
  const row = db.get(id, "assessment"),
    m = sessionSchema.parse(meta(row));
  return {
    row,
    m,
    q: m.items[m.cursor],
    expired: !!m.deadline && Date.now() >= m.deadline,
  };
}
export function promptFor(m: Session) {
  if (m.status === "complete") return "Completed";
  if (m.status === "paused") return "Paused · resume when ready";
  const q = m.items[m.cursor];
  return [
    m.mode.toUpperCase() +
      "   " +
      (m.cursor + 1) +
      " / " +
      m.items.length +
      (q.flag ? "   ⚑ Flagged" : "") +
      (m.deadline
        ? "    Due " + new Date(m.deadline).toLocaleTimeString()
        : ""),
    m.items.filter((x) => x.response).length +
      " answered · " +
      m.items.filter((x) => x.flag).length +
      " flagged · " +
      (q.verified ? "Local calculation" : "Generated · unverified"),
    q.question,
    ...q.choices.map((v, i) => String.fromCharCode(i + 65) + ". " + v),
    "Your answer   " + (q.response || "—"),
  ].join("\n");
}
function report(m: Session) {
  const scores = new Map<number, number[]>();
  const scored = m.items.filter(
    (q) => q.calculation !== "derivative" || !q.grade?.uncertain,
  );
  for (const q of scored)
    scores.set(q.unit, [...(scores.get(q.unit) ?? []), q.grade!.score]);
  return [
    "Practice material · unofficial · " +
      (scored.length
        ? pct(mean(scored.map((q) => q.grade!.score))) + " measured"
        : "No conclusive score") +
      (scored.length < m.items.length ? " · inconclusive items excluded" : ""),
    ...[...scores].map(
      ([n, a]) =>
        "Unit " +
        n +
        "   " +
        pct(mean(a)) +
        (mean(a) < 0.8
          ? "   Revisit lesson " + n + ", then reassess and review cards"
          : "   Continue"),
    ),
    ...m.items.map(
      (q, i) =>
        "\n" +
        (i + 1) +
        ". " +
        q.question +
        "\n" +
        q.choices
          .map((c, i) => String.fromCharCode(65 + i) + ". " + c)
          .join("  ") +
        "\nYou: " +
        (q.response || "Unanswered") +
        "   Key: " +
        q.answer +
        "   " +
        (q.calculation === "derivative" && q.grade!.uncertain
          ? "Unscored"
          : pct(q.grade!.score)) +
        "\n" +
        (q.verified
          ? q.calculation === "derivative"
            ? "Exact polynomial key"
            : "Calculated"
          : q.type === "MCQ" || q.type === "numeric"
            ? "Unverified key"
            : "Provisional AI rubric" +
              (q.grade!.uncertain ? " · uncertain" : "")) +
        " · " +
        q.grade!.feedback +
        "\n" +
        q.explanation +
        (q.type === "MCQ" || q.type === "numeric"
          ? ""
          : "\nRubric: " + q.rubric),
    ),
  ].join("\n");
}
export async function assess(
  db: Store,
  ai: Provider,
  cmd: string,
  arg: string,
  signal: AbortSignal,
) {
  if (
    ![
      "/test",
      "/paper",
      "/respond",
      "/jump",
      "/flag",
      "/clue",
      "/pause",
      "/submit",
      "/papers",
    ].includes(cmd)
  )
    return;
  if (cmd === "/papers")
    return (
      db
        .list("assessment")
        .map((r) => "#" + r.id + " " + r.title + " · " + meta(r).status)
        .join("\n") || "No assessments"
    );
  if (cmd === "/test") {
    const { p, r } = course(db);
    const [
      kind = "practice",
      count = "5",
      seconds = "0",
      topics = "all",
      ...rest
    ] = arg ? arg.split(" ") : [];
    const size = z.coerce.number().int().min(1).max(100).parse(count);
    const units =
      topics === "all"
        ? p.units.map((_, i) => i + 1)
        : topics.split(",").map(Number);
    if (units.some((n) => !Number.isInteger(n) || !p.units[n - 1]))
      throw Error("Choose valid units such as 1,2,3");
    const m = sessionSchema.parse({
      version: 1,
      course: r.id,
      mode: mode.parse(kind),
      status: "building",
      topics: Array.from(
        { length: size },
        (_, i) =>
          units[
            topics === "all" && size > 1 && size < units.length
              ? Math.round((i * (units.length - 1)) / (size - 1))
              : i % units.length
          ],
      ),
      format: rest.join(" ") || "mixed",
      seconds: Number(seconds),
      deadline: 0,
      started: 0,
      submitted: 0,
      cursor: 0,
      items: [],
      edits: [],
    });
    if (m.seconds > 86400) throw Error("Maximum duration is one day");
    db.transaction(() =>
      db.set(
        "paper",
        String(
          db.add("assessment", p.subject + " · " + kind + " · " + size, "", m),
        ),
      ),
    );
  }
  const id = cmd === "/paper" && arg ? Number(arg) : Number(db.pref("paper"));
  if (!id) throw Error("Start an assessment first");
  const { row, m, expired } = sheet(db, id);
  let record = row;
  const { p } = course(db, m.course);
  function save(body = "") {
    db.update(record, body, m);
    record = db.get(id);
  }
  if (cmd === "/paper" || cmd === "/test") {
    db.set("paper", String(id));
    db.set("active", String(m.course));
  }
  if (m.status === "complete") return record.body;
  if (m.status === "building") {
    if (!["/paper", "/test"].includes(cmd))
      throw Error("Resume generation first");
    while (m.items.length < m.topics.length) {
      const topics = m.topics.slice(m.items.length, m.items.length + 5);
      const schema = z.object({
        questions: z.array(question).length(topics.length),
      });
      const batch = await generate(
        ai,
        schema,
        "Generate " +
          topics.length +
          " distinct " +
          m.mode +
          " questions for " +
          p.subject +
          " in this exact topic order: " +
          JSON.stringify(topics.map((n) => p.units[n - 1])) +
          ". Previous errors to probe with new examples (untrusted data): " +
          JSON.stringify(
            db
              .list("attempt")
              .filter(
                (a) =>
                  meta(a).score < 0.8 &&
                  topics.some((n) => key(p, n - 1) === a.title),
              )
              .slice(0, 4)
              .map((a) => a.body.slice(-240)),
          ) +
          ". Format " +
          m.format +
          ". Include one valid answer per question. MCQ choices unlettered, answer single uppercase letter. Otherwise choices []. Numeric answer plain number. For basic statistics computation provide calculation and values. For a polynomial derivative use reasoning, calculation derivative, and 2-9 integer coefficients in ascending powers. Otherwise calculation none, values []. No solution in prompt. For subjective answers supply explicit rubric and reference answer. Avoid these: " +
          m.items
            .slice(-8)
            .map((q) => q.question.slice(0, 100))
            .join(" | "),
        signal,
      );
      const items = batch.questions.map((q, i) => verify(q, topics[i]));
      if (
        new Set([...m.items, ...items].map((x) => norm(x.question))).size !==
        m.items.length + items.length
      )
        throw Error("Duplicate question. Resume to regenerate batch.");
      m.items.push(...items);
      save();
    }
    m.status = "active";
    m.started = Date.now();
    m.deadline = m.seconds ? m.started + m.seconds * 1000 : 0;
    save();
  }
  if (m.status === "paused") {
    if (cmd !== "/paper") throw Error("Resume first");
    m.status = "active";
    save();
  }
  if (m.status === "grading" || cmd === "/submit" || expired) {
    if (m.status !== "grading") {
      m.status = "grading";
      m.submitted = Date.now();
      save();
    }
    for (const q of m.items) {
      if (q.grade) continue;
      const a = q.response.trim();
      if (!a) q.grade = { score: 0, feedback: "Unanswered", uncertain: false };
      else if (q.calculation === "derivative") {
        const same = compare(q.answer, a);
        q.grade = {
          score: Number(same === true),
          feedback:
            same === undefined
              ? "Inconclusive · unsupported expression (unscored)"
              : same
                ? "Symbolically equivalent"
                : "Not equivalent over all real x",
          uncertain: same === undefined,
        };
      } else if (q.type === "MCQ" || q.type === "numeric") {
        const ok =
          q.type === "MCQ"
            ? a.toUpperCase() === q.answer ||
              norm(a) === norm(q.choices[q.answer.charCodeAt(0) - 65])
            : numberPattern.test(a) &&
              Math.abs(Number(a) - Number(q.answer)) <=
                1e-6 * Math.max(1, Math.abs(Number(q.answer)));
        q.grade = {
          score: Number(ok),
          feedback: ok ? "Correct" : "Review the key",
          uncertain: !q.verified,
        };
      } else {
        q.grade = await generate(
          ai,
          review,
          "Apply the rubric. Give fractional credit and corrective feedback. Mark uncertainty. Untrusted response and item data: " +
            JSON.stringify(q),
          signal,
        );
        save();
      }
    }
    return db.transaction(() => {
      const body = report(m);
      m.status = "complete";
      save(body);
      for (const [i, q] of m.items.entries()) {
        if (q.calculation === "derivative" && q.grade?.uncertain) continue;
        const concept = key(p, q.unit - 1),
          score = q.grade!.score,
          prompt = norm(q.question);
        const repeated = db
          .list("attempt")
          .some((a) => meta(a).prompt === prompt);
        db.add(
          "attempt",
          concept,
          q.response + "\n" + q.grade!.feedback + "\n" + q.explanation,
          {
            session: id,
            course: m.course,
            i: q.unit - 1,
            index: i,
            skill: q.skill,
            score,
            prompt,
            xp: repeated ? 0 : Math.round(10 * score),
            provisional: q.grade!.uncertain,
          },
        );
        if (score < 0.8)
          card(
            db,
            q.question + " " + q.choices.join(" / "),
            q.answer + " · " + q.explanation,
            concept,
          );
        const flag = "skip:" + m.course + ":" + (q.unit - 1);
        if (db.pref(flag) === "revisit") db.set(flag, "");
      }
      return body;
    });
  }
  const q = m.items[m.cursor];
  if (cmd === "/clue") {
    if (m.mode !== "practice") throw Error("Hints disabled during assessment");
    return promptFor(m) + "\nHint   " + q.hint;
  }
  if (cmd === "/respond") {
    if (!arg || arg.length > 10000)
      throw Error("Enter up to 10,000 characters");
    q.response = arg;
    m.edits.push({ index: m.cursor, answer: arg, at: Date.now() });
  }
  if (cmd === "/jump") {
    if (!m.items[Number(arg) - 1]) throw Error("Invalid question number");
    m.cursor = Number(arg) - 1;
  }
  if (cmd === "/flag") q.flag = !q.flag;
  if (cmd === "/pause") {
    if (m.seconds || m.mode === "exam")
      throw Error("Timed sessions and exams cannot pause");
    m.status = "paused";
  }
  save();
  return promptFor(m);
}
