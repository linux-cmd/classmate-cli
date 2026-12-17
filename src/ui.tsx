import { refresh as refreshSchool } from "./school.js";
import { connected, overview as summaryToday } from "./connected.js";
import type { Focus } from "./engine.js";
import { LiveTutor } from "./live.js";
import { capture } from "./voice.js";
import {
  suggested,
  command,
  experiments,
  models,
  exercises,
} from "./activities.js";
import { stopLabs } from "./studio.js";
import { formatContent, stablePrefix, unicodeMath } from "./format.js";
import { useMemo } from "react";
import { kinds } from "./templates.js";
import { analytics, pace } from "./insights.js";
import { sheet } from "./assessment.js";
import { useEffect, useState, useRef } from "react";
import { Box, Text, render, useWindowSize, useInput, useApp } from "ink";
import width from "string-width";
import wrap from "wrap-ansi";
import { Engine, summary } from "./engine.js";
import { stats, due, course, knowledge, meta, stages } from "./learn.js";
import { failure } from "./provider.js";
import { stripVTControlCharacters } from "node:util";
export const clean = (s: string) =>
  stripVTControlCharacters(s).replace(
    // oxlint-disable-next-line no-control-regex
    /[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e]/g,
    "",
  );
const pages = [
  "Overview",
  "Learn",
  "AI Tutor",
  "Practice",
  "Review",
  "Laboratory",
  "Library",
  "Knowledge",
  "Analytics",
  "School",
  "Planner",
  "Settings",
];
const commands = [
  "test",
  "papers",
  "paper",
  "flag",
  "respond",
  "submit",
  "adjust",
  "math",
  "python",
  "simulate",
  "explore",
  "close",
  "calc",
  "binomial",
  "sample",
  "prove",
  "capabilities",
  "quick",
  "deep",
  "exam",
  "project",
  "ask",
  "resume",
  "lesson",
  "lessons",
  "offline",
  "quiz",
  "pending",
  "answer",
  "hint",
  "review",
  "flip",
  "rate",
  "card",
  "cards",
  "save",
  "note",
  "notes",
  "edit",
  "goal",
  "profile",
  "erase",
  "goals",
  "courses",
  "history",
  "new",
  "open",
  "skip",
  "revisit",
  "knowledge",
  "stats",
  "search",
  "import",
  "library",
  "study",
  "website",
  "passage",
  "auto-research",
  "research",
  "lab",
  "speak",
  "listen",
  "theme",
  "rewards",
  "ollama",
  "login",
  "cloud",
  "status",
  "models",
  "model",
  "logout",
  "usage",
  "backup",
  "restore",
  "delete",
  "quit",
];
type Action = { label: string; go: () => void };
type Dialog = {
  title: string;
  fields: string[];
  values: string[];
  done: (args: string[]) => void;
  secret?: boolean;
};
type View = {
  title: string;
  body: string;
  actions: Action[];
  deadline?: number;
};
function Menu({
  items,
  cursor,
  height,
  fg,
  bg,
  muted,
}: {
  items: Action[];
  cursor: number;
  height: number;
  fg: string;
  bg: string;
  muted: string;
}) {
  const from = Math.max(0, cursor - height + 1);
  return (
    <Box flexDirection="column" height={height} overflow="hidden">
      {items.slice(from, from + height).map(({ label }, i) => (
        <Text
          key={i}
          color={cursor === i + from ? bg : muted}
          backgroundColor={cursor === i + from ? fg : bg}
          wrap="truncate"
        >
          {cursor === i + from ? "  ›  " : "     "}
          {clean(label)}
        </Text>
      ))}
    </Box>
  );
}
function bar(n: number, total: number) {
  const fill = Math.round((n * 10) / Math.max(total, 1));
  return "━".repeat(fill) + "·".repeat(10 - fill) + "  " + n + "/" + total;
}
export function App({ engine: e }: { engine: Engine }) {
  const { columns, rows } = useWindowSize(),
    { exit } = useApp(),
    d = e.db;
  const [focusStudy, scope] = useState<Focus>();
  const [live, showLive] = useState(false);
  const [dictate, answerMode] = useState(false);
  const [index, page] = useState(0),
    [input, type] = useState(""),
    [view, set] = useState<View | null>(null),
    [modal, form] = useState<Dialog | null>(null),
    [busy, work] = useState(false),
    [cursor, point] = useState(0),
    [offset, scroll] = useState(0),
    [palette, toggle] = useState(false),
    [size, resize] = useState(20),
    [error, warn] = useState("");
  const [back, move] = useState(0),
    [connection, status] = useState("");
  const typed = Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(input),
    (s) => s.segment,
  );
  const caret = Math.max(0, typed.length - back);
  const readable =
    modal?.secret && modal.values.length ? typed.map(() => "•") : typed;
  const deadline = view?.deadline ?? 0;
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    if (!deadline) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const automatic = d.pref("canvasInterval") === "on";
  useEffect(() => {
    if (!automatic) return;
    const ac = new AbortController();
    let running = false;
    const timer = setInterval(async () => {
      if (running || controller.current) return;
      running = true;
      try {
        await refreshSchool(d, ac.signal);
        tick(Date.now());
      } catch {
        if (!ac.signal.aborted)
          warn(
            "Canvas refresh incomplete. Previous snapshot kept. Retry in School.",
          );
      } finally {
        running = false;
      }
    }, 3600000);
    return () => {
      clearInterval(timer);
      ac.abort();
    };
  }, [automatic, d]);
  const activeProvider = e.name;
  useEffect(() => {
    let active = true;
    status("");
    if (activeProvider === "ChatGPT")
      void e
        .run("/status")
        .then((s) => {
          if (active)
            status(s.includes("plan authorized") ? "Authorized" : "Reconnect");
        })
        .catch(() => {
          if (active) status("Unavailable");
        });
    return () => {
      active = false;
    };
  }, [activeProvider, e]);
  useEffect(() => {
    if (!input) move(0);
  }, [input]);
  const controller = useRef<AbortController | null>(null);
  const theme = d.pref("theme"),
    light = theme === "light",
    bg = light ? "#f5f5f4" : theme === "oled" ? "#000000" : "#151618",
    fg = light ? "#161718" : "#f5f5f5",
    muted = light ? "#42434a" : "#b5b7bc",
    edge = light ? "#93959a" : "#57595e";
  const side = columns >= 76 && rows >= 18 ? size : 0,
    w = Math.max(18, columns - side - 6),
    height = Math.max(5, rows - 9);
  const action = (label: string, go: () => void) => ({ label, go });
  function reset() {
    move(0);
    scroll(0);
    point(0);
    type("");
    warn("");
    toggle(false);
    form(null);
  }
  const studyReturn = useRef<{ view: View; offset: number } | null>(null);
  function navigate(n: number) {
    studyReturn.current = null;
    reset();
    page((n + pages.length) % pages.length);
    set(null);
  }
  function display(
    title: string,
    body: string,
    actions: Action[] = [],
    deadline?: number,
  ) {
    reset();
    set({ title, body, actions, deadline });
  }
  function dialog(
    title: string,
    fields: string[],
    done: Dialog["done"],
    secret = false,
  ) {
    reset();
    form({ title, fields, values: [], done, secret });
  }
  const ask = (label: string, cmd: string, prompt = label) =>
    action(label, () =>
      dialog(label, [prompt], ([v]) => void run(cmd + " " + v)),
    );
  const button = (label: string, cmd: string) =>
    action(label, () => void run(cmd));
  function wizard(mode: string) {
    const docs = d.list("document");
    dialog(
      "Build a path",
      [
        "Subject and outcome",
        "Starting knowledge",
        "Depth and rigor",
        "Deadline (YYYY-MM-DD or flexible)",
        "Time available per week",
        "How do you learn best?",
        ...(docs.length
          ? [
              "Material ID or none · " +
                summary(docs.slice(0, 4)).replaceAll("\n", "  "),
            ]
          : []),
      ],
      ([goal, prior, depth, date, time, style, material]) => {
        const source = Number(material);
        if (source && !docs.some((r) => r.id === source)) {
          warn("Unknown material ID");
          return;
        }
        void run(
          mode +
            " " +
            (source ? "#" + source + " " : "") +
            goal +
            " · Starting point " +
            prior +
            " · Depth " +
            depth +
            " · Deadline " +
            date +
            " · Weekly time " +
            time +
            " · Style " +
            style,
        );
      },
    );
  }
  function paths() {
    return [
      action("Build a path    Guided course", () => wizard("/deep")),
      action("Prepare for an exam", () => wizard("/exam")),
      action("Learn through a project", () => wizard("/project")),
    ];
  }
  function tree() {
    const c = course(d);
    const count = c.marks.filter((x) => x === "pass").length;
    display(
      c.p.subject,
      bar(count, c.p.units.length) +
        " passed     " +
        Math.round((100 * count) / c.p.units.length) +
        "%\n" +
        (c.next < 0
          ? "Path complete"
          : "Next    " + c.p.units[c.next].concept) +
        "\n" +
        pace(d),
      [
        ...(c.next >= 0
          ? [button("Continue recommended lesson", "/lesson")]
          : []),
        action("Diagnostic assessment", () => begin("diagnostic")),
        action("Live Tutor", () => showLive(true)),
        ask(
          "Adjust pace or deadline",
          "/adjust",
          "New pace, rigor or deadline YYYY-MM-DD",
        ),
        ...c.p.units.map((u, i) =>
          action(
            String(i + 1).padStart(2, "0") +
              "  " +
              c.marks[i].toUpperCase().padEnd(7) +
              " " +
              u.concept,
            () => unit(i + 1),
          ),
        ),
        button("Back to courses", "/courses"),
      ],
    );
  }
  function unit(n: number) {
    const c = course(d),
      u = c.p.units[n - 1];
    display(
      u.concept,
      u.module +
        "\n" +
        u.objective +
        "\nPrerequisites   " +
        (u.requires.join(" · ") || "None"),
      [
        ...lessonButtons(n),
        ...u.requires.map((k) =>
          action("Prerequisite · " + c.p.units[k - 1].concept, () => unit(k)),
        ),
        button("Check understanding", "/quiz " + n + " MCQ"),
        button("Skip known topic", "/skip " + n),
        button("Revisit topic", "/revisit " + n),
        action("Curriculum", tree),
      ],
    );
  }
  function lessonButtons(n: number) {
    const c = course(d);
    return stages(c.p.units[n - 1]).map((label, i) =>
      button(i + 1 + "   " + label, "/lesson " + n + "." + (i + 1)),
    );
  }
  function courses() {
    return d.list("course").map((r) => {
      const c = course(d, r.id);
      return button(
        bar(c.marks.filter((x) => x === "pass").length, c.p.units.length) +
          "  " +
          c.p.subject,
        "/resume " + r.id,
      );
    });
  }
  function records(kind: string) {
    return d
      .list(kind)
      .map((r) => button("#" + r.id + "   " + r.title, "/open " + r.id));
  }
  const tutor = ask("Ask the tutor", "/ask", "What would you like to explore?");
  const tools = [
    tutor,
    button("Bookmark in notebook", "/save"),
    button("Read aloud", "/speak"),
  ];
  const endCapture = useRef<null | (() => void)>(null);
  async function recordVoice() {
    const ac = new AbortController();
    controller.current = ac;
    work(true);
    display(
      "Recording · Windows default microphone",
      "Enter stops recording · Esc cancels. Maximum 40 seconds. Review your transcript before sending.",
    );
    try {
      const transcript = await capture(ac.signal, (fn) => {
        endCapture.current = fn;
      });
      if (!transcript) throw Error("No speech recognized. Try again or type.");
      display(
        "Voice Tutor",
        "Edit your transcript. Enter sends it to " +
          e.name +
          ". Esc discards it.",
      );
      type(transcript);
    } catch (err) {
      display(
        "Voice Tutor",
        ac.signal.aborted ? "Recording cancelled" : failure(err),
        [tutor],
      );
    } finally {
      controller.current = null;
      endCapture.current = null;
      work(false);
    }
  }
  function voiceTools() {
    return [
      ...(process.platform === "win32"
        ? [
            action(
              "Start recording · default microphone",
              () => void recordVoice(),
            ),
          ]
        : []),
      tutor,
      button("Read latest response", "/speak"),
      ...(process.env.CLASSMATE_VOICEBOX
        ? [
            button("Voicebox profiles", "/voicebox"),
            ask(
              "Generate in Voicebox history",
              "/voicebox-save",
              "Voice number and note, chat or lesson ID · saves audio in Voicebox",
            ),
          ]
        : []),
      ...(process.platform === "win32"
        ? [
            button("Choose voice", "/voices"),
            ask("Speech rate", "/rate-voice", "Windows speech speed · −5 to 5"),
          ]
        : []),
    ];
  }
  function openTools(body: string) {
    const a = suggested(body);
    return [
      ...(a
        ? [
            action("Suggested · " + a.objective, () =>
              display(
                a.concept,
                a.explanation +
                  (a.expected ? "\nExpected · " + a.expected : ""),
                [button("Open " + a.parameters.type, command(a))],
              ),
            ),
          ]
        : []),
      action("Mathematics Studio", mathMenu),
      action("Live Tutor", () => showLive(true)),
      action("Programming Studio", programMenu),
      action("Simulation Studio", simMenu),
    ];
  }
  function mathMenu() {
    display(
      "Mathematics Studio",
      "Use x, real arithmetic and integer powers 1–12. Open SymPy for equations, functions, calculus and determinants.",
      [
        button("Explore a quadratic", "/math"),
        ask(
          "Sample statistics",
          "/sample",
          "Numbers separated by spaces, e.g. 1 5 6",
        ),
        ask(
          "Binomial probability",
          "/binomial",
          "Trials, probability and successes, e.g. 10 0.5 4",
        ),
        ask("Explore an expression", "/math", "For example x^2-5*x+6"),
        ask(
          "Exact polynomial calculation",
          "/calc",
          "Enter (x+2)^2 or diff x^3",
        ),
        ask(
          "Derivative practice",
          "/prove",
          "Enter a polynomial to differentiate",
        ),
        ...d
          .list("note")
          .filter((r) => meta(r).studio === "math")
          .map((r) =>
            button(
              "Review #" + r.id + " · " + r.body.slice(0, 48),
              "/open " + r.id,
            ),
          ),
      ],
    );
  }
  function simMenu() {
    display(
      "Simulation Studio",
      "Select a model to change parameters and compare curves.",
      experiments.map((id) =>
        button(id + "   " + models[id].goal, "/simulate " + id),
      ),
    );
  }
  function programMenu() {
    display(
      "Programming Studio",
      "Constrained Python · local Pyodide exercises with starter code and tests.",
      [
        ...exercises.map((id) => button("Practice " + id, "/python " + id)),
        ...d
          .list("note")
          .filter((r) => meta(r).studio === "python")
          .map((r) =>
            button(
              "Reopen #" + r.id + " · " + meta(r).exercise,
              "/program " + r.id,
            ),
          ),
      ],
    );
  }
  function connect() {
    return [
      action("Sign in with ChatGPT", () =>
        display(
          "ChatGPT plan",
          "Authorize plan use in the browser. Verification uses one short request.",
          [button("Continue and authorize plan use", "/login consent")],
        ),
      ),
      button("Use saved ChatGPT plan · sends a test", "/cloud"),
      button("Connect to local Ollama", "/ollama"),
      button("Connection status", "/status"),
      button("Test provider and models", "/diagnose"),
      button("Choose model", "/models"),
      button("Manage ChatGPT usage", "/usage"),
      button("Study offline", "/offline"),
      button("Disconnect ChatGPT", "/logout"),
    ];
  }
  function protect(restore: boolean) {
    const title = restore
      ? "Replace all study data from encrypted backup"
      : "Create encrypted backup";
    dialog(
      title,
      ["File path", "Passphrase · minimum 12 characters"],
      ([file, pw]) => {
        if (restore) {
          d.restore(file, pw);
          studyReturn.current = null;
          stopLabs();
          e.selection = undefined;
        } else d.backup(file, pw);
        display(title, "Completed");
      },
      true,
    );
  }
  function deck() {
    return [
      button("Recall next card", "/review"),
      action("Make a flashcard", () =>
        dialog(
          "New card",
          ["Prompt", "Answer"],
          ([q, a]) => void run("/card " + q + " | " + a),
        ),
      ),
      ...records("card"),
    ];
  }
  function papers() {
    return d
      .list("assessment")
      .map((r) => button(meta(r).status + "    " + r.title, "/paper " + r.id));
  }
  function begin(kind: string) {
    dialog(
      "Configure " + kind,
      [
        "Question count  ·  1–100",
        "Time in minutes  ·  0 for untimed",
        "Course positions · all or 1,2,3 (repeat to weight)\n" +
          course(d)
            .p.units.map((u, i) => i + 1 + " " + u.concept)
            .join("\n"),
        "Format  ·  mixed, MCQ, numeric, short, essay, FRQ or reasoning",
      ],
      ([n, t, units, style]) =>
        void run(
          "/test " +
            kind +
            " " +
            n +
            " " +
            Number(t) * 60 +
            " " +
            units.replaceAll(" ", "") +
            " " +
            style,
        ),
    );
  }
  function paperView(result: string) {
    const { m, q } = sheet(d);
    if (m.status === "complete") {
      const weak = [
        ...new Set(
          m.items
            .filter(
              (a) =>
                a.grade!.score < 0.8 &&
                !(a.calculation === "derivative" && a.grade?.uncertain),
            )
            .map((a) => a.unit),
        ),
      ];
      return display("Results · unofficial", result, [
        action("Live Tutor", () => showLive(true)),
        ...weak.flatMap((n) => [
          button("Repair unit " + n, "/lesson " + n + " repair"),
          button("Reassess unit " + n, "/test practice 2 0 " + n),
        ]),
        action("Curriculum", tree),
        button("Review cards", "/review"),
      ]);
    }
    if (m.status === "paused")
      return display("Paused", result, [button("Resume", "/paper")]);
    display(
      "Assessment",
      result,
      [
        ...q.choices.map((x, i) =>
          button(
            String.fromCharCode(65 + i) + "   " + x,
            "/respond " + String.fromCharCode(65 + i),
          ),
        ),
        ...(q.choices.length
          ? []
          : [
              action("Enter or replace answer", () => {
                dialog(
                  "Response",
                  ["Edit and press Enter to save"],
                  ([v]) => void run("/respond " + v),
                );
                type(q.response);
              }),
            ]),
        ...(!q.choices.length
          ? [
              action("Dictate or type answer", () => {
                answerMode(true);
                showLive(true);
              }),
            ]
          : []),
        ...(m.cursor + 1 < m.items.length
          ? [button("Next question", "/jump " + (m.cursor + 2))]
          : []),
        ...(m.cursor ? [button("Previous question", "/jump " + m.cursor)] : []),
        button(q.flag ? "Remove flag" : "Flag for review", "/flag"),
        action("Question navigator", () =>
          display(
            "Questions",
            "Choose a question",
            m.items.map((a, i) =>
              button(
                i +
                  1 +
                  "   " +
                  (a.flag ? "Flagged   " : "") +
                  (a.response ? "Answered   " : "Blank   ") +
                  a.question,
                "/jump " + (i + 1),
              ),
            ),
          ),
        ),
        ...(m.mode === "practice" ? [button("Hint", "/clue")] : []),
        ...(!m.seconds && m.mode !== "exam" ? [button("Pause", "/pause")] : []),
        action("Finish and submit", () =>
          display(
            "Submit assessment?",
            m.items.filter((a) => !a.response).length +
              " unanswered · answers will lock",
            [
              button("Return to questions", "/paper"),
              button("Submit now", "/submit"),
            ],
          ),
        ),
      ],
      m.deadline,
    );
  }
  function practice() {
    return [
      ...["diagnostic", "practice", "exam"].map((kind) =>
        action("Start " + kind, () => begin(kind)),
      ),
      ...papers(),
      button("Start a quick question", "/quiz"),
      button("Resume quick question", "/pending"),
    ];
  }
  const linked = connected({
    e,
    show: display,
    dialog,
    live: (f) => {
      scope(f);
      showLive(true);
    },
    go: navigate,
    run,
    wait: (label, fn) => {
      const old = view,
        ac = new AbortController();
      controller.current = ac;
      work(true);
      display(label, "Working · Esc cancels");
      void fn(ac.signal)
        .catch((err) => {
          set(old);
          warn(ac.signal.aborted ? "Cancelled" : failure(err));
        })
        .finally(() => {
          work(false);
          controller.current = null;
        });
    },
  });
  function screen(): View {
    const title = pages[index],
      active = d.pref("active") ? course(d) : null;
    const overview =
      stats(d) +
      "\n\nToday   " +
      due(d).length +
      " due    " +
      (active
        ? active.next < 0
          ? "Path complete"
          : active.p.units[active.next].concept
        : "Choose a learning goal") +
      (active
        ? "\n" +
          bar(
            active.marks.filter((m) => m === "pass").length,
            active.p.units.length,
          ) +
          "   " +
          active.p.subject
        : "") +
      "\n" +
      (d.list("goal")[0]?.body ?? "Learn anything. Master everything.") +
      (active ? "\n" + pace(d) : "");
    switch (index) {
      case 9:
        return linked.schoolView();
      case 10:
        return linked.plannerView();
      case 0:
        return {
          title: "Your learning workspace",
          body: overview + "\n" + summaryToday(e),
          actions: [
            ...(e.name === "Offline" ? connect().slice(0, 3) : []),
            ...(active ? [action("Continue learning", tree)] : []),
            ...paths(),
            ask("Set a goal", "/goal"),
            ...courses(),
            ...records("chat"),
          ],
        };
      case 1:
        return {
          title: "Learn",
          body: "Build a path · choose an outcome or resume a course",
          actions: [...paths(), ...courses(), ...records("lesson")],
        };
      case 2:
        return {
          title,
          body:
            "Explore a question or follow up on your current lesson.\n" +
            (d.list("chat")[0]?.title ?? ""),
          actions: [
            tutor,
            action("Live Tutor", () => showLive(true)),
            button("Start fresh", "/new"),
            button("Speak a question", "/listen"),
            ...records("chat"),
          ],
        };
      case 3:
        return {
          title,
          body: active?.p.subject ?? "Choose a course first.",
          actions: active ? practice() : [...paths(), ...courses()],
        };
      case 4:
        return {
          title,
          body: due(d).length + " cards ready for recall",
          actions: deck(),
        };
      case 5:
        return {
          title,
          body: "Explore mathematics in a local browser window.",
          actions: [
            action("Mathematics Studio", mathMenu),
            action("Programming Studio", programMenu),
            action("Simulation Studio", simMenu),
            action("Knowledge Explorer", () =>
              display("Concepts", "Explore the course or all subjects.", [
                button("Course", "/explore course"),
                button("Global", "/explore global"),
              ]),
            ),
            action("Live Tutor", () => showLive(true)),
            action("Voice Tutor", () =>
              display(
                "Voice Tutor",
                "Record a question or type. Nothing is sent until you confirm.",
                voiceTools(),
              ),
            ),
            button("Close laboratory sessions", "/close"),
            ask("Preview an equation", "/lab", "Enter TeX"),
            ...kinds.map((k) => button("Explore " + k, "/visual " + k)),
            ...(active
              ? [button("Prerequisite map", "/visual knowledge")]
              : []),
            ...d
              .list("document")
              .map((r) =>
                button("Preview " + r.title, "/visual document " + r.id),
              ),
          ],
        };
      case 6:
        return {
          title,
          body: "Materials and notebook",
          actions: [
            ask("Import a document", "/import", "Local file path"),
            ask("Search your library", "/search"),
            ask("Import website", "/website", "Public HTTPS URL"),
            ask("Research a topic", "/research"),
            ask("Create a note", "/note"),
            ...records("document"),
            ...records("note"),
          ],
        };
      case 7:
        return {
          title,
          body:
            "Estimates use one prior success and miss · measured by skill below\n" +
            knowledge(d),
          actions: [...courses(), ...records("attempt")],
        };
      case 8:
        return {
          title,
          body: analytics(d),
          actions: [...papers(), ...records("attempt")],
        };
      default:
        return {
          title,
          body: "Selected   " + e.name + "   /   " + d.pref("model", "auto"),
          actions: [
            ...connect(),
            button("Studio and voice setup", "/capabilities"),
            ...["dark", "light", "oled"].map((t) =>
              button("Appearance   " + t, "/theme " + t),
            ),
            ask("Teaching preferences", "/profile"),
            button(
              "Toggle rewards",
              "/rewards " + (d.pref("rewards") === "off" ? "on" : "off"),
            ),
            button(
              "Auto research · " + d.pref("research", "off"),
              "/auto-research " + (d.pref("research") === "on" ? "off" : "on"),
            ),
            action("Encrypted snapshots", linked.snapshots),
            action("Software updates", linked.updates),
            action("Voice idle timeout", () =>
              dialog("Voice idle timeout", ["Minutes · 1 to 30"], ([n]) => {
                if (!Number.isInteger(+n) || +n < 1 || +n > 30)
                  throw Error("Use 1–30 minutes");
                d.set("speechIdle", n);
              }),
            ),
            action("Encrypted backup", () => protect(false)),
            action("Restore encrypted backup", () => protect(true)),
          ],
        };
    }
  }
  async function run(value: string) {
    if (!value) return;
    if (value === "/quit") {
      stopLabs();
      exit();
      return;
    }
    const old = view;
    const ac = new AbortController();
    controller.current = ac;
    work(true);
    display(
      "Working",
      value.startsWith("/speak")
        ? "Playing local speech · Esc stops"
        : "Preparing…",
    );
    let text = "",
      lastDraw = 0;
    try {
      const result = await e.run(value, ac.signal, (x) => {
        text += x;
        if (x.includes("\n") || Date.now() - lastDraw > 150) {
          lastDraw = Date.now();
          set({
            title: "Teaching",
            body: stablePrefix(text) || "Preparing…",
            actions: [],
          });
        }
      });
      if (/^\/(restore|erase|delete)\b/.test(value)) studyReturn.current = null;
      const [verb, arg] = value.split(" "),
        n = Number(d.pref("unit")) || 1;
      if (
        [
          "/test",
          "/paper",
          "/respond",
          "/jump",
          "/clue",
          "/flag",
          "/pause",
          "/submit",
        ].includes(verb)
      )
        return paperView(result);
      if (
        ["/resume", "/deep", "/exam", "/project", "/skip", "/revisit"].includes(
          verb,
        )
      )
        return tree();
      if (verb === "/voices")
        return display(
          "Installed voices",
          "Windows Speech",
          ["default", ...result.split(/\r?\n/)].map((v) =>
            button(v, "/voice " + v),
          ),
        );
      if (["/binomial", "/sample"].includes(verb))
        return display("Computed result", result, [
          button("Save to notes", "/note " + value + " → " + result),
          button(
            "Explain with selected AI",
            "/ask Explain this result: " + value + " → " + result,
          ),
          action("Back to mathematics", mathMenu),
        ]);
      if (verb === "/calc")
        return display("Exact result", result, [
          button("Save to notes", "/note " + value.slice(6) + " → " + result),
          button(
            "Ask for an AI explanation",
            "/ask Explain this calculation: " + value.slice(6) + " → " + result,
          ),
          button(
            "Related derivative practice",
            "/prove " + value.slice(6).replace(/^diff /, ""),
          ),
        ]);
      if (verb === "/prove" && !value.includes("|"))
        return display("Derivative practice", result, [
          ask("Answer", "/prove " + value.slice(7) + " |"),
        ]);
      if (verb === "/speak")
        return display("Voice Tutor", result, voiceTools());
      if (
        [
          "/simulate",
          "/math",
          "/python",
          "/explore",
          "/program",
          "/lab",
          "/visual",
        ].includes(verb)
      )
        return display("Laboratory", result, [
          ...(verb === "/explore"
            ? [
                button("Open selected concept", "/focus"),
                button("Review due cards", "/review"),
              ]
            : []),
          ...(old
            ? [
                action("Return to " + old.title, () => {
                  reset();
                  set(old);
                }),
              ]
            : []),
          ...(verb === "/math"
            ? [action("View saved results", mathMenu)]
            : verb === "/program" || verb === "/python"
              ? [action("View saved programs", programMenu)]
              : []),
          button("Close laboratory sessions", "/close"),
          action("Browse laboratories", () => navigate(5)),
        ]);
      if (verb === "/focus" && e.selection) return unit(e.selection.unit);
      if (verb === "/courses")
        return display("Courses", "Select a path", courses());
      if (verb === "/lesson")
        return display(
          "Lesson " + n + " · generated",
          result.replace(/\[\[lab:[a-z]+\]\]/g, ""),
          [
            button("Practice this lesson", "/test practice 2 0 " + n),
            ...kinds
              .filter((k) => result.includes("[[lab:" + k + "]]"))
              .map((k) =>
                button("Open suggested " + k + " lab", "/visual " + k),
              ),
            ...openTools(result),
            ...lessonButtons(n),
            action("Explore in laboratory", () => navigate(5)),
            ...tools,
            ...[
              "Simplify",
              "Go deeper",
              "Explain differently",
              "Demonstrate",
              "Derive",
            ].map((t) => button(t, "/lesson " + (arg || n) + " " + t)),
            action("Curriculum", tree),
          ],
        );
      if (["/quiz", "/pending", "/hint"].includes(verb)) {
        const r = d.list("quiz").find((a) => !meta(a).done)!;
        display(
          "Quick practice",
          r.body + (verb === "/hint" ? "\n" + result : ""),
          [
            ...meta(r).q.choices.map((v: string, i: number) =>
              button(
                String.fromCharCode(65 + i) + "   " + v,
                "/answer " + String.fromCharCode(65 + i),
              ),
            ),
            ask("Enter response", "/answer"),
            button("Hint", "/hint"),
          ],
        );
        return;
      }
      if (verb === "/answer")
        return display("Feedback", result, [
          action("Curriculum", tree),
          button("Targeted lesson", "/lesson"),
          button("Review", "/review"),
        ]);
      if (verb === "/review" && due(d).length)
        return display("Recall", result.split("\n\nRecall")[0], [
          button("Reveal answer", "/flip"),
        ]);
      if (verb === "/flip" && due(d).length)
        return display(
          "Rate recall",
          result.split("\n/rate")[0],
          ["Again", "Hard", "Good", "Easy"].map((x, i) =>
            button(x, "/rate " + (i + 1)),
          ),
        );
      if (verb === "/rate" || verb === "/card")
        return display("Review", result, deck());
      if (verb === "/models")
        return display(
          "Choose a model",
          "Available from " + e.name,
          ["auto", ...result.split("\n")].map((m) => button(m, "/model " + m)),
        );
      if (verb === "/search")
        return display(
          "Matches",
          result,
          d.find(value.slice(8)).map((r) => button(r.title, "/open " + r.id)),
        );
      if (verb === "/open") {
        const r = d.get(Number(arg));
        return display(r.kind, result, [
          ...(["lesson", "chat"].includes(r.kind) ? openTools(r.body) : []),
          ...(r.kind === "document"
            ? [
                ask("Study this material", "/study " + arg),
                ask("Make a course from this", "/deep #" + arg),
              ]
            : []),
          ...(["note", "card"].includes(r.kind)
            ? [ask("Edit text", "/edit " + arg)]
            : []),
          ...(meta(r).studio === "math"
            ? [
                button(
                  "Explain with selected AI",
                  "/ask Explain the computed result " + r.body,
                ),
                button("Related practice", "/prove " + r.body.split(" · ")[0]),
              ]
            : []),
          button("Save a copy", "/save " + arg),
          button("Read aloud", "/speak " + arg),
        ]);
      }
      if (verb === "/import" || verb === "/website") {
        const id = result.match(/#(\d+)/)?.[1];
        if (id)
          return display("Library", result, [
            button("Read material", "/open " + id),
            ask("Ask about this material", "/study " + id),
            ask("Create a course", "/deep #" + id),
          ]);
      }
      if (verb === "/listen") {
        navigate(2);
        type("/ask " + result);
        return;
      }
      const ai =
        !verb.startsWith("/") || ["/quick", "/ask", "/study"].includes(verb);
      display(
        ai ? "Tutor · generated" : "ClassMate",
        result,
        ai
          ? [
              ...tools,
              ...openTools(result),
              ...(process.platform === "win32"
                ? [action("Voice follow-up", () => void recordVoice())]
                : []),
            ]
          : [action("Back to " + pages[index], () => navigate(index))],
      );
    } catch (err) {
      set(old);
      if (
        value.startsWith("/test ") &&
        d.pref("paper") &&
        sheet(d).m.status === "building"
      )
        display("Generation paused", "Completed batches are saved.", [
          button("Resume", "/paper"),
        ]);
      warn(ac.signal.aborted ? "Cancelled" : failure(err));
      if (!ac.signal.aborted && failure(err).includes("Usage limit"))
        display("Usage limit", failure(err), [
          button("Manage allowance", "/usage"),
          button("Switch to Ollama", "/ollama"),
          button("Continue offline", "/offline"),
        ]);
    } finally {
      controller.current = null;
      work(false);
    }
  }
  const current = view ?? screen();
  const baseOptions = palette
    ? [
        ...pages.map((p, i) => action("Go to   " + p, () => navigate(i))),
        ...paths(),
        action("Live Tutor", () => {
          toggle(false);
          type("");
          showLive(true);
        }),
        ...connect(),
        ...courses(),
        ...commands.map((c) =>
          action("/" + c, () => {
            reset();
            type("/" + c + " ");
          }),
        ),
      ].filter((a) => a.label.toLowerCase().includes(input.toLowerCase()))
    : current.actions;
  const heading = palette
    ? "Command palette"
    : modal
      ? modal.title
      : deadline
        ? current.title +
          " · " +
          Math.max(0, Math.ceil((deadline - now) / 1000)) +
          "s"
        : current.title;
  const rawBody = palette
    ? "Search destinations, courses and commands"
    : modal
      ? "Step " +
        (modal.values.length + 1) +
        " of " +
        modal.fields.length +
        "\n\n" +
        modal.fields[modal.values.length]
      : current.body;
  const body = rawBody.replace(/\[\[(?:activity|lab):.{1,1100}?\]\]/g, "");
  const reading =
    !!view &&
    !palette &&
    !modal &&
    /^(Teaching|Tutor|Lesson|chat|lesson|note|document|Results|Feedback|Quick practice|Assessment|Recall|Rate recall|card)/i.test(
      view.title,
    );
  const { lines, formulas } = useMemo(
    () =>
      reading
        ? formatContent(body, w)
        : {
            lines: wrap(clean(body), w, { hard: true, trim: false }).split(
              "\n",
            ),
            formulas: [],
          },
    [body, w, reading],
  );
  const readingOptions =
    reading && !busy && formulas.length
      ? [
          ...baseOptions,
          action("Open equations in KaTeX", () =>
            display(
              "Equations",
              "Choose an expression",
              formulas.map((f, i) =>
                action(
                  "Expression " + (i + 1) + "   " + unicodeMath(f),
                  () =>
                    void import("./lab.js")
                      .then((m) => m.lab(f))
                      .catch((err) => warn(failure(err))),
                ),
              ),
            ),
          ),
        ]
      : baseOptions;
  const inReading =
    reading && /^(chat|lesson|tutor|results|feedback)/i.test(view?.title ?? "");
  useEffect(() => {
    if (inReading && !busy && view) studyReturn.current = { view, offset };
  }, [inReading, busy, view, offset]);
  const options =
    !palette &&
    !busy &&
    !modal &&
    !inReading &&
    view &&
    studyReturn.current &&
    [
      "Laboratory",
      "Equations",
      "Mathematics Studio",
      "Programming Studio",
      "Simulation Studio",
      "Exact result",
      "Computed result",
      "Derivative practice",
    ].includes(view.title)
      ? [
          action("Return to study", () => {
            const previous = studyReturn.current;
            if (previous) {
              reset();
              set(previous.view);
              scroll(previous.offset);
            }
          }),
          ...readingOptions,
        ]
      : readingOptions;
  const mh =
    modal || busy
      ? 0
      : Math.min(
          options.length,
          Math.max(2, height - 3),
          Math.max(Math.floor(height * 0.35), height - lines.length - 1),
        );
  const rh = height - mh,
    max = Math.max(0, lines.length - rh),
    start = busy ? max : Math.min(offset, max);
  const selected = Math.min(cursor, options.length - 1);
  useEffect(() => {
    if (!process.stdout.isTTY) return;
    const send = (mode: string) =>
      process.stdout.write("\x1b[?1000" + mode + "\x1b[?1006" + mode);
    send("h");
    return () => {
      send("l");
    };
  }, []);
  useInput(
    (s, k) => {
      try {
        if (k.ctrl && s === "c") {
          controller.current?.abort();
          stopLabs();
          exit();
          return;
        }
        if (busy) {
          if (k.return) endCapture.current?.();
          if (k.escape) controller.current?.abort();
          return;
        }
        if (k.escape) {
          if (modal || palette || input) reset();
          else navigate(index);
          return;
        }
        if (k.ctrl && s === "u") {
          type("");
          return;
        }
        if (!modal && k.ctrl && s === "k") {
          reset();
          toggle(!palette);
          return;
        }
        if (!modal && k.ctrl && (s === "l" || s === "h")) {
          resize(Math.min(32, Math.max(18, size + (s === "l" ? 2 : -2))));
          return;
        }
        const mouse = s.match(/\[<(\d+);(\d+);(\d+)(M|m)/);
        if (mouse) {
          const [, b, x, y, phase] = mouse;
          if (+b >= 64)
            scroll(Math.max(0, Math.min(max, start + (b === "64" ? -3 : 3))));
          if (phase === "M" && b === "0" && !modal) {
            if (+x <= side && +y >= 4 && +y < 4 + pages.length)
              navigate(+y - 4);
            else if (+x > side && +y >= 4 + rh && +y < 4 + rh + mh)
              options[+y - 4 - rh + Math.max(0, selected - mh + 1)]?.go();
          }
          return;
        }
        if (!modal && !palette && !input && (k.leftArrow || k.rightArrow)) {
          navigate(index + (k.leftArrow ? -1 : 1));
          return;
        }
        if (k.tab && palette) {
          if (options.length)
            point(
              (selected + (k.shift ? -1 : 1) + options.length) % options.length,
            );
          return;
        }
        if (k.tab && !modal) {
          navigate(index + (k.shift ? -1 : 1));
          return;
        }
        if (k.pageUp || k.pageDown) {
          scroll(Math.max(0, Math.min(max, start + (k.pageUp ? -rh : rh))));
          return;
        }
        if (k.upArrow || k.downArrow) {
          if (options.length)
            point(
              (selected + (k.upArrow ? -1 : 1) + options.length) %
                options.length,
            );
          return;
        }
        if (k.return) {
          const v = input.trim();
          if (modal) {
            if (!v) {
              warn("Enter a value to continue");
              return;
            }
            const values = [...modal.values, v];
            type("");
            warn("");
            if (values.length === modal.fields.length) {
              form(null);
              modal.done(values);
            } else form({ ...modal, values });
            return;
          }
          if (
            !palette &&
            v &&
            !v.startsWith("/") &&
            view?.deadline !== undefined
          ) {
            void run("/respond " + v);
            return;
          }
          if (view?.title === "Voice Tutor" && v && !palette) {
            void run("/ask " + v);
            return;
          }
          if (!v || palette) {
            options[selected]?.go();
            return;
          }
          void run(
            v.startsWith("/")
              ? v
              : index === 2 || view?.title.startsWith("Lesson")
                ? "/ask " + v
                : index === 6
                  ? "/search " + v
                  : v,
          );
          return;
        }
        if (palette) point(0);
        if (k.home) move(typed.length);
        else if (k.end) move(0);
        else if (k.leftArrow) move(Math.min(typed.length, back + 1));
        else if (k.rightArrow) move(Math.max(0, back - 1));
        else if (k.backspace || k.delete) {
          if (k.delete && back > 0) {
            typed.splice(caret, 1);
            move(back - 1);
            type(typed.join(""));
          } else if (k.backspace && caret > 0) {
            typed.splice(caret - 1, 1);
            type(typed.join(""));
          }
        } else if (!k.ctrl && !k.meta) {
          typed.splice(caret, 0, clean(s).replaceAll("\n", " "));
          type(typed.join(""));
        }
      } catch (err) {
        warn(failure(err));
      }
    },
    { isActive: !live },
  );
  if (live)
    return (
      <LiveTutor
        study={focusStudy}
        engine={e}
        bg={bg}
        fg={fg}
        muted={muted}
        onAnswer={
          dictate
            ? (value) => {
                answerMode(false);
                scope(undefined);
                showLive(false);
                void run("/respond " + value);
              }
            : undefined
        }
        back={() => {
          scope(undefined);
          showLive(false);
          answerMode(false);
        }}
        palette={() => {
          scope(undefined);
          showLive(false);
          answerMode(false);
          reset();
          toggle(true);
        }}
      />
    );
  if (columns < 38 || rows < 15)
    return <Text>ClassMate · resize to 38 × 15</Text>;
  let visibleStart = caret;
  let room = w - 7;
  while (visibleStart > 0 && (room -= width(readable[visibleStart - 1])) >= 0)
    visibleStart--;
  const hint = modal
    ? "Enter response"
    : palette
      ? "Filter…"
      : index === 6
        ? "Find a passage"
        : "What do you want to learn?";
  return (
    <Box width={columns} height={rows} backgroundColor={bg}>
      {side > 0 && (
        <Box
          width={side}
          flexShrink={0}
          flexDirection="column"
          borderStyle="single"
          borderTop={false}
          borderLeft={false}
          borderBottom={false}
          borderColor={edge}
          paddingX={1}
        >
          <Text> </Text>
          <Text bold color={fg}>
            {" "}
            CLASSMATE
          </Text>
          <Text> </Text>
          {pages.map((p, i) => (
            <Text
              key={p}
              color={i === index ? bg : muted}
              backgroundColor={i === index ? fg : bg}
            >
              {(" " + p).padEnd(side - 3)}
            </Text>
          ))}
          <Box flexGrow={1} />
          <Text color={muted}> {theme || "dark"} 0.4-pre</Text>
          <Text> </Text>
        </Box>
      )}
      <Box width={columns - side} flexDirection="column" paddingX={2}>
        <Text> </Text>
        <Box height={1} justifyContent="space-between">
          <Text bold color={fg} wrap="truncate">
            {clean(heading)}
          </Text>
          <Text color={muted} wrap="truncate">
            {e.name.toUpperCase()}{" "}
            {connection && columns > 90 ? connection : ""} ·{" "}
            {clean(d.pref("model", "auto")).slice(0, 15)}
          </Text>
        </Box>
        <Text color={edge}>{"─".repeat(w)}</Text>
        <Box height={rh} flexDirection="column" overflow="hidden">
          {lines.slice(start, start + rh).map((l, i) => (
            <Text key={i} wrap="truncate" color={fg} bold={i + start === 0}>
              {l || " "}
            </Text>
          ))}
        </Box>
        {mh > 0 && (
          <Menu
            items={options}
            cursor={selected}
            height={mh}
            fg={fg}
            bg={bg}
            muted={muted}
          />
        )}
        <Text
          color={error ? (light ? "#9c1111" : "#ffadad") : muted}
          wrap="truncate"
        >
          {clean(error) ||
            (busy
              ? "Working · Esc cancels"
              : modal
                ? "Enter Continue   Esc Cancel"
                : (max
                    ? "PgUp/Dn " +
                      (start + 1) +
                      "–" +
                      (start + rh) +
                      " of " +
                      lines.length +
                      "   "
                    : "") +
                  (options.length
                    ? "↑ ↓  " +
                      (selected + 1) +
                      "/" +
                      options.length +
                      "   Enter Select"
                    : " "))}
        </Text>
        <Box borderStyle="round" borderColor={modal ? fg : edge} paddingX={1}>
          <Text wrap="truncate" color={fg}>
            › {readable.slice(visibleStart, caret).join("")}
            <Text inverse>{readable[caret] ?? " "}</Text>
            {readable.slice(caret + 1).join("")}
            <Text color={muted}>{!input && !busy ? hint : ""}</Text>
          </Text>
        </Box>
        <Text color={muted} wrap="truncate">
          {" "}
          Ctrl K Search Tab Navigate Esc Back Ctrl C Exit
        </Text>
      </Box>
    </Box>
  );
}
export function launch(engine: Engine) {
  return render(<App engine={engine} />, {
    alternateScreen: true,
    exitOnCtrlC: false,
  });
}
