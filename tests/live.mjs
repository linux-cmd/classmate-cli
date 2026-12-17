import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import { createElement } from "react";
import { render } from "ink-testing-library";
import { Engine } from "../dist/engine.js";
import { Store } from "../dist/store.js";
import { LiveTutor } from "../dist/live.js";
import { Voicebox } from "../dist/voicebox.js";
import { Narration, speakable } from "../dist/speech.js";
import { settings, VoiceRuntime } from "../dist/runtime.js";
import { formatContent, unicodeMath, stablePrefix } from "../dist/format.js";
import width from "string-width";
import { stripVTControlCharacters as strip } from "node:util";
const sample =
  String.raw`# AP Physics · momentum
**Conserve** $\vec{p}=m\vec{v}$ and $(x+y)^2$, {x+y}^2$.
$$\int_0^1 x^2 \,dx=\frac{1}{3}$$
$\begin{cases}x & x>0\\0 & x\le0\end{cases}$
$\lim_{x\to 0}\frac{\sin x}{x}$ and $\frac{1}{1+\frac{x}{2}}$.

1. Momentum
   - Example with long text and a combining mark é, a wide character 漢 and 🧑‍🔬

| AP Statistics | Mean | Standard deviation | Sample size | Special condition | Recommendation |
| --- | ---: | ---: | ---: | --- | --- |
| Sampling distribution | 1 | 2 | 40 | Independent | Review |
` +
  "\n\n" +
  "\x60\x60\x60python\nif x:\n    print(x)\n\x60\x60\x60\n\n\x1b[31mEnd\x1b[0m";
