import { suggested, command } from "./activities.js";
import { sheet, promptFor } from "./assessment.js";
import { Box, Text, useInput, useApp, useWindowSize } from "ink";
import { useMemo, useEffect, useRef, useState } from "react";
import { Engine, modes, type Mode } from "./engine.js";
import {
  VoiceRuntime,
  available,
  cpuVoices,
  speakers,
  type VoiceEvent,
} from "./runtime.js";
import { formatContent, stablePrefix, safe } from "./format.js";
import { Narration } from "./speech.js";
import { failure } from "./provider.js";
import { speech } from "./materials.js";
import { capture } from "./voice.js";
import { stopLabs } from "./studio.js";
import width from "string-width";
import { meta } from "./learn.js";

type Props = {
  companion?: VoiceRuntime;
  onAnswer?: (text: string) => void;
  engine: Engine;
  back: () => void;
  palette: () => void;
  bg: string;
  fg: string;
  muted: string;
};
type Job = ReturnType<VoiceRuntime["begin"]>;
type Action = { label: string; go: () => void };
export function LiveTutor({
  companion,
  engine: e,
  onAnswer,
  back,
  palette,
  bg,
  fg,
  muted,
}: Props) {
  const { columns, rows } = useWindowSize(),
    { exit } = useApp();
  const [runtime] = useState(() => companion ?? new VoiceRuntime());
  const db = e.db,
    native = !!companion || available();
  const [engine, select] = useState(native ? "Qwen" : "Text");
  const [mode, setMode] = useState<Mode>("Conversation");
  const [cpuVoice, setCPU] = useState(cpuVoices[0]),
    [tempo, setTempo] = useState(1);
  const [voice, setVoice] = useState(speakers[0]);
  const [volume, setVolume] = useState(80);
  const [previous] = useState(() =>
    onAnswer
      ? undefined
      : db
          .list("chat")
          .find((r) => meta(r).thread === db.pref("thread", "first")),
  );
  const [state, status] = useState("Ready");
  const [text, setText] = useState(() =>
      onAnswer ? promptFor(sheet(db).m) : (previous?.body ?? ""),
    ),
    [input, type] = useState(""),
    [question, ask] = useState(previous?.title ?? "");
  const [message, note] = useState(
    onAnswer
      ? "Enter saves your answer for grading when submitted."
      : "Type a question or choose Record. Enter confirms the edited transcript.",
  );
  const [level, meter] = useState(0),
    [pause, paused] = useState(false),
    [active, focus] = useState(0),
    [offset, scroll] = useState(0);
  const [rate, speed] = useState(0),
    [device, configure] = useState<"mic" | "output" | null>(null);
  const [mic, setMic] = useState<number | null>(null),
    [output, setOutput] = useState<number | null>(null);
  const pending = useRef<AbortController | null>(null),
    job = useRef<Job | null>(null),
    finish = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [transcript, preview] = useState("");
  const [limited, limit] = useState(false);
  const [latency, measure] = useState(0);
  const [position, move] = useState(0);
  const [speaking, sound] = useState(false);
  const [mutedSpeech, disable] = useState(false);
  const [recording, record] = useState(false);
  const [course] = useState(() =>
    db.list("course").find((r) => r.id === Number(db.pref("active"))),
  );
  const unit = course
    ? meta(course).units?.[Number(db.pref("unit")) - 1]?.concept
    : "";
  const topic =
    [course?.title, unit].filter(Boolean).join("  /  ") || "Open study";
  useEffect(
    () => () => {
      pending.current?.abort();
      runtime.close();
    },
    [runtime],
  );
  function reset() {
    pending.current = null;
    job.current = null;
    finish.current = null;
    setBusy(false);
    record(false);
    paused(false);
    meter(0);
    sound(false);
    focus(0);
    preview("");
  }
  function cancel() {
    pending.current?.abort();
    runtime.cancel();
    reset();
    status("Interrupted");
    note("Stopped · type a follow-up or record another question.");
  }
  function start() {
    if (pending.current) cancel();
    const ac = new AbortController();
    pending.current = ac;
    setBusy(true);
    focus(0);
    note("");
    measure(0);
    disable(false);
    return ac;
  }
  async function listen() {
    const ac = start();
    status("Opening microphone");
    record(true);
    type("");
    move(0);
    try {
      let result = "";
      if (native) {
        const turn = runtime.begin("listen", { device: mic }, (ev) => {
          if (ac.signal.aborted) return;
          if (ev.event === "level") meter(ev.level ?? 0);
          if (ev.event === "partial") preview(ev.text ?? "");
          if (ev.event === "listening") status("Listening");
          if (ev.event === "transcribing") status("Transcribing");
          if (ev.event === "final") result = ev.text ?? "";
        });
        job.current = turn;
        finish.current = turn.end;
        await turn.done;
      } else {
        status("Listening");
        result = await capture(ac.signal, (f) => {
          finish.current = f;
        });
      }
      if (ac.signal.aborted) return;
      if (!result.trim()) throw Error("No speech detected");
      type(safe(result).replace(/\s+/g, " "));
      status("Review transcript");
      note(
        onAnswer
          ? "Edit before Enter saves this response to your assessment."
          : "Edit before sending · Enter submits to " +
              e.name +
              " · Esc discards",
      );
    } catch (err) {
      if (!ac.signal.aborted) {
        status("Input error");
        note(failure(err));
      }
    } finally {
      if (pending.current === ac) reset();
    }
  }
  async function submit(value: string) {
    const ac = start(),
      t = Date.now();
    type("");
    move(0);
    scroll(0);
    setText("");
    ask(value);
    status("Thinking");
    limit(false);
    let raw = "",
      audio = false,
      failed = false,
      queue = Promise.resolve(),
      queued = 0;
    const isCurrent = () => pending.current === ac && !ac.signal.aborted;
    function audioFailed(err: unknown) {
      if (!isCurrent() || failed) return;
      failed = true;
      disable(true);
      sound(false);
      paused(false);
      meter(0);
      status("Text only");
      note(failure(err));
      job.current?.stop();
    }
    function event(ev: VoiceEvent) {
      if (!isCurrent() || failed) return;
      if (ev.event === "ready") note("Voice ready · Esc stops");
      if (ev.event === "audio") {
        audio = true;
        measure(Date.now() - t);
        sound(true);
        status("Speaking");
      }
      if (ev.event === "level") meter(ev.level ?? 0);
    }
    try {
      if (engine === "Qwen" || engine === "Kokoro")
        try {
          const turn = runtime.begin(
            "talk",
            {
              backend: engine,
              voice: engine === "Kokoro" ? cpuVoice : voice,
              speed: tempo,
              volume,
              device: output,
            },
            event,
          );
          job.current = turn;
          queue = turn.done.catch(audioFailed);
        } catch (err) {
          audioFailed(err);
        }
      const narration = new Narration((s) => {
        if (failed || !isCurrent()) return;
        if (engine === "Qwen" || engine === "Kokoro") job.current?.write(s);
        if (engine === "System") {
          if (++queued > 24) throw Error("System speech queue full");
          queue = queue
            .then(async () => {
              if (failed || !isCurrent()) return;
              status("Speaking");
              sound(true);
              audio = true;
              await speech(s, ac.signal, rate, db.pref("voice"));
              queued--;
            })
            .catch(audioFailed);
        }
      });
      const speak = (s: string, last = false) => {
        if (engine !== "Text" && !failed)
          try {
            narration.feed(s, last);
          } catch (err) {
            audioFailed(err);
          }
      };
      const answer = await e.run(
        "/ask " + value,
        ac.signal,
        (x) => {
          if (!isCurrent()) return;
          raw += x;
          setText(stablePrefix(raw));
          speak(x);
        },
        mode,
      );
      if (!isCurrent()) return;
      setText(answer);
      speak(answer.startsWith(raw) ? answer.slice(raw.length) : "", true);
      job.current?.end();
      if (!audio && !failed && engine !== "Text") status("Synthesizing");
      await queue;
      if (isCurrent()) {
        status(failed ? "Speech unavailable" : "Ready");
        scroll(0);
        if (!failed)
          note(
            "Follow up by typing or recording. Informal feedback earns no XP.",
          );
      }
    } catch (err) {
      if (isCurrent()) {
        const msg = failure(err);
        setText(raw);
        status("Interrupted");
        limit(msg.includes("Usage limit"));
        note(msg);
        ac.abort();
        runtime.cancel();
      }
    } finally {
      if (pending.current === ac) reset();
    }
  }
  const action = (label: string, go: () => void) => ({ label, go });
  const cycle = <T,>(values: T[], v: T) =>
    values[(values.indexOf(v) + 1) % values.length];
  const canListen = native || process.platform === "win32";
  async function warm() {
    const ac = start();
    status("Warming " + engine);
    try {
      const turn = runtime.begin(
        "warm",
        {
          backend: engine === "Qwen" ? "Qwen" : "Kokoro",
          voice: engine === "Qwen" ? voice : cpuVoice,
        },
        () => {},
      );
      job.current = turn;
      await turn.done;
      if (!ac.signal.aborted) {
        status("Ready");
        note("Voice loaded · no microphone or speaker opened");
      }
    } catch (err) {
      if (!ac.signal.aborted) {
        status("Unavailable");
        note(failure(err));
      }
    } finally {
      if (pending.current === ac) reset();
    }
  }
  const w = Math.max(24, columns - 6),
    h = Math.max(2, rows - 13);
  const { lines, formulas } = useMemo(
    () =>
      formatContent(
        text ||
          (!question
            ? "Choose a mode with Tab and Enter. Your current course and recent conversation provide context."
            : ""),
        w,
      ),
    [text, question, w],
  );
  const offer = useMemo(() => suggested(text), [text]);
  const controls: Action[] =
    busy && state.startsWith("Warming")
      ? [action("Stop", cancel)]
      : busy
        ? [
            ...(recording
              ? [action("Finish recording", () => finish.current?.())]
              : [
                  ...((engine === "Qwen" || engine === "Kokoro") && !mutedSpeech
                    ? [
                        action(pause ? "Resume" : "Pause", () => {
                          if (job.current) {
                            if (pause) job.current.resume();
                            else job.current.pause();
                            paused(!pause);
                          }
                        }),
                      ]
                    : []),
                  ...(canListen
                    ? [action("Interrupt & record", () => void listen())]
                    : []),
                ]),
            action("Stop", cancel),
          ]
        : [
            ...(canListen ? [action("Record", () => void listen())] : []),
            ...(!onAnswer
              ? [
                  action(mode, () =>
                    setMode(cycle(Object.keys(modes) as Mode[], mode)),
                  ),
                  action(engine, () => {
                    runtime.close();
                    select(
                      cycle(
                        native
                          ? ["Qwen", "Kokoro", "System", "Text"]
                          : ["System", "Text"],
                        engine,
                      ),
                    );
                  }),
                  ...(engine === "Qwen" || engine === "Kokoro"
                    ? [
                        ...(engine === "Kokoro"
                          ? [
                              action(cpuVoice, () =>
                                setCPU(cycle(cpuVoices, cpuVoice)),
                              ),
                              action(tempo + "×", () =>
                                setTempo(cycle([1, 1.1, 1.2, 0.8, 0.9], tempo)),
                              ),
                            ]
                          : [
                              action(voice, () =>
                                setVoice(cycle(speakers, voice)),
                              ),
                            ]),
                        action("Warm voice", () => void warm()),
                        action("Vol " + volume + "%", () =>
                          setVolume(cycle([20, 40, 60, 80, 100], volume)),
                        ),
                        action("Output " + (output ?? "default"), () =>
                          configure("output"),
                        ),
                      ]
                    : []),
                  ...(engine === "System" && process.platform === "win32"
                    ? [
                        action("Rate " + rate, () =>
                          speed(cycle([0, 1, 2, 3, -2, -1], rate)),
                        ),
                      ]
                    : []),
                  ...(native
                    ? [
                        action("Mic " + (mic ?? "default"), () =>
                          configure("mic"),
                        ),
                      ]
                    : []),
                ]
              : []),
            ...(limited
              ? [
                  action(
                    "Usage",
                    () =>
                      void e.run("/usage").catch((err) => note(failure(err))),
                  ),
                  action(
                    "Switch to Ollama",
                    () =>
                      void e
                        .run("/ollama")
                        .then(() => {
                          limit(false);
                          note("Ollama selected");
                        })
                        .catch((err) => note(failure(err))),
                  ),
                ]
              : []),
            ...(offer &&
            ["simulation", "math", "python"].includes(offer.parameters.type)
              ? [
                  action(
                    "Open " + offer.parameters.type,
                    () =>
                      void e
                        .run(command(offer))
                        .then(note)
                        .catch((err) => note(failure(err))),
                  ),
                ]
              : []),
            ...formulas.map((tex, i) =>
              action(
                "KaTeX " + (i + 1),
                () =>
                  void import("./lab.js")
                    .then((m) => m.lab(tex))
                    .catch((err) => note(failure(err))),
              ),
            ),
            action("Return", back),
          ];
  const index = Math.min(active, controls.length - 1);
  const max = Math.max(0, lines.length - h),
    top = busy && !recording ? max : Math.min(offset, max);
  const chars = Array.from(
      new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(input),
      (s) => s.segment,
    ),
    caret = Math.max(0, chars.length - position);
  let begin = caret,
    room = w - 6;
  while (begin > 0 && (room -= width(chars[begin - 1])) >= 0) begin--;
  const from =
    index > 0 &&
    width(controls[index - 1].label) + width(controls[index].label) + 5 < w
      ? index - 1
      : index;
  const items = controls.slice(from);
  const barRow = h + 10;
  const tiny = rows < 15 || columns < 38;
  useInput((s, k) => {
    if (tiny && !k.escape && !(k.ctrl && s === "c")) return;
    const mouse = s.match(/\[<(\d+);(\d+);(\d+)(M|m)/);
    if (mouse) {
      if (mouse[1] === "0" && mouse[4] === "M" && Number(mouse[3]) === barRow) {
        let x = 3;
        for (const c of items) {
          const end = x + width(c.label) + 2;
          if (Number(mouse[2]) >= x && Number(mouse[2]) < end && !device) {
            c.go();
            return;
          }
          x = end;
        }
      }
      return;
    }
    if (k.ctrl && s === "c") {
      cancel();
      runtime.close();
      stopLabs();
      exit();
      return;
    }
    if (k.escape && state.startsWith("Warming")) {
      cancel();
      return;
    }
    if (k.escape) {
      if (busy) cancel();
      else if (input || device) {
        type("");
        move(0);
        configure(null);
        if (state === "Review transcript") {
          status("Ready");
          note("Transcript discarded.");
        }
      } else back();
      return;
    }
    if (k.ctrl && s === "k" && !busy) {
      palette();
      return;
    }
    if (k.pageDown || k.pageUp) {
      scroll(Math.min(max, Math.max(0, top + (k.pageDown ? h : -h))));
      return;
    }
    if (k.tab || k.upArrow || k.downArrow) {
      focus(
        (index + (k.shift || k.upArrow ? -1 : 1) + controls.length) %
          controls.length,
      );
      return;
    }
    if (k.return) {
      if (device) {
        const id = input.trim() === "" ? null : Number(input);
        if (id !== null && (!Number.isInteger(id) || id < 0 || id > 9999)) {
          note("Use an integer device ID");
          return;
        }
        (device === "mic" ? setMic : setOutput)(id);
        configure(null);
        type("");
        move(0);
        return;
      }
      if (input.trim() && !recording) {
        if (onAnswer) onAnswer(input.trim());
        else void submit(input.trim());
        return;
      }
      controls[index]?.go();
      return;
    }
    if (recording) return;
    if (k.leftArrow) move(Math.min(chars.length, position + 1));
    else if (k.rightArrow) move(Math.max(0, position - 1));
    else if (k.ctrl && s === "u") {
      type("");
      move(0);
    } else if (k.backspace || k.delete) {
      if (caret > 0) {
        chars.splice(caret - 1, 1);
        type(chars.join(""));
      }
    } else if (
      !k.ctrl &&
      !k.meta &&
      s &&
      !s.includes("[<") &&
      input.length + s.length < 3500
    ) {
      chars.splice(caret, 0, safe(s).replace(/\s+/g, " "));
      type(chars.join(""));
    }
  });
  if (tiny)
    return (
      <Text>
        {recording ? "MIC · Esc stops" : "Resize to 38 × 15 · Esc back"}
      </Text>
    );
  return (
    <Box
      flexDirection="column"
      backgroundColor={bg}
      height={rows}
      width={columns}
      paddingX={2}
    >
      <Text bold color={fg} wrap="truncate">
        LIVE TUTOR / {onAnswer ? "Assessment · Enter saves answer" : mode} /{" "}
        {safe(e.name)}
      </Text>
      <Text color={muted} wrap="truncate">
        {safe(topic)}
      </Text>
      <Text color={muted}>{"─".repeat(w)}</Text>
      <Text color={fg} bold wrap="truncate">
        {recording ? "● MIC · " : ""}
        {pause ? "Paused" : state}{" "}
        {recording
          ? native
            ? "Whisper base.en"
            : "Windows Speech"
          : onAnswer
            ? "Answer entry"
            : mutedSpeech
              ? "Text"
              : engine === "Qwen" || engine === "Kokoro"
                ? engine === "Kokoro"
                  ? "Kokoro · " + cpuVoice
                  : "Qwen3 · " + voice
                : engine}{" "}
        {(speaking || recording) && native
          ? "▮".repeat(Math.round(level / 6))
          : ""}{" "}
        {latency ? latency + " ms to PCM" : ""}
      </Text>
      <Text color={muted} wrap="truncate">
        {safe(
          recording
            ? transcript || "Enter finishes · Esc cancels"
            : question || "Ask by voice or text",
        )}
      </Text>
      <Box flexDirection="column" height={h} overflow="hidden">
        {lines.slice(top, top + h).map((s, i) => (
          <Text key={i} wrap="truncate" color={fg}>
            {s || " "}
          </Text>
        ))}
      </Box>
      <Text color={muted} wrap="truncate">
        {device
          ? "Enter " +
            device +
            " device ID from doctor:voice -- --devices, blank resets"
          : safe(message) || "Esc stops · type a new question to interrupt"}
      </Text>
      <Box borderStyle="round" borderColor={muted} paddingX={1}>
        <Text wrap="truncate" color={fg}>
          › {chars.slice(begin, caret).join("")}
          <Text inverse>{chars[caret] ?? " "}</Text>
          {chars.slice(caret + 1).join("")}
        </Text>
      </Box>
      <Text color={fg} wrap="truncate">
        {items.map((c, i) => (
          <Text key={c.label} inverse={from + i === index}>
            {" "}
            {c.label}{" "}
          </Text>
        ))}
      </Text>
      <Text color={muted}>{"─".repeat(w)}</Text>
      <Text color={muted} wrap="truncate">
        Tab Controls · Enter Select / Send · Esc Stop / Back · PgUp/Dn Read
      </Text>
    </Box>
  );
}
