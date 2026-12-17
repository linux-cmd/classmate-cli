import { Entry } from "@napi-rs/keyring";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Engine, learningPrompt, type Focus } from "./engine.js";
import {
  Canvas,
  school,
  example,
  connectSchool,
  institution,
  removeSchool,
  refresh,
  type School,
  type Coursework,
} from "./school.js";
import {
  week,
  instant,
  planFor,
  stamp,
  addTask,
  changeBlock,
  savePlan,
  exportWeek,
  type Task,
  type Block,
  windowSchema,
} from "./planner.js";
import { meta } from "./learn.js";
import { generate, verify } from "./assessment.js";
import { importCalendar } from "./calendar.js";
import { safe } from "./format.js";
export type Action = { label: string; go: () => void };
type UI = {
  e: Engine;
  show: (title: string, body: string, actions: Action[]) => void;
  dialog: (
    title: string,
    fields: string[],
    done: (v: string[]) => void,
    secret?: boolean,
  ) => void;
  wait: (label: string, fn: (s: AbortSignal) => Promise<void>) => void;
  live: (f: Focus) => void;
  go: (i: number) => void;
  run: (s: string) => void;
};
const a = (label: string, go: () => void) => ({
  label: safe(label).replace(/\s+/g, " "),
  go,
});
const mask = (s: string) =>
  safe(s)
    .replace(/https?:\/\/\S+|\S+@\S+|\b\d{6,}\b|\b[\w~-]{38,}\b/gi, "[removed]")
    .replace(/\s+/g, " ")
    .trim();
export function context(e: Engine, title: string, extra = ""): Focus {
  const terms = new Set(title.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []);
  const weak = e.db
    .list("attempt")
    .filter(
      (r) =>
        meta(r).score < 0.8 &&
        [...terms].some((t) => r.title.toLowerCase().includes(t)),
    )
    .slice(0, 2)
    .map((r) => mask(r.title).slice(0, 90));
  return {
    title: mask(title),
    provider: e.name,
    history: "",
    excerpt:
      mask(title).slice(0, 230) +
      "\n" +
      mask(extra).slice(0, 1300) +
      (weak.length ? "\nRevisit: " + weak.join(", ") : ""),
  };
}
const deadline = (i: Coursework) =>
  i.due ? new Date(i.due).toLocaleString() : "No due date";
const closed = (i: Coursework) =>
  ["Graded", "Excused", "Submitted"].includes(i.status);
const byDue = (x: Coursework, y: Coursework) =>
  (x.due ?? Infinity) - (y.due ?? Infinity);