for (const w of [60, 80, 100, 120, 160])
  test("Mixed physics and statistics at " + w, () => {
    const { lines } = formatContent(sample, w);
    const text = strip(lines.join("\n"));
    assert.ok(lines.every((line) => width(line) <= w));
    assert.match(text, /vec\(p\)/);
    assert.match(text, /cases \{/);
    assert.match(text, /End/);
    assert.doesNotMatch(text, /\\frac|\$\$|\x1b/);
    assert.match(text, /    print\(x\)/);
  });
test("Symbolic groups survive compact notation", () => {
  assert.notEqual(unicodeMath("{x+y}^2"), unicodeMath("x+y^2"));
  assert.equal(unicodeMath("\\frac{1}{2}x"), "(1/2)x");
  assert.notEqual(unicodeMath("x^2"), unicodeMath("x_2"));
  assert.equal(stablePrefix("Text that stays **unfinished"), "Text that stays");
});
test("Speech preserves qualifications, handles fragmented math and skips code and links", () => {
  const pieces = [];
  const n = new Narration((s) => pieces.push(s));
  n.feed("Momentum remains constant only if external impulse is zero. ");
  assert.equal(pieces.length, 1);
  n.feed("The fraction is $\\frac{1}");
  assert.equal(pieces.length, 1);
  n.feed("{2}$. \n\n");
  n.feed("\x60\x60\x60python\nprint('private')\n");
  n.feed("\x60\x60\x60\n\n[site](https://example.com) [2]", true);
  const text = pieces.join("");
  assert.match(text, /only if/);
  assert.match(text, /1 over 2/);
  assert.doesNotMatch(text, /private|example.com|frac\{|print\(/);
  assert.match(
    speakable("**F = ma** and x². $\\alpha$ 3 m/s²"),
    /Force equals mass times acceleration and x squared.*alpha.*meters per second squared/,
  );
  assert.match(speakable("∫ f(x) dx"), /integral of f of x/);
  assert.throws(() => n.feed("x".repeat(18000)));
});
test("Runtime rejects malformed settings and idle shutdown needs no dependencies", () => {
  assert.throws(() => settings.parse({ device: -2 }));
  assert.throws(() => settings.parse({ voice: "!shell" }));
  assert.throws(() => settings.parse({ volume: 140 }));
  const runtime = new VoiceRuntime(true);
  runtime.cancel();
  runtime.close();
});
test("Interrupted fusion turn persists only as incomplete, never awards XP", async () => {
  const db = new Store(),
    ac = new AbortController();
  const id = db.add("course", "Nuclear fusion", "", {
    subject: "Nuclear fusion",
    units: [],
  });
  db.set("active", String(id));
  db.set("unit", "1");
  db.add("lesson", "Fusion", "Review the binding energy curve", {
    course: id,
    i: 0,
  });
  const engine = new Engine(db, {
    ask: async (p, signal, delta) => {
      assert.match(p, /binding energy/);
      assert.match(p, /Nuclear fusion/);
      delta("Part one");
      ac.abort();
      delta("Stale");
      signal.throwIfAborted();
    },
  });
  await assert.rejects(
    engine.run("/ask Resume", ac.signal, () => {}, "Guided"),
  );
  assert.equal(db.list("chat").length, 1);
  assert.match(db.list("chat")[0].body, /Interrupted.*\nPart one$/);
  assert.equal(db.list("attempt").length, 0);
});
test("Voicebox loopback discovery distinguishes complete generation", async (t) => {
  for (const url of [
    "https://example.com",
    "http://localhost:9000",
    "http://127.0.0.1:5000/api",
  ])
    assert.throws(() => new Voicebox(url));
  const server = createServer((req, res) =>
    res.end(
      JSON.stringify(
        req.url === "/health"
          ? { status: "ok", model_loaded: true }
          : req.url === "/profiles"
            ? [{ id: "abc", name: "Lecture", language: "en" }]
            : { profile_id: "abc", id: "generated" },
      ),
    ),
  );
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => server.close());
  const v = new Voicebox("http://127.0.0.1:" + server.address().port),
    signal = AbortSignal.timeout(3000);
  assert.equal((await v.discover(signal)).delivery, "Complete utterance");
  assert.match(await v.lecture(1, "Review", signal), /history/);
});
function fixture(t, ask) {
  const engine = new Engine(new Store(), { ask });
  const turns = [];
  const companion = {
    begin: (kind, opts, notify) => {
      let resolve, reject;
      const done = new Promise((ok, no) => {
        resolve = ok;
        reject = no;
      });
      const turn = {
        kind,
        opts,
        notify,
        parts: [],
        done,
        write: (s) => turn.parts.push(s),
        stop: () => reject(Error("Cancelled")),
        end: () => {
          if (kind === "listen") notify({ event: "final", text: "Test" });
          resolve();
        },
        pause: () => {},
        resume: () => {},
      };
      turns.push(turn);
      if (kind === "listen") notify({ event: "listening" });
      return turn;
    },
    cancel: () => turns.at(-1)?.stop(),
    close: () => {},
  };
  const ui = render(
    createElement(LiveTutor, {
      engine,
      companion,
      bg: "#111111",
      fg: "#eeeeee",
      muted: "#bbbbbb",
      back() {},
      palette() {},
    }),
  );
  t.after(() => ui.unmount());
  return {
    turns,
    engine,
    frame: () => strip(ui.lastFrame()),
    key: async (s) => {
      ui.stdin.write(s);
      await wait(100);
    },
  };
}
test("Mock microphone needs explicit start, shows partial, allows edits and sends once", async (t) => {
  let calls = 0;
  const { frame, key, turns, engine } = fixture(t, async (p, signal, delta) => {
    calls++;
    assert.match(p, /Test AP Statistics/);
    const s = "Review the sample mean under independence. ";
    delta(s);
    return s;
  });
  await wait(100);
  assert.equal(turns.length, 0);
  await key("\r");
  assert.match(frame(), /MIC/);
  turns[0].notify({ event: "partial", text: "Partial" });
  await wait(90);
  assert.match(frame(), /Partial/);
  await key("\r");
  assert.equal(calls, 0);
  await key(" AP Statistics");
  await key("\r");
  assert.equal(calls, 1);
  assert.equal(turns[1].parts.length, 1);
  assert.equal(engine.db.list("chat").length, 1);
  assert.equal(engine.db.list("attempt").length, 0);
});
test("Mock cancel drops late transcription and generation events", async (t) => {
  const { key, frame, turns } = fixture(t, async (p, signal, delta) => {
    delta("How airplanes fly depends on lift. ");
    await wait(500);
    delta("stale");
    signal.throwIfAborted();
  });
  await wait(80);
  await key("\r");
  await key("\x1b");
  turns[0].notify({ event: "partial", text: "stale" });
  await key("Explain flight");
  await key("\r");
  await key("\x1b");
  await wait(550);
  assert.doesNotMatch(frame(), /stale/);
  assert.match(frame(), /Interrupted/);
});

test("Mock GPU error leaves complete text and Kokoro can be explicitly selected", async (t) => {
  const { turns, key, frame, engine } = fixture(t, async (p, signal, delta) => {
    await wait(200);
    delta("One complete teaching response. ");
    return "One complete teaching response. ";
  });
  await wait(100);
  await key("Momentum");
  await key("\r");
  turns[0].stop();
  await wait(300);
  assert.match(frame(), /Speech unavailable/);
  assert.match(frame(), /One complete teaching/);
  assert.equal(engine.db.list("chat").length, 1);
  await key("\t");
  await key("\t");
  await key("\r");
  assert.match(frame(), /Kokoro/);
  await key("Review");
  await key("\r");
  assert.equal(turns[1].opts.backend, "Kokoro");
  await wait(220);
});
test("Mock provider disconnect stops narration and preserves the incomplete turn", async (t) => {
  const { turns, key, frame, engine } = fixture(t, async (p, signal, delta) => {
    delta("Momentum is mass times velocity. ");
    throw Object.assign(Error("provider"), { status: 429 });
  });
  await wait(100);
  await key("Momentum");
  await key("\r");
  await assert.rejects(turns[0].done, /Cancelled/);
  assert.match(frame(), /Usage limit/);
  assert.equal(engine.name, "Offline");
  assert.ok(JSON.parse(engine.db.list("chat")[0].meta).interrupted);
});
test("Fractions, inequalities and unsafe control characters retain meaning", () => {
  assert.equal(unicodeMath("\\frac{1}{2x}"), "1/(2x)");
  assert.match(speakable("$x < 4$"), /less than/);
  assert.doesNotMatch(speakable("start\x1b[2Jend"), /\x1b/);
});

test("Arrow keys, device filter and Test Speaker preserve a draft and save the selected endpoint", async (t) => {
  const { turns, key, frame, engine } = fixture(t, () => {
    throw Error("unexpected provider");
  });
  await wait(90);
  for (let i = 0; i < 6; i++) await key("\x1b[C");
  assert.match(frame(), /Output default/);
  await key("\r");
  assert.equal(turns[0].kind, "devices");
  turns[0].notify({
    event: "device",
    device: 36,
    label: "Headphones · Windows WASAPI",
    rate: 48000,
    channels: 2,
  });
  turns[0].end();
  await wait(100);
  await key("wasapi");
  assert.match(frame(), /Headphones.*48000/);
  await key("\r");
  assert.equal(JSON.parse(engine.db.pref("speechOutput")).device, 36);
  await key("\r");
  assert.equal(turns[1].kind, "test");
  assert.equal(turns[1].opts.device, 36);
  turns[1].notify({ event: "playing", text: "48000 Hz" });
  await wait(90);
  assert.match(frame(), /Playing test/);
  turns[1].notify({ event: "played", text: "28800 frames" });
  turns[1].end();
  await wait(100);
  assert.match(frame(), /28800 frames/);
  await key("Draft");
  await key("\x1b[Z");
  await key("\r");
  assert.equal(turns[2].kind, "devices");
  turns[2].end();
  await wait(90);
  await key("\x1b");
  assert.match(frame(), /Draft/);
  assert.ok(!turns.some((t) => t.kind === "listen"));
});
test("Home, End, forward Delete and Backspace edit without jumping controls", async (t) => {
  const { key, engine } = fixture(
    t,
    async () => "A complete tutoring response.",
  );
  await wait(90);
  for (const s of ["xStudy!", "\x1b[H", "\x1b[3~", "\x1b[F", "\x7f", "\r"])
    await key(s);
  assert.equal(engine.db.list("chat")[0].title, "Study");
});
