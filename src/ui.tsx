import { useEffect, useState, useRef } from "react";
import { Box, Text, render, useWindowSize, useInput, useApp } from "ink";
import wrap from "wrap-ansi";
import { Engine, summary } from "./engine.js";
import { stats, due, course, knowledge, meta } from "./learn.js";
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
  "Settings",
];
const commands = [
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
function dashboard(e: Engine, index: number) {
  const d = e.db,
    items = (kind: string, n = 6) => summary(d.list(kind).slice(0, n));
  const active = d.pref("active");
  const c = active ? course(d) : null;
  const reviews = due(d);
  const task = reviews.length
    ? "Recall " + reviews.length + " due · /review"
    : c && c.next >= 0
      ? "Study " + c.p.units[c.next].concept + " · /lesson"
      : "Start a subject · /deep";
  switch (index) {
    case 0:
      return (
        "**Learn anything. Master everything.**\n" +
        (e.name === "Offline"
          ? "Sign in with ChatGPT · /login     Local models · /ollama\n"
          : "\n") +
        stats(d) +
        "\n\n**Today**    " +
        task +
        "\n" +
        (c
          ? c.outline.split("\n").slice(0, 2).join("\n")
          : "No active course. Include your background and time budget.") +
        "\n\n**Goals**    /goal target and date\n" +
        items("goal", 2) +
        "\n\n**Recent sessions**    /open ID\n" +
        items("chat", 3)
      );
    case 1:
      return (
        "**Build a path**\n/deep Nuclear fusion from precalculus, six months\n/exam AP Statistics units 1–3 in a week\n/project Learn electronics by building a timer\n\n**Courses**   /resume ID   /lesson N   /skip N\n" +
        items("course") +
        "\n\n" +
        (c?.outline ?? "")
      );
    case 2:
      return (
        "**Ask a follow-up**    /new clears conversation context\n/ask for an analogy, derivation or guided solution\n\n" +
        (d.list("chat")[0]?.body ?? "Your conversation will appear here.")
      );
    case 3:
      return (
        "**Check your understanding**\n/quiz 1 MCQ 60s    /quiz 2 FRQ    /quiz 3 numeric\n/answer A    /hint    /pending\n\n" +
        (d.list("quiz").find((r) => !meta(r).done)?.body ??
          "No open question.") +
        "\n\n" +
        knowledge(d)
      );
    case 4:
      return (
        "**Recall before revealing**    " +
        reviews.length +
        " due\n/card front | back    /flip    /rate 1–4\n\n" +
        (reviews[0]?.title ?? "All caught up.") +
        "\n\n**Deck**\n" +
        items("card")
      );
    case 5:
      return "**Equation studio**\n/lab x^2 + 2x + 1\n\nOpen a local equation viewer with an interactive graph.";
    case 6:
      return (
        "**Materials**    /import path    /study ID question\n/research query    /exam #ID goals\n" +
        items("document") +
        "\n\n**Notebook**    /note text    /edit ID text    /save ID\n" +
        items("note") +
        "\n\n/search phrase    /open ID"
      );
    case 7:
      return (
        "**Evidence by concept**    Most recent five per skill\n\n" +
        knowledge(d)
      );
    case 8:
      return (
        stats(d) +
        "\n\n**Latest evidence**\n" +
        d
          .list("attempt")
          .slice(0, 15)
          .map(
            (r) =>
              new Date(r.at).toLocaleDateString() +
              "   " +
              meta(r).skill +
              "   " +
              Math.round(meta(r).score * 100) +
              "%   " +
              r.title,
          )
          .join("\n")
      );
    default:
      return "**Connections**\n/login   Sign in with ChatGPT    /cloud   Verify and use plan\n/usage   Manage usage    /status    /logout\n/ollama   Connect locally     /models    /model auto\n\n**Appearance**\n/theme dark | light | oled     /rewards off | on\n\n**Data**\n/backup path    /restore REPLACE path    /delete ID DELETE";
  }
}
export function App({ engine: e }: { engine: Engine }) {
  const { columns, rows } = useWindowSize(),
    { exit } = useApp();
  const [action, setAction] = useState("");
  const [index, page] = useState(0),
    [input, type] = useState(""),
    [output, show] = useState(""),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(false),
    [offset, scroll] = useState(0),
    [palette, toggle] = useState(false),
    [selection, select] = useState(0),
    [size, resize] = useState(21);
  const controller = useRef<AbortController | null>(null);
  const theme = e.db.pref("theme"),
    light = theme === "light",
    bg = light ? "#f5f5f4" : theme === "oled" ? "#000000" : "#17181a",
    fg = light ? "#1a1b1c" : "#f3f3f2",
    muted = light ? "#525258" : "#adaeb2",
    edge = light ? "#ccccce" : "#48494e";
  const width = columns >= 78 ? size : 0,
    w = Math.max(12, columns - width - 6),
    height = Math.max(2, rows - 10);
  const matches = commands.filter((c) =>
    c.includes(input.replace(/^\//, "").toLowerCase()),
  );
  const content = palette
    ? "**Commands**    Type to filter · Enter to insert\n\n" +
      matches
        .map((c, i) => (i === selection ? "›  " : "   ") + "/" + c)
        .join("\n")
    : output || dashboard(e, index);
  const lines = wrap(
    clean(content)
      .replace(/^#+ /gm, "")
      .replaceAll("**", "")
      .replaceAll("\\(", "")
      .replaceAll("\\)", ""),
    w,
    { hard: true, trim: false },
  ).split("\n");
  const max = Math.max(0, lines.length - height),
    start = busy
      ? max
      : palette
        ? Math.max(0, selection - height + 3)
        : Math.min(offset, max);
  function navigate(n: number) {
    setAction("");
    page((n + pages.length) % pages.length);
    show("");
    scroll(0);
    fail(false);
    type("");
    toggle(false);
  }
  async function run(value: string) {
    if (!value) return;
    if (value === "/quit") {
      exit();
      return;
    }
    setBusy(true);
    show("Working…");
    fail(false);
    scroll(0);
    type("");
    const ac = new AbortController();
    controller.current = ac;
    let partial = "";
    try {
      const result = await e.run(value, ac.signal, (d) => {
        partial += d;
        show(partial);
      });
      if (value === "/listen" && result !== "No speech recognized")
        type("/ask " + result);
      const verb = value.split(" ")[0];
      setAction(
        ["/deep", "/exam", "/project", "/resume"].includes(verb)
          ? "/lesson   /quiz 1 MCQ   /skip 1   /courses"
          : verb === "/lesson"
            ? "/ask Simplify   /quiz   /save   /speak"
            : verb === "/quiz"
              ? "/answer …    /hint    /pending"
              : verb === "/review"
                ? "/flip"
                : verb === "/flip"
                  ? "/rate 1–4"
                  : !verb.startsWith("/") ||
                      ["/ask", "/quick", "/study"].includes(verb)
                    ? "/ask Follow up    /save    /speak    /history"
                    : "",
      );
      show(result || "Done");
    } catch (err) {
      fail(true);
      show(ac.signal.aborted ? "Cancelled." : failure(err));
      setAction("Ctrl U Clear    Enter Retry");
      type(value);
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!process.stdout.isTTY) return;
    const send = (mode: string) =>
      process.stdout.write("\x1b[?1000" + mode + "\x1b[?1006" + mode);
    send("h");
    return () => {
      send("l");
    };
  }, []);
  useInput((s, k) => {
    if (k.ctrl && s === "c") {
      controller.current?.abort();
      exit();
      return;
    }
    if (busy) {
      if (k.escape) controller.current?.abort();
      return;
    }
    const click = s.match(/\[<(\d+);(\d+);(\d+)(M|m)/);
    if (click) {
      const [, button, x, y, action] = click;
      if (action === "M" && button === "0" && +x <= width && +y >= 4 && +y < 14)
        navigate(+y - 4);
      if (+button >= 64)
        scroll(Math.max(0, Math.min(max, start + (button === "64" ? -3 : 3))));
      return;
    }
    if (k.escape) {
      navigate(index);
      return;
    }
    if (k.ctrl && s === "k") {
      toggle(!palette);
      select(0);
      type("");
      return;
    }
    if (k.ctrl && s === "u") {
      type("");
      return;
    }
    if (k.ctrl && (s === "l" || s === "h")) {
      resize(Math.min(32, Math.max(18, size + (s === "l" ? 2 : -2))));
      return;
    }
    if (k.tab) {
      navigate(index + (k.shift ? -1 : 1));
      return;
    }
    if (k.pageUp || k.pageDown) {
      scroll(Math.max(0, Math.min(max, start + (k.pageUp ? -height : height))));
      return;
    }
    if (k.upArrow || k.downArrow) {
      const n = k.upArrow ? -1 : 1;
      if (palette)
        select(Math.max(0, Math.min(matches.length - 1, selection + n)));
      else navigate(index + n);
      return;
    }
    if (k.return) {
      if (palette) {
        type(matches[selection] ? "/" + matches[selection] + " " : "");
        toggle(false);
        return;
      }
      const value = input.trim();
      if (!value && index === 4) {
        void run(output.includes("/flip") ? "/flip" : "/review");
        return;
      }
      void run(
        value && !value.startsWith("/")
          ? [
              "",
              "/deep ",
              "/ask ",
              "/answer ",
              output.includes("/rate 1") ? "/rate " : "/card ",
              "/lab ",
              "/search ",
              "/search ",
              "",
              "",
            ][index] + value
          : value,
      );
      return;
    }
    select(0);
    if (k.backspace || k.delete) type(Array.from(input).slice(0, -1).join(""));
    else if (!k.ctrl && !k.meta) type(input + clean(s).replaceAll("\n", " "));
  });
  if (columns < 42 || rows < 15) return <Text>Resize to at least 42 × 15</Text>;
  return (
    <Box width={columns} height={rows} backgroundColor={bg}>
      {width > 0 && (
        <Box
          width={width}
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
              {(" " + p).padEnd(width - 3)}
            </Text>
          ))}
        </Box>
      )}
      <Box flexGrow={1} flexDirection="column" paddingX={2}>
        <Text> </Text>
        <Box justifyContent="space-between">
          <Text bold color={fg}>
            {pages[index]}
          </Text>
          <Text color={muted}>
            {e.name} / {clean(e.db.pref("model", "auto")).slice(0, 18)}
          </Text>
        </Box>
        <Text color={edge}>{"─".repeat(w)}</Text>
        <Box height={height} flexDirection="column" overflow="hidden">
          {lines.slice(start, start + height).map((l, i) => (
            <Text
              key={i}
              wrap="truncate"
              color={error ? (light ? "#a22121" : "#ff9999") : fg}
              bold={i + start === 0}
            >
              {l || " "}
            </Text>
          ))}
        </Box>
        <Text color={muted}>
          {busy
            ? "Working  ·  Esc cancels"
            : max
              ? "PgUp / PgDn    " +
                (start + 1) +
                "–" +
                (start + height) +
                " of " +
                lines.length
              : action || " "}
        </Text>
        <Box borderStyle="round" borderColor={muted} paddingX={1}>
          <Text wrap="truncate" color={fg}>
            › {input.slice(-Math.max(8, w - 8))}
            <Text color={fg} inverse>
              {" "}
            </Text>
            <Text color={muted}>
              {!input && !busy
                ? palette
                  ? "Filter commands"
                  : index === 0
                    ? "What would you like to learn?"
                    : "Type here or use /commands"
                : ""}
            </Text>
          </Text>
        </Box>
        <Text color={muted} wrap="truncate">
          {" "}
          Tab Navigate · Ctrl K Commands · Esc Back · Ctrl C Exit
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
