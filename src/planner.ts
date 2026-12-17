import { Temporal as T } from "@js-temporal/polyfill";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import ICAL from "ical.js";
import { z } from "zod";
import { course, meta } from "./learn.js";
import type { Store } from "./store.js";
import { school } from "./school.js";
const time = z.number().int().min(0).max(253402214400000);
const date = z.iso.date();
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const windowSchema = z
  .object({ start: hm, end: hm, limit: z.int().min(0).max(720) })
  .refine((r) => r.end > r.start, "End must follow start");
const minutes = z.int().min(1).max(6000);
export const taskSchema = z.object({
  id: z.string().max(150),
  title: z.string().min(1).max(200),
  due: time.nullable(),
  minutes,
  priority: z.int().min(1).max(5),
  after: time.default(0),
  source: z.string().optional(),
  exam: z.boolean().default(false),
});
export type Task = z.infer<typeof taskSchema>;
export const blockSchema = z.object({
  task: z.string(),
  at: time,
  minutes: minutes.max(180),
  state: z.enum(["locked", "done", "skip"]),
});
export type Block = z.infer<typeof blockSchema>;
export const calendarEntry = z
  .object({
    key: z.string().max(300),
    title: z.string().max(200),
    start: time,
    end: time,
    allDay: z.boolean(),
  })
  .refine((v) => v.start < v.end);
export const plannerSchema = z
  .object({
    zone: z.string().refine((v) => {
      try {
        T.Now.zonedDateTimeISO(v);
        return true;
      } catch {
        return false;
      }
    }),
    session: z.int().min(5).max(180),
    gap: z.int().min(0).max(90),
    week: z.array(windowSchema).length(7),
    anchor: date.optional(),
    alternate: windowSchema.optional(),
    exceptions: z.record(date, windowSchema),
    tasks: z.array(taskSchema).max(2000),
    blocks: z.array(blockSchema).max(20000),
    calendar: z.array(calendarEntry).max(5000),
  })
  .refine((p) => {
    const remaining = new Map(p.tasks.map((t) => [t.id, t.minutes]));
    if (remaining.size !== p.tasks.length) return false;
    for (const b of p.blocks) {
      const v = remaining.get(b.task);
      if (v === undefined) return false;
      if (b.state !== "skip") {
        if (b.minutes > v) return false;
        remaining.set(b.task, v - b.minutes);
      }
    }
    return true;
  }, "Invalid block references or total minutes");
export type Plan = z.infer<typeof plannerSchema>;
export function defaults(): Plan {
  return {
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    session: 25,
    gap: 5,
    week: Array.from({ length: 7 }, (_, i) =>
      i < 5
        ? { start: "17:00", end: "20:30", limit: 90 }
        : { start: "10:00", end: "17:00", limit: 120 },
    ),
    exceptions: {},
    tasks: [],
    calendar: [],
    blocks: [],
  };
}
export const planFor = (d: Store) =>
  d.read("planner", plannerSchema) ?? defaults();