export function overview(e: Engine) {
  const d = e.db,
    s = school(d),
    next = s?.items
      .filter(
        (i) => i.due && !closed(i) && ["Assignment", "Quiz"].includes(i.kind),
      )
      .sort(byDue)[0];
  return [
    week(d).short,
    s
      ? "School · " +
        new Date(s.stamp).toLocaleString() +
        (next ? " · " + next.title + " " + deadline(next) : "")
      : "School · not connected",
    d.read("pair", z.unknown())
      ? "Snapshot folder linked"
      : "Snapshots · local only",
  ].join("\n");
}
export function connected({ e, show, dialog, wait, live, go, run }: UI) {
  const d = e.db,
    home = () => go(9),
    planner = () => go(10);
  function tutor(f: Focus, back: () => void) {
    const see = () =>
      show(
        "Review before sharing · " + e.name,
        "Only the excerpt below, your request and this tutoring session are shared. Remove personal details. No grades, hidden questions or submission actions.\n\n" +
          f.excerpt,
        [
          a("Edit excerpt", () =>
            dialog(
              "Replace context",
              ["Safe learning objective or permitted passage"],
              ([x]) => {
                f.excerpt = mask(x).slice(0, 1400);
                f.history = "";
                see();
              },
            ),
          ),
          ...[
            "Explain underlying concepts",
            "Identify prerequisites",
            "Clarify the instructions",
            "Create a study guide and revision path",
            "Teach a focused lesson",
          ].map((q) => a(q, () => ask(q))),
          a("Related practice", () => quiz(2)),
          a("Diagnostic assessment", () => quiz(4)),
          a("Discuss with AI Tutor", () =>
            dialog("Tutor", ["Your question"], ([x]) => ask(x)),
          ),
          a("Open Live Tutor", () => live(f)),
          a("Back without sharing", back),
        ],
      );
    function ask(q: string) {
      wait("Tutoring", async (signal) => {
        const answer = await e.run("/ask " + q, signal, () => {}, undefined, f);
        show("Tutor · generated", answer, [
          a("Follow up", () => dialog("Tutor", ["Question"], ([x]) => ask(x))),
          a("Live Tutor", () => live(f)),
          a("Return", back),
        ]);
      });
    }
    function quiz(count: number) {
      wait("Generating original practice", async (signal) => {
        const schema = z.object({
          questions: z
            .array(
              z.object({
                question: z.string().min(1).max(800),
                choices: z.array(z.string().min(1).max(300)).length(4),
                answer: z.enum(["A", "B", "C", "D"]),
                explanation: z.string().min(1).max(800),
              }),
            )
            .length(count),
        });
        const out = await generate(
          e.ai,
          schema,
          learningPrompt(f) +
            "\nCreate " +
            count +
            " new conceptual checks on prerequisites and transfer. Use single correct choices.",
          signal,
        );
        const questions = out.questions.map((q) =>
          verify(
            {
              ...q,
              hint: "Review the concepts",
              rubric: "One correct choice",
              skill: "understanding",
              type: "MCQ",
              calculation: "none",
              values: [],
            },
            1,
          ),
        );
        let n = 0,
          hits = 0;
        const errors: string[] = [];
        function next() {
          const q = questions[n];
          if (!q)
            return show(
              "Practice · unofficial",
              hits +
                " / " +
                count +
                " · generated answer key, unverified\n" +
                errors.join("\n"),
              [a("Review concepts", see), a("Back", back)],
            );
          show(
            "Knowledge check " + (n + 1) + " / " + count,
            q.question +
              "\n" +
              q.choices.map((x, i) => "ABCD"[i] + ". " + x).join("\n"),
            q.choices.map((_, i) =>
              a("Choose " + "ABCD"[i], () => {
                const pass = q.answer === "ABCD"[i];
                if (pass) hits++;
                else errors.push(q.question + " · " + q.explanation);
                n++;
                show(
                  "Generated key · " + q.answer,
                  (pass ? "Matches. " : "Revisit this. ") + q.explanation,
                  [a("Continue", next)],
                );
              }),
            ),
          );
        }
        next();
      });
    }
    see();
  }
  function preview(data: School, token?: string) {
    show(
      "Review import · local cache",
      [
        data.origin,
        ...data.courses.map(
          (c) =>
            c.title +
            " · " +
            data.items.filter((i) => i.course === c.id).length +
            " items",
        ),
        "Includes course IDs, syllabus text, descriptions, dates, personal submission status, visible modules and events." +
          (data.grades ? " Includes own available grades and feedback." : ""),
        ...data.warnings,
        ...data.items.slice(0, 40).map((i) => i.title + " · " + deadline(i)),
      ].join("\n"),
      [
        a("Confirm import", () => {
          connectSchool(d, data, token);
          home();
        }),
        a("Cancel", home),
      ],
    );
  }
  function wizard() {
    dialog(
      "Canvas · read only",
      ["Institution HTTPS origin · no path"],
      ([raw]) => {
        const origin = institution(raw);
        const discover = (token: string) =>
          wait("Checking enrollment", async (signal) => {
            const client = new Canvas(origin, token);
            const { account, courses } = await client.discover(signal);
            const ids = new Set<string>();
            let grades = false;
            function select() {
              show(
                "Select active courses",
                origin +
                  " · " +
                  courses.length +
                  " available · " +
                  ids.size +
                  " selected",
                [
                  ...courses.map((c) =>
                    a((ids.has(c.id) ? "✓ " : "○ ") + c.title, () => {
                      if (ids.has(c.id)) ids.delete(c.id);
                      else ids.add(c.id);
                      select();
                    }),
                  ),
                  a(
                    "Own grades and feedback · " + (grades ? "on" : "off"),
                    () => {
                      grades = !grades;
                      select();
                    },
                  ),
                  a("Preview selected", () =>
                    wait("Reading selected courses", async (sig) => {
                      const data = await client.collect([...ids], grades, sig);
                      if (data.account !== account)
                        throw Error("Canvas account changed");
                      preview(data, token);
                    }),
                  ),
                  a("Cancel", home),
                ],
              );
            }
            select();
          });
        show(
          "Authorize Canvas",
          origin +
            "\nUse an institution-approved OAuth grant provisioned in the OS keyring. ClassMate cannot register a school app for you. If restricted, import a local calendar or course document.",
          [
            a("Use institution-provisioned grant", () => {
              const token = new Entry(
                "classmate-canvas-oauth",
                origin,
              ).getPassword();
              if (!token)
                throw Error(
                  "No institution grant in keyring. Use calendar or document import.",
                );
              discover(token);
            }),
            ...(process.env.CLASSMATE_CANVAS_PERSONAL_ORIGIN === origin
              ? [
                  a("Personal development only", () =>
                    dialog(
                      "Private test · own account only",
                      [
                        "Confirm institution policy permits testing · type PERMITTED",
                        "Personal test credential · masked",
                      ],
                      ([ok, token]) => {
                        if (ok !== "PERMITTED") throw Error("Consent required");
                        discover(token);
                      },
                      true,
                    ),
                  ),
                ]
              : []),
            a("Import calendar", calendar),
            a("Open Library", () => go(6)),
            a("Cancel", home),
          ],
        );
      },
    );
  }
  function assignment(s: School, i: Coursework) {
    const c = s.courses.find((x) => x.id === i.course)!;
    const task = () =>
      edit(
        {
          id: "school:" + i.key,
          title: i.title.slice(0, 200),
          due: i.due,
          source: i.key,
          after: i.available ?? 0,
          minutes: 45,
          priority: 3,
          exam: /quiz|exam|test/i.test(i.title + " " + i.kind),
        },
        true,
      );
    const back = () => assignment(s, i);
    show(
      c.title + " · " + i.kind,
      [
        i.title,
        i.status + " · " + deadline(i),
        i.available
          ? "Available " + new Date(i.available).toLocaleString()
          : "",
        i.grade ? "Canvas grade · " + i.grade : "",
        i.feedback ?? "",
        i.body,
        i.url,
      ]
        .filter(Boolean)
        .join("\n"),
      [
        a("Add to study plan", task),
        a("Review context · tutor, practice or Live Tutor", () =>
          tutor(
            context(
              e,
              c.title + " · " + i.title,
              i.body.slice(0, 900) + " " + c.syllabus.slice(0, 330),
            ),
            back,
          ),
        ),
        a("Course syllabus and materials", () =>
          show(
            c.title,
            c.syllabus || "No syllabus text",
            s.items
              .filter((x) => x.course === c.id)
              .map((x) => a(x.title, () => assignment(s, x))),
          ),
        ),
        a("School", home),
      ],
    );
  }
  function schoolView() {
    const s = school(d);
    if (!s)
      return {
        title: "School",
        body: "Your courses and deadlines\nConnect an authorized Canvas account, explore fictional data or import a local calendar. No LMS writes.",
        actions: [
          a("Connect Canvas", wizard),
          a("Preview fictional coursework", () => preview(example())),
          a("Import calendar", calendar),
          a("Import course document", () => go(6)),
        ],
      };
    const ordered = [...s.items].sort(byDue);
    const row = (i: Coursework) =>
      a(i.kind + " · " + i.title + " · " + i.status, () => assignment(s, i));
    const browse = (name: string, items: Coursework[]) =>
      show(
        name,
        items
          .map((x) => deadline(x) + " · " + x.title + " · " + x.status)
          .join("\n") || "No matches",
        [...items.map(row), a("School", home)],
      );
    const overdue = ordered.filter(
      (x) =>
        x.kind === "Assignment" && !closed(x) && x.due && x.due < Date.now(),
    );
    const exams = ordered.filter(
      (x) => x.kind === "Quiz" || /exam|test/i.test(x.title),
    );
    const upcoming = ordered.filter(
      (i) => i.due && i.due >= Date.now() && !closed(i),
    );
    return {
      title: "School",
      body: [
        s.origin +
          " · " +
          (s.credential ? "Keyring linked" : "Sample") +
          " · " +
          s.courses.length +
          " courses",
        "Cached " +
          new Date(s.stamp).toLocaleString() +
          " · " +
          Math.floor((Date.now() - s.stamp) / 60000) +
          "m ago",
        ...s.warnings,
        "Overdue dates " +
          overdue.length +
          " · Missing " +
          ordered.filter((i) => i.status === "Missing").length +
          " · Assessments " +
          exams.length,
        ...upcoming.slice(0, 8).map((i) => deadline(i) + " · " + i.title),
      ].join("\n"),
      actions: [
        ...upcoming.slice(0, 4).map(row),
        ...(s.credential
          ? [
              a("Refresh Canvas", () =>
                wait("Refreshing", async (signal) => {
                  await refresh(d, signal);
                  home();
                }),
              ),
            ]
          : []),
        a("Search and filter coursework", () =>
          dialog(
            "Filter",
            ["Course, title, status, local date, kind or priority · * for all"],
            ([q]) =>
              browse(
                "Results",
                ordered.filter(
                  (i) =>
                    q === "*" ||
                    [
                      i.title,
                      i.kind,
                      i.status,
                      deadline(i),
                      s.courses.find((c) => c.id === i.course)?.title,
                      "priority " +
                        (planFor(d).tasks.find((t) => t.source === i.key)
                          ?.priority ?? "unset"),
                    ]
                      .join(" ")
                      .toLowerCase()
                      .includes(q.toLowerCase()),
                ),
              ),
          ),
        ),
        a("Upcoming assessments", () => browse("Assessments", exams)),
        a("Overdue dates", () =>
          browse("Overdue · status shown separately", overdue),
        ),
        a("Recently updated", () =>
          browse(
            "Recently updated",
            [...ordered].sort((x, y) => (y.updated ?? 0) - (x.updated ?? 0)),
          ),
        ),
        ...s.courses.map((c) =>
          a(c.title, () =>
            show(c.title, c.syllabus || "No syllabus text", [
              a("Tutor on this course", () =>
                tutor(context(e, c.title, c.syllabus), home),
              ),
              ...ordered.filter((i) => i.course === c.id).map(row),
              a("School", home),
            ]),
          ),
        ),
        a("Disconnect and remove cache", () =>
          show(
            "Remove local school data",
            "Removes the cached snapshot and ClassMate credential copy. Local plan tasks remain. Canvas is unchanged.",
            [
              a("Confirm removal", () => {
                removeSchool(d);
                home();
              }),
              a("Keep", home),
            ],
          ),
        ),
      ],
    };
  }
  function calendar() {
    dialog(
      "Fixed commitments",
      ["Local .ics file · events reserve study time"],
      ([path]) =>
        wait("Checking calendar", async (signal) => {
          await importCalendar(d, path, signal);
          planner();
        }),
    );
  }
  function edit(t?: Task, linked = false) {
    const zone = planFor(d).zone,
      old = planFor(d).tasks.find((x) => x.id === t?.id) ?? t;
    dialog(
      "Study task · estimates",
      [
        ...(old ? [] : ["Task title"]),
        "Estimated total minutes" + (old ? " · previously " + old.minutes : ""),
        "Priority 1–5 · 5 highest",
        ...(linked ? [] : ["Deadline YYYY-MM-DD HH:mm or none · " + zone]),
        "Type exam or study",
      ],
      (v) => {
        const title = old?.title ?? v.shift()!,
          minutes = Number(v.shift()),
          priority = Number(v.shift()),
          end = linked ? "none" : v.shift()!;
        const due = linked
          ? t!.due
          : end === "none"
            ? null
            : instant(end.slice(0, 10), end.slice(11), zone);
        addTask(d, {
          ...old,
          id: old?.id ?? randomUUID(),
          title,
          due,
          minutes,
          priority,
          exam: v[0] === "exam",
        });
        planner();
      },
    );
  }
  function taskView(t: Task, b?: Block) {
    const p = planFor(d),
      s = school(d),
      i = s?.items.find((i) => i.key === t.source);
    const tutorAction = () =>
      tutor(context(e, t.title, i?.body), () => taskView(t, b));
    const when = (v: string) => instant(v.slice(0, 10), v.slice(11), p.zone);
    show(
      t.title,
      t.minutes +
        "m estimated · priority " +
        t.priority +
        (t.due ? " · due " + stamp(t.due, p.zone) : " · flexible") +
        (b ? "\n" + stamp(b.at, p.zone) + " · " + b.minutes + "m" : ""),
      [
        ...(b
          ? [
              a("Complete study block", () => {
                changeBlock(d, t, b, "done");
                planner();
              }),
              a("Lock block", () => {
                changeBlock(d, t, b, "locked");
                planner();
              }),
              a("Move block", () =>
                dialog(
                  "Reserve study time",
                  ["YYYY-MM-DD HH:mm · " + p.zone],
                  ([x]) => {
                    changeBlock(d, t, b, "locked", when(x));
                    planner();
                  },
                ),
              ),
              a("Skip this slot", () => {
                changeBlock(d, t, b, "skip");
                planner();
              }),
              a("Unlock", () => {
                changeBlock(d, t, b, "unlock");
                planner();
              }),
            ]
          : []),
        a("Tutor and Live Tutor", tutorAction),
        a("Edit estimate and priority", () => edit(t, !!i)),
        a("Postpone task", () =>
          dialog("Earliest start", ["YYYY-MM-DD HH:mm"], ([x]) => {
            addTask(d, { ...t, after: when(x) });
            planner();
          }),
        ),
        ...(i ? [a("Open original coursework", () => assignment(s!, i))] : []),
        ...(t.id.startsWith("review:")
          ? [a("Review cards", () => run("/review"))]
          : []),
        ...(t.id.startsWith("lesson:")
          ? [a("Resume course", () => run("/resume " + t.id.split(":")[1]))]
          : []),
        a("Planner", planner),
      ],
    );
  }
  function availability() {
    const p = planFor(d);
    const update = () => {
      savePlan(d, p);
      planner();
    };
    show(
      "Availability",
      p.zone +
        " · " +
        p.session +
        "m + " +
        p.gap +
        "m break\n" +
        p.week
          .map(
            (w, i) =>
              ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i] +
              "   " +
              w.start +
              "–" +
              w.end +
              "   " +
              w.limit +
              "m",
          )
          .join("\n") +
        "\n" +
        p.calendar.length +
        " fixed commitments",
      [
        a("Set hours and daily limit", () =>
          dialog(
            "Availability",
            [
              "weekdays, weekend, 1–7 (Monday first), YYYY-MM-DD exception or B",
              "Start HH:mm",
              "End HH:mm",
              "Daily minutes · 0 for unavailable",
              "For B enter an A date YYYY-MM-DD, otherwise -",
            ],
            ([which, start, end, limit, anchor]) => {
              const w = windowSchema.parse({
                start,
                end,
                limit: Number(limit),
              });
              if (which === "B") {
                p.anchor = anchor;
                p.alternate = w;
              } else if (which.includes("-")) p.exceptions[which] = w;
              else {
                const idx =
                  which === "weekdays"
                    ? [0, 1, 2, 3, 4]
                    : which === "weekend"
                      ? [5, 6]
                      : [Number(which) - 1];
                for (const i of idx) {
                  if (!p.week[i]) throw Error("Invalid weekday");
                  p.week[i] = w;
                }
              }
              update();
            },
          ),
        ),
        a("Session, break and zone", () =>
          dialog(
            "Study rhythm",
            [
              "Session length in minutes",
              "Minimum break in minutes",
              "IANA zone · " + p.zone,
            ],
            ([x, y, z]) => {
              p.session = Number(x);
              p.gap = Number(y);
              p.zone = z;
              update();
            },
          ),
        ),
        a("Add fixed commitment", () =>
          dialog(
            "Fixed commitment",
            ["Title", "YYYY-MM-DD", "Start HH:mm", "End HH:mm"],
            ([title, day, start, end]) => {
              p.calendar.push({
                title,
                start: instant(day, start, p.zone),
                end: instant(day, end, p.zone),
                allDay: false,
                key: randomUUID(),
              });
              update();
            },
          ),
        ),
        a("Import iCalendar", calendar),
        a("Disable alternating days", () => {
          delete p.anchor;
          delete p.alternate;
          update();
        }),
        ...p.calendar.map((c) =>
          a("Remove " + stamp(c.start, p.zone) + " " + c.title, () => {
            p.calendar = p.calendar.filter((x) => x.key !== c.key);
            update();
          }),
        ),
        a("Planner", planner),
      ],
    );
  }
  function plannerView() {
    const { p, body, blocks, invalid, backlog, when } = week(d);
    return {
      title: "Planner · seven days",
      body,
      actions: [
        a("Create task", () => edit()),
        a("Availability and commitments", availability),
        a("Export week to iCalendar", () =>
          dialog("Calendar export", ["New .ics path"], ([path]) => {
            exportWeek(d, path);
            planner();
          }),
        ),
        ...[...invalid, ...blocks].map((b) =>
          a(when(b), () =>
            taskView(
              p.tasks.find((t) => t.id === b.task)!,
              b,
            ),
          ),
        ),
        ...backlog.map((t) => a("Backlog · " + t.title, () => taskView(t))),
        a("School", home),
      ],
    };
  }
  return { schoolView, plannerView, tutor };
}
