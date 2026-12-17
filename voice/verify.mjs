import { VoiceRuntime, available } from "../dist/runtime.js";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { execFileSync } from "node:child_process";
assert.ok(available(), "Run npm run setup:voice -- --download");
const runtime = new VoiceRuntime(true);
const gpu = () => {
  try {
    return Number(
      execFileSync(
        "nvidia-smi",
        ["--query-gpu=memory.used", "--format=csv,noheader,nounits"],
        { encoding: "utf8" },
      )
        .trim()
        .split("\n")[0],
    );
  } catch {
    return "unavailable";
  }
};
const profile = process.argv.includes("--cpu")
  ? { backend: "Kokoro", voice: "af_heart" }
  : { backend: "Qwen", voice: "ryan" };
const baseline = gpu();
for (const suite of ["voice/test_playback.py", "voice/test_output.py"])
  execFileSync(
    process.platform === "win32"
      ? ".voice/Scripts/python.exe"
      : ".voice/bin/python",
    [suite],
    { stdio: "inherit" },
  );
try {
  for (const loopback of [false, true]) {
    const t = performance.now();
    let first = 0,
      ended = false,
      heard = false,
      metric;
    const turn = runtime.begin("talk", { loopback, ...profile }, (e) => {
      if (e.event === "ready")
        console.log(
          "Ready ms",
          Math.round(performance.now() - t),
          "voices",
          e.names.length,
        );
      if (e.event === "audio") {
        first = performance.now() - t;
        console.log(
          "First PCM ms from turn",
          Math.round(first),
          "from fragment",
          e.ms,
          "stream open",
          !ended,
        );
      }
      if (e.event === "metrics") {
        metric = e;
        console.log(
          "Synthesis ms",
          e.ms,
          "audio s",
          e.seconds.toFixed(2),
          "RTF",
          (e.ms / 1000 / e.seconds).toFixed(3),
          "CPU % of one core",
          e.cpu,
          "RSS MiB",
          e.ram,
        );
      }
      if (e.event === "final") {
        heard = /average|mean|observations|total/i.test(e.text);
        console.log("In-memory VAD and transcription keyword", heard);
      }
    });
    turn.write(
      "The average is the sum divided by the number of observations. ",
    );
    turn.write("For example, add the values together. ");
    if (loopback) await sleep(1800);
    const early = first > 0;
    turn.write("Then divide by the count.");
    ended = true;
    turn.end();
    await turn.done;
    console.log(
      "Turn ms",
      Math.round(performance.now() - t),
      "GPU used MiB",
      gpu(),
      "baseline",
      baseline,
    );
    assert.ok(first && metric.seconds > 0);
    if (loopback) {
      assert.ok(early, "No PCM before end of paced input");
      assert.ok(heard);
    }
  }
  await runtime.begin("warm", profile, () => {}).done;
  let cancelAt = 0,
    late = 0;
  const turn = runtime.begin("talk", profile, (e) => {
    if (e.event === "audio") {
      cancelAt = performance.now();
      turn.pause();
      setTimeout(() => turn.stop(), 80);
    }
    if (cancelAt && e.event === "metrics") late++;
  });
  turn.write(
    "Conservation of momentum is a useful principle in physics. ".repeat(5),
  );
  turn.end();
  await assert.rejects(turn.done, /Cancelled/);
  assert.ok(cancelAt);
  const next = runtime.begin("talk", profile, (e) => {
    if (e.event === "ready")
      console.log(
        "Switch after paused interruption ms",
        Math.round(performance.now() - cancelAt - 80),
      );
  });
  next.write("Now let us study flight.");
  next.end();
  await next.done;
  assert.equal(late, 0);
  console.log("Memory-only Stop, pause and replacement passed");
} finally {
  runtime.close();
}