export function local(ms: number, zone: string) {
  return T.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone);
}
export function instant(day: string, hour: string, zone: string) {
  return T.PlainDateTime.from(
    date.parse(day) + "T" + hm.parse(hour),
  ).toZonedDateTime(zone, { disambiguation: "reject" }).epochMilliseconds;
}
export function stamp(ms: number, zone: string) {
  return local(ms, zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" })
    .replace("T", " ");
}
const min = 60000;
export function savePlan(d: Store, p: Plan) {
  plannerSchema.parse(p);
  const checks = [
    ...new Set(
      p.blocks
        .filter((b) => b.state === "locked")
        .map((b) => stamp(b.at, p.zone).slice(0, 10)),
    ),
  ];
  for (const day of checks)
    if (schedule(p, instant(day, "00:00", p.zone), 1).invalid.length)
      throw Error(
        "Locked time conflicts with availability, breaks or deadlines. Unlock it first.",
      );
  d.put("planner", plannerSchema, p);
}
export function addTask(d: Store, raw: z.input<typeof taskSchema>) {
  const p = planFor(d),
    t = taskSchema.parse(raw);
  p.tasks = p.tasks.filter((x) => x.id !== t.id).concat(t);
  savePlan(d, p);
  return t;
}
export function studyTasks(d: Store, p = planFor(d), now = Date.now()) {
  const tasks = p.tasks.map((t) => ({ ...t })),
    s = school(d);
  if (s)
    for (const t of tasks) {
      const item = s.items.find((i) => i.key === t.source);
      if (item) {
        t.due = item.due;
        t.after = Math.max(t.after, item.available ?? 0);
      }
    }
  const offer = (
    id: string,
    title: string,
    due: number | null,
    minutes: number,
    priority: number,
    after = 0,
  ) => {
    if (!tasks.some((t) => t.id === id))
      tasks.push(
        taskSchema.parse({
          id,
          title: title.slice(0, 200),
          due,
          minutes,
          priority,
          after,
        }),
      );
  };
  for (const g of d.list("goal").slice(0, 25)) {
    const deadline = (g.body || g.title).match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
    offer(
      "goal:" + g.id,
      g.body || g.title,
      deadline && date.safeParse(deadline).success
        ? instant(deadline, "23:59", p.zone)
        : null,
      p.session,
      2,
    );
  }
  for (const c of d.list("course").slice(0, 15)) {
    const a = course(d, c.id);
    if (a.next >= 0)
      offer(
        "lesson:" + c.id + ":" + a.next,
        a.p.units[a.next].concept,
        null,
        p.session,
        a.marks[a.next] === "retry" ? 5 : 2,
      );
  }
  const cards = d
    .list("card")
    .map((x) => Date.parse(meta(x).state.due))
    .filter((t) => t <= now);
  if (cards.length)
    offer(
      "review:" + Math.min(...cards),
      "Review " + cards.length + " due cards",
      null,
      Math.min(60, cards.length * 3),
      5,
    );
  const seen = new Set<string>();
  for (const r of d.list("attempt").slice(0, 30)) {
    if (!seen.has(r.title) && meta(r).score < 0.8 && seen.size < 6)
      offer("weak:" + r.id, "Revisit " + r.title, null, p.session, 4);
    seen.add(r.title);
  }
  return tasks;
}
export function schedule(p: Plan, now = Date.now(), days = 7) {
  const first = local(now, p.zone).toPlainDate(),
    end = (b: Block) => b.at + b.minutes * min;
  const blocks: Block[] = [],
    invalid: Block[] = [];
  const left = new Map(p.tasks.map((t) => [t.id, t.minutes]));
  for (const b of p.blocks)
    if (b.state !== "skip")
      left.set(b.task, (left.get(b.task) ?? 0) - b.minutes);
  const ordered = [...p.tasks].sort(
    (a, b) =>
      (a.due ?? Infinity) - (b.due ?? Infinity) ||
      b.priority - a.priority ||
      Number(b.exam) - Number(a.exam) ||
      a.id.localeCompare(b.id),
  );
  for (let i = 0; i < days; i++) {
    const day = first.add({ days: i }),
      key = day.toString();
    const alt =
      p.anchor &&
      p.alternate &&
      day.dayOfWeek <= 5 &&
      Math.abs(T.PlainDate.from(p.anchor).until(day).days) % 2 === 1;
    const w =
      p.exceptions[key] ?? (alt ? p.alternate! : p.week[day.dayOfWeek - 1]);
    const existing = p.blocks.filter((b) =>
      stamp(b.at, p.zone).startsWith(key),
    );
    let from = 0,
      to = 0;
    try {
      from = instant(key, w.start, p.zone);
      to = instant(key, w.end, p.zone);
    } catch {
      /* DST gap or fold: leave unavailable */
    }
    let budget = w.limit;
    const busy = p.calendar
      .filter((c) => c.end > from && c.start < to)
      .map((c) => [c.start, c.end]);
    const clash = (a: number, b: number) =>
      busy.some(([x, y]) => a < y && b > x);
    const reserve = (b: Block) => {
      busy.push([b.at - p.gap * min, end(b) + p.gap * min]);
      budget -= b.minutes;
    };
    for (const b of existing.filter((b) => b.state === "done")) reserve(b);
    for (const b of existing.filter((b) => b.state === "locked")) {
      const t = p.tasks.find((t) => t.id === b.task)!;
      if (
        end(b) <= now ||
        b.at < Math.max(from, t.after) ||
        end(b) > Math.min(to, t.due ?? Infinity) ||
        clash(b.at, end(b)) ||
        budget < b.minutes
      )
        invalid.push(b);
      else {
        reserve(b);
        blocks.push(b);
      }
    }
    if (
      !ordered.some(
        (t) =>
          left.get(t.id)! > 0 &&
          t.after < to &&
          (t.due ?? Infinity) > Math.max(from, now),
      )
    )
      continue;
    for (
      let at = Math.max(from, Math.ceil(now / min) * min);
      at < to && budget > 0;
    ) {
      const hit = busy.find(([x, y]) => x <= at && y > at);
      if (hit) {
        at = hit[1];
        continue;
      }
      const next = Math.min(
        to,
        ...busy.filter(([x]) => x > at).map(([x]) => x),
      );
      let added = false;
      for (const t of ordered) {
        const remain = left.get(t.id)!;
        if (
          remain <= 0 ||
          at < t.after ||
          existing.some(
            (b) =>
              b.state === "skip" &&
              b.task === t.id &&
              at >= b.at &&
              at < end(b),
          )
        )
          continue;
        const duration = Math.min(
          remain,
          p.session,
          budget,
          Math.floor((Math.min(next, t.due ?? Infinity) - at) / min),
        );
        if (duration < Math.min(5, remain)) continue;
        const block: Block = {
          task: t.id,
          at,
          minutes: duration,
          state: "locked",
        };
        blocks.push(block);
        reserve(block);
        left.set(t.id, remain - duration);
        at = end(block) + p.gap * min;
        added = true;
        break;
      }
      if (!added) {
        const available = ordered
          .filter((t) => left.get(t.id)! > 0 && t.after > at)
          .map((t) => t.after);
        at = Math.min(
          next,
          ...available,
          ...existing.filter((b) => b.state === "skip" && end(b) > at).map(end),
        );
      }
    }
  }
  if (days === 7)
    for (const b of p.blocks)
      if (
        b.state === "locked" &&
        end(b) <= now &&
        !blocks.includes(b) &&
        !invalid.includes(b)
      )
        invalid.push(b);
  const backlog = ordered.flatMap((t) =>
    left.get(t.id)! > 0 ? [{ ...t, remaining: left.get(t.id)! }] : [],
  );
  return { blocks: blocks.sort((a, b) => a.at - b.at), invalid, backlog };
}
export function week(d: Store, now = Date.now()) {
  const p = planFor(d);
  p.tasks = studyTasks(d, p, now);
  const result = schedule(p, now);
  const title = (b: Block) => p.tasks.find((t) => t.id === b.task)!.title;
  const when = (b: Block) =>
    stamp(b.at, p.zone) + " · " + b.minutes + "m · " + title(b);
  const total = result.blocks
    .filter((b) =>
      stamp(b.at, p.zone).startsWith(stamp(now, p.zone).slice(0, 10)),
    )
    .reduce((n, b) => n + b.minutes, 0);
  const short =
    "Today · " +
    total +
    " min estimated · " +
    (result.blocks.length
      ? "Next " + when(result.blocks[0])
      : "No sessions scheduled");
  const body = [
    short,
    p.zone + " · 7 days · " + p.session + "m sessions · " + p.gap + "m breaks",
    ...result.blocks.map(
      (b) => (p.blocks.includes(b) ? "Locked · " : "") + when(b),
    ),
    ...result.invalid.map((b) => "Lock conflict · " + when(b)),
    "",
    "Backlog · " +
      result.backlog.reduce((n, t) => n + t.remaining, 0) +
      " min unscheduled",
    ...result.backlog.map(
      (t) =>
        t.title +
        " · " +
        t.remaining +
        "m" +
        (t.due
          ? t.due <= now
            ? " overdue"
            : " due " + stamp(t.due, p.zone)
          : " flexible"),
    ),
    "",
    "Deadlines",
    ...p.tasks
      .filter((t) => t.due)
      .sort((a, b) => a.due! - b.due!)
      .map(
        (t) =>
          stamp(t.due!, p.zone) +
          " · " +
          t.title +
          (t.exam
            ? " · exam in " + Math.ceil((t.due! - now) / 3600000) + "h"
            : ""),
      ),
    "",
    "Completed",
    ...p.blocks
      .filter((b) => b.state === "done")
      .slice(-30)
      .map(when),
  ].join("\n");
  return { p, ...result, body, short, when };
}
export function changeBlock(
  d: Store,
  t: Task,
  b: Block,
  action: Block["state"] | "unlock",
  at = b.at,
) {
  const p = planFor(d);
  if (b.task !== t.id) throw Error("Unknown task");
  if (!p.tasks.some((a) => a.id === t.id)) p.tasks.push(t);
  p.blocks = p.blocks.filter(
    (x) => !(x.task === b.task && b.at === x.at && x.state === "locked"),
  );
  if (action !== "unlock") p.blocks.push({ ...b, at, state: action });
  if (
    action === "locked" &&
    p.blocks.some(
      (x) =>
        x.state === "locked" &&
        x.task === t.id &&
        (x.at < t.after || x.at + x.minutes * min > (t.due ?? Infinity)),
    )
  )
    throw Error("Check the latest deadline and opening time");
  savePlan(d, p);
}
export function exportWeek(d: Store, path: string) {
  const { p, blocks } = week(d),
    cal = new ICAL.Component("vcalendar");
  cal.updatePropertyWithValue("version", "2.0");
  cal.updatePropertyWithValue("prodid", "-//ClassMate//Study//EN");
  for (const b of blocks) {
    const e = new ICAL.Event();
    e.uid = randomUUID() + "@classmate";
    e.summary = p.tasks.find((t) => t.id === b.task)!.title;
    e.startDate = ICAL.Time.fromJSDate(new Date(b.at), true);
    e.endDate = ICAL.Time.fromJSDate(new Date(b.at + b.minutes * min), true);
    e.component.updatePropertyWithValue(
      "dtstamp",
      ICAL.Time.fromJSDate(new Date(), true),
    );
    cal.addSubcomponent(e.component);
  }
  writeFileSync(path, cal.toString() + "\r\n", { flag: "wx", mode: 0o600 });
}
