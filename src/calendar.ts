import {
  Worker,
  isMainThread,
  workerData,
  parentPort,
} from "node:worker_threads";
import { openSync, readSync, closeSync, fstatSync } from "node:fs";
import { createHash } from "node:crypto";
import ICAL from "ical.js";
import { Temporal as T } from "@js-temporal/polyfill";
import { calendarEntry, planFor, savePlan } from "./planner.js";
import { safe } from "./format.js";
import type { Store } from "./store.js";
import { z } from "zod";
const events = z.array(calendarEntry).max(5000);
type Events = z.infer<typeof events>;
export function parseCalendar(raw: string, zone: string, now: number) {
  const cal = new ICAL.Component(ICAL.parse(raw));
  if (cal.name !== "vcalendar") throw Error("Expected iCalendar");
  const items: Events = [];
  for (const c of cal.getAllSubcomponents("vevent")) {
    const e = new ICAL.Event(c);
    if (
      !e.uid ||
      !e.startDate ||
      e.isRecurrenceException() ||
      (e.isRecurring() && e.component.hasProperty("rdate"))
    )
      throw Error("Unsupported event or recurrence");
    if (c.getFirstPropertyValue("status") === "CANCELLED") continue;
    const tz = String(
      c.getFirstProperty("dtstart")?.getParameter("tzid") ??
        (e.startDate.zone.tzid === "UTC" ? "UTC" : zone),
    );
    const when = (t: ICAL.Time) =>
      T.PlainDateTime.from({
        year: t.year,
        month: t.month,
        day: t.day,
        hour: t.hour,
        minute: t.minute,
        second: t.second,
      }).toZonedDateTime(tz, { disambiguation: "reject" }).epochMilliseconds;
    const it = e.iterator();
    for (let i = 0; ; i++) {
      if (i >= 5000 || items.length > 5000) throw Error("Too many occurrences");
      const t = it.next();
      if (!t) break;
      const start = when(t);
      if (e.isRecurring() && start > now + 120 * 86400000) break;
      const end = when(e.getOccurrenceDetails(t).endDate);
      if (end < now - 86400000) continue;
      items.push({
        key: createHash("sha256")
          .update(e.uid + ":" + (e.isRecurring() ? start : "single"))
          .digest("hex"),
        start,
        end: Math.max(start + 60000, end),
        title: safe(e.summary || "Commitment").slice(0, 200),
        allDay: e.startDate.isDate,
      });
    }
  }
  return events.parse(items);
}
if (!isMainThread && workerData?.calendar === true) {
  parentPort!.postMessage(
    parseCalendar(workerData.text, workerData.zone, workerData.now),
  );
}
export function importCalendar(d: Store, file: string, signal: AbortSignal) {
  if (!/\.ics$/i.test(file) || /^[/\\]{2}/.test(file))
    throw Error("Choose a local .ics file");
  const fd = openSync(file, "r");
  let text = "";
  try {
    if (!fstatSync(fd).isFile()) throw Error("Regular file required");
    const buf = Buffer.alloc(1000001),
      n = readSync(fd, buf);
    if (n >= buf.length) throw Error("Calendar must be under 1 MB");
    text = buf.toString("utf8", 0, n);
  } finally {
    closeSync(fd);
  }
  const zone = planFor(d).zone;
  signal.throwIfAborted();
  return new Promise<number>((ok, no) => {
    const w = new Worker(new URL(import.meta.url), {
      workerData: { calendar: true, text, zone, now: Date.now() },
      resourceLimits: { maxOldGenerationSizeMb: 96 },
    });
    const timer = setTimeout(fail, 6000);
    function stop() {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      void w.terminate();
    }
    function fail() {
      stop();
      no(
        Error(
          "Calendar unavailable, cancelled or unsupported recurrence/time zone",
        ),
      );
    }
    signal.addEventListener("abort", fail, { once: true });
    w.once("error", fail);
    w.once("message", (v) => {
      stop();
      try {
        const data = events.parse(v),
          p = planFor(d);
        p.calendar = [
          ...new Map([...p.calendar, ...data].map((e) => [e.key, e])).values(),
        ];
        savePlan(d, p);
        ok(data.length);
      } catch (err) {
        no(err);
      }
    });
  });
}
