import { suggested, command } from "./activities.js";
import { sheet, promptFor } from "./assessment.js";
import { Box, Text, useInput, useApp, useWindowSize } from "ink";
import { useMemo, useEffect, useRef, useState } from "react";
import { Engine, modes, type Mode, type Focus } from "./engine.js";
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
import wrap from "wrap-ansi";
import { meta } from "./learn.js";

type Props = {
  study?: Focus;
  companion?: VoiceRuntime;
  onAnswer?: (text: string) => void;
  engine: Engine;
  back: () => void;
  palette: () => void;
  bg: string;
  fg: string;
  muted: string;
};
type Endpoint = {
  device: number | null;
  label: string;
  rate?: number;
  channels?: number;
};
const system: Endpoint = { device: null, label: "" };
function saved(raw: string): Endpoint {
  try {
    const d = JSON.parse(raw);
    if (
      Number.isInteger(d.device) &&
      d.device >= 0 &&
      typeof d.label === "string" &&
      d.label.length <= 240
    )
      return { device: d.device, label: d.label };
  } catch {}
  return system;
}
const displayDevice = (d: Endpoint) =>
  d.device === null
    ? "System default"
    : "#" + d.device + " " + safe(d.label).replace(/\s+/g, " ");
type Job = ReturnType<VoiceRuntime["begin"]>;
type Action = { label: string; go: () => void };
export function LiveTutor({
  study,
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
  const [runtime] = useState(
    () =>
      companion ??
      new VoiceRuntime(false, Number(e.db.pref("speechIdle", "5"))),
  );
  const db = e.db,
    native = !!companion || available();
  const [engine, select] = useState(native ? "Qwen" : "Text");
  const [mode, setMode] = useState<Mode>("Conversation");
  const [cpuVoice, setCPU] = useState(cpuVoices[0]),
    [tempo, setTempo] = useState(1);
  const [voice, setVoice] = useState(speakers[0]);
  const [volume, setVolume] = useState(
    () =>
      [20, 40, 60, 80, 100].find(
        (v) => String(v) === db.pref("speechVolume"),
      ) ?? 80,
  );
  const [previous] = useState(() =>
    onAnswer || study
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
  const [mic, setMic] = useState(() => saved(db.pref("speechMic"))),
    [output, setOutput] = useState(() => saved(db.pref("speechOutput")));
  const [choices, list] = useState<Endpoint[]>([]),
    [choice, point] = useState(0);
  const [query, filter] = useState(""),
    [detail, report] = useState("");
  const [manual, selectControl] = useState(false);
  const [follow, track] = useState(true);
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
    study?.title ||
    [course?.title, unit].filter(Boolean).join("  /  ") ||
    "Open study";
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
    selectControl(false);
    scroll(0);
    report("");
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
        const turn = runtime.begin(
          "listen",
          { device: mic.device, label: mic.label },
          (ev) => {
            if (ac.signal.aborted) return;
            if (ev.event === "level") meter(ev.level ?? 0);
            if (ev.event === "partial") preview(ev.text ?? "");
            if (ev.event === "listening") status("Listening");
            if (ev.event === "transcribing") status("Transcribing");
            if (ev.event === "final") result = ev.text ?? "";
          },
        );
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
    track(true);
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
      report(failure(err));
      track(false);
      scroll(0);
      job.current?.stop();
    }
    function event(ev: VoiceEvent) {
      if (!isCurrent() || failed) return;
      if (ev.event === "loading") status("Loading model");
      if (ev.event === "ready") status("Voice ready");
      if (ev.event === "configured") note(ev.text ?? "");
      if (ev.event === "fragment") status("Synthesizing");
      if (ev.event === "playing") {
        sound(true);
        status("Playing");
        note(ev.text ?? "");
      }
      if (ev.event === "played") {
        sound(false);
        status("Playback complete");
        note(ev.text ?? "");
      }
      if (ev.event === "audio") {
        audio = true;
        measure(Date.now() - t);
        status("Buffering");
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
              device: output.device,
              label: output.label,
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
        study,
      );
      if (!isCurrent()) return;
      setText(answer);
      speak(answer.startsWith(raw) ? answer.slice(raw.length) : "", true);
      job.current?.end();
      if (!audio && !failed && engine === "System") status("Synthesizing");
      await queue;
      if (isCurrent()) {
        status(failed ? "Speech unavailable" : "Ready");
        scroll(0);
        if (!failed && !audio)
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
  async function picker(kind: "mic" | "output") {
    const ac = start(),
      items: Endpoint[] = [system];
    status("Finding devices");
    try {
      const turn = runtime.begin(
        "devices",
        { direction: kind === "mic" ? "input" : "output" },
        (ev) => {
          if (ev.event === "device" && ev.label && ev.device != null)
            items.push({
              device: ev.device,
              label: ev.label,
              rate: ev.rate,
              channels: ev.channels,
            });
        },
      );
      await turn.done;
      if (ac.signal.aborted) return;
      const d = kind === "mic" ? mic : output;
      list(items);
      filter("");
      point(
        Math.max(
          0,
          items.findIndex((x) => x.label === d.label && x.device === d.device),
        ),
      );
      configure(kind);
      status("Choose " + kind);
    } catch (err) {
      if (!ac.signal.aborted) {
        status("Discovery failed");
        report(failure(err));
      }
    } finally {
      if (pending.current === ac) reset();
    }
  }
  async function testSpeaker() {
    const ac = start();
    scroll(0);
    status("Testing speaker");
    try {
      const turn = runtime.begin(
        "test",
        { device: output.device, label: output.label, volume },
        (ev) => {
          if (ac.signal.aborted) return;
          if (ev.event === "audio") status("Buffering test");
          if (ev.event === "playing") {
            status("Playing test");
            sound(true);
          }
          if (ev.event === "level") meter(ev.level ?? 0);
          if (ev.text) note(ev.text);
          if (ev.event === "played") report(ev.text ?? "");
        },
      );
      job.current = turn;
      await turn.done;
      if (!ac.signal.aborted) {
        status("Test sent");
        note("Two notes sent · Check that you heard both.");
      }
    } catch (err) {
      if (!ac.signal.aborted) {
        status("Speaker error");
        report(failure(err));
        note("Choose Output or run npm run doctor:voice -- --devices");
      }
    } finally {
      if (pending.current === ac) {
        reset();
        focus(
          Math.max(
            0,
            controls.findIndex((c) => c.label === "Test Speaker"),
          ),
        );
        selectControl(true);
      }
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
    busy &&
    (state.startsWith("Warming") ||
      /^(Testing speaker|Buffering test|Playing test|Finding devices)$/.test(
        state,
      ))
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
                        action("Vol " + volume + "%", () => {
                          const v = cycle([20, 40, 60, 80, 100], volume);
                          db.set("speechVolume", String(v));
                          setVolume(v);
                        }),
                        action(
                          "Output " + (output.device ?? "default"),
                          () => void picker("output"),
                        ),
                        action("Test Speaker", () => void testSpeaker()),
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
                        action(
                          "Mic " + (mic.device ?? "default"),
                          () => void picker("mic"),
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
  const matches = choices.filter((d) =>
    displayDevice(d).toLowerCase().includes(query.toLowerCase()),
  );
  const base = Math.max(0, choice - h + 1);
  const index = Math.min(active, controls.length - 1);
  const visible = detail
    ? [...wrap(safe(detail), w, { hard: true }).split("\n"), "", ...lines]
    : lines;
  const max = Math.max(0, visible.length - h),
    top = busy && follow && !recording ? max : Math.min(offset, max);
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
  function choose(i: number) {
    const d = matches[i];
    if (!d) return;
    db.set(device === "mic" ? "speechMic" : "speechOutput", JSON.stringify(d));
    if (device === "mic") setMic(d);
    else setOutput(d);
    configure(null);
    status("Ready");
    note(displayDevice(d));
    focus(
      Math.max(
        0,
        controls.findIndex((c) =>
          device === "mic"
            ? c.label.startsWith("Mic ")
            : c.label === "Test Speaker",
        ),
      ),
    );
    selectControl(true);
  }
  useInput((s, k) => {
    if (tiny && !k.escape && !(k.ctrl && s === "c")) return;
    const mouse = s.match(/\[<(\d+);(\d+);(\d+)(M|m)/);
    if (mouse) {
      if (device) {
        if (
          mouse[1] === "0" &&
          mouse[4] === "M" &&
          +mouse[3] >= 6 &&
          +mouse[3] < 6 + h
        )
          choose(base + Number(mouse[3]) - 6);
        return;
      }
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
    if (device) {
      if (k.escape) {
        configure(null);
        status("Ready");
        return;
      }
      if (k.return) {
        choose(choice);
        return;
      }
      if (k.home || k.end) {
        point(k.home ? 0 : Math.max(0, matches.length - 1));
        return;
      }
      if (k.upArrow || k.downArrow || k.tab || k.pageDown || k.pageUp) {
        const step =
          (k.pageUp || k.pageDown ? h : 1) *
          (k.upArrow || k.shift || k.pageUp ? -1 : 1);
        const n = matches.length;
        if (n)
          point(
            k.pageUp || k.pageDown
              ? Math.max(0, Math.min(n - 1, choice + step))
              : (choice + step + n) % n,
          );
        return;
      }
      if (k.backspace || k.delete) filter(query.slice(0, -1));
      else if (k.ctrl && s === "u") filter("");
      else if (!k.ctrl && !k.meta && !k.leftArrow && !k.rightArrow)
        filter((query + safe(s)).slice(0, 80));
      point(0);
      return;
    }
    if (k.escape && state.startsWith("Warming")) {
      cancel();
      return;
    }
    if (k.escape) {
      if (busy) cancel();
      else if (input && manual) selectControl(false);
      else if (input) {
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
      track(k.pageDown && top + h >= max);
      scroll(Math.min(max, Math.max(0, top + (k.pageDown ? h : -h))));
      return;
    }
    if (
      k.tab ||
      k.upArrow ||
      k.downArrow ||
      (!input && (k.leftArrow || k.rightArrow))
    ) {
      selectControl(true);
      focus(
        (index +
          (k.shift || k.upArrow || k.leftArrow ? -1 : 1) +
          controls.length) %
          controls.length,
      );
      return;
    }
    if (k.return) {
      if (input.trim() && !recording && !manual) {
        if (onAnswer) onAnswer(input.trim());
        else void submit(input.trim());
        return;
      }
      controls[index]?.go();
      return;
    }
    if (recording) return;
    selectControl(false);
    if (k.home) move(chars.length);
    else if (k.end) move(0);
    else if (k.leftArrow) move(Math.min(chars.length, position + 1));
    else if (k.rightArrow) move(Math.max(0, position - 1));
    else if (k.ctrl && s === "u") {
      type("");
      move(0);
    } else if (k.backspace || k.delete) {
      if (k.delete && position > 0) {
        chars.splice(caret, 1);
        move(position - 1);
        type(chars.join(""));
      } else if (k.backspace && caret > 0) {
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
        {device ? (
          matches.length ? (
            matches.slice(base, base + h).map((d, i) => (
              <Text
                key={d.device ?? "default"}
                color={fg}
                inverse={base + i === choice}
                wrap="truncate"
              >
                {displayDevice(d)}
                {d.rate ? " · " + d.rate + " Hz / " + d.channels + "ch" : ""}
              </Text>
            ))
          ) : (
            <Text color={fg}>No matching devices</Text>
          )
        ) : (
          <>
            {visible.slice(top, top + h).map((s, i) => (
              <Text key={i} wrap="truncate" color={fg}>
                {s || " "}
              </Text>
            ))}
          </>
        )}
      </Box>
      <Text color={muted} wrap="truncate">
        {device
          ? "Filter by name or ID · ↑ ↓ Choose · Enter Save · Esc Cancel"
          : controls[index].label.startsWith("Output ") ||
              controls[index].label === "Test Speaker"
            ? displayDevice(output)
            : controls[index].label.startsWith("Mic ")
              ? displayDevice(mic)
              : safe(message) || "Esc stops · type a new question to interrupt"}
      </Text>
      <Box borderStyle="round" borderColor={muted} paddingX={1}>
        <Text wrap="truncate" color={fg}>
          {device ? (
            "Find " + device + " › " + query
          ) : (
            <>
              › {chars.slice(begin, caret).join("")}
              <Text inverse>{chars[caret] ?? " "}</Text>
              {chars.slice(caret + 1).join("")}
            </>
          )}
        </Text>
      </Box>
      <Text color={fg} wrap="truncate">
        {device
          ? matches.length + " devices"
          : items.map((c, i) => (
              <Text
                key={c.label}
                inverse={from + i === index && (!input || manual)}
              >
                {" "}
                {c.label}{" "}
              </Text>
            ))}
      </Text>
      <Text color={muted}>{"─".repeat(w)}</Text>
      <Text color={muted} wrap="truncate">
        ← → / Tab Controls · Enter Select / Send · Esc Stop / Back · PgUp/Dn
        Read
      </Text>
    </Box>
  );
}
