import { course, meta, stats, due } from "./learn.js";
import type { Store } from "./store.js";
export function pace(db: Store, now = Date.now()) {
  if (!db.pref("active")) return "Start a course for a daily plan.";
  const c = course(db),
    left = c.marks.filter((x) => x !== "pass" && x !== "skip").length;
  if (!left) return "Milestone reached · review due cards";
  const date = ((meta(c.r).constraints ?? "") + " " + c.r.title).match(
    /\b\d{4}-\d\d-\d\d\b/,
  )?.[0];
  const days = date
    ? Math.ceil((Date.parse(date + "T23:59:59") - now) / 86400000)
    : NaN;
  const target = days > 0 ? Math.ceil(left / days) : 1;
  return (
    (days <= 0
      ? "Deadline passed · adjust pace"
      : days > 0
        ? days + " days left"
        : "Flexible pace") +
    " · aim for " +
    target +
    " unit" +
    (target === 1 ? "" : "s") +
    " today · " +
    left +
    " remaining"
  );
}
export function analytics(db: Store) {
  const now = Date.now(),
    day = 86400000;
  const future = db
    .list("card")
    .map((r) => Date.parse(meta(r).state.due) - now);
  const attempts = db.list("attempt"),
    misses = attempts.filter((a) => meta(a).score < 0.8);
  const sessions = [...attempts, ...db.list("chat"), ...db.list("lesson")]
    .map((r) => r.at)
    .sort((a, b) => a - b)
    .filter((at, i, all) => !i || at - all[i - 1] > 1800000).length;
  return [
    stats(db),
    pace(db),
    "Reviews · " +
      due(db).length +
      " due now   " +
      future.filter((t) => t > 0 && t <= day).length +
      " next 24h   " +
      future.filter((t) => t > day && t <= 7 * day).length +
      " days 2–7",
    sessions + " study sessions · 30 min inactivity threshold",
    "Recent missed or partial responses",
    ...misses.slice(0, 5).map((r) => r.title + "\n" + r.body.slice(0, 260)),
  ].join("\n");
}
