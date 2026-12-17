import test from "node:test";
import assert from "node:assert/strict";
import { calculate, compare, evaluate, expression } from "../dist/math.js";
import { simulate, models, suggested } from "../dist/activities.js";
import { studio } from "../dist/studio.js";
import { Store } from "../dist/store.js";
import { Engine } from "../dist/engine.js";
test("Real polynomial identity, fractions, derivatives and unsupported domains", async () => {
  assert.equal(calculate("1/2+1/3"), "5/6");
  assert.equal(calculate("diff (x+1)^3"), "3*x^2 + 6*x + 3");
  assert.equal(compare("3*(x+1)^2", "3*x^2+6*x+3"), true);
  assert.equal(compare("x+1", "x+2"), false);
  assert.equal(compare("x/x", "1"), undefined);
  assert.equal(evaluate(expression("x^2-5*x+6"), 3), 0);
  assert.ok(Number.isNaN(evaluate(expression("1/x"), 0)));
  for (const s of [
    "1/0",
    "x.__class__",
    "x^9999",
    "(x^12)^12",
    "x^2^2",
    "x;fetch()",
    "(".repeat(20) + "x" + ")".repeat(20),
  ])
    assert.throws(() => calculate(s));
  const e = new Engine(new Store());
  assert.match(await e.run("/prove x^2 | x/x"), /Inconclusive/);
  assert.equal(e.db.list("attempt").length, 0);
  for (const a of ["2x", "x+x"])
    assert.match(await e.run("/prove x^2 | " + a), /equivalent/);
  assert.match(await e.run("/stats"), /10 XP/);
});
test("All models stay finite and match reference points", () => {
  for (const [id, m] of Object.entries(models)) {
    const { x, y } = simulate(id, ...m.controls.map((c) => c[4]));
    assert.equal(x.length, y.length);
    assert.ok([...x, ...y].every(Number.isFinite));
    assert.throws(() => simulate(id, Infinity, 1));
  }
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8);
  near(simulate("projectile", 20, 45).x.at(-1), 400 / 9.81);
  near(simulate("circuit", 10, 10).y[40], 5 * (1 - Math.exp(-1)));
  near(simulate("sampling", 16, 4).y[100], 1 / Math.sqrt(2 * Math.PI));
  near(simulate("interference", 1, 1).y[5], 2);
  near(simulate("integral", 2, 2).y.at(-1), 1);
});
test("Activities reject executable content and unknown parameters", () => {
  const suggest = (parameters) =>
    suggested(
      "[[activity:" +
        JSON.stringify({
          objective: "Apply",
          concept: "Rates",
          explanation: "Plot",
          parameters,
        }) +
        "]]",
    );
  assert.ok(suggest({ type: "math", input: "x^2" }));
  assert.equal(suggest({ type: "math", input: "eval(1)" }), undefined);
  assert.equal(
    suggest({ type: "python", id: "statistics", code: "print(2)" }),
    undefined,
  );
});
test("Studio restricts origins, files and note writes, expires idle sessions", async () => {
  const db = new Store();
  const s = await studio(db, { mode: "math", input: "x^2" }, false);
  try {
    const r = await fetch(s.url);
    assert.match(
      r.headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    assert.equal((await fetch(s.url + "study.db")).status, 404);
    assert.equal((await fetch(new URL(s.url).origin)).status, 404);
    const ticket = (await r.text()).match(/"ticket":"([a-f0-9]+)"/)[1];
    const post = (origin, key) =>
      fetch(s.url + "save", {
        method: "POST",
        headers: { origin, "X-ClassMate": key },
        body: "x^2",
      });
    assert.equal((await post("https://example.org", ticket)).status, 404);
    assert.equal((await post(new URL(s.url).origin, "invalid")).status, 404);
    assert.equal((await post(new URL(s.url).origin, ticket)).status, 200);
    assert.equal(db.list("note").length, 1);
    assert.equal(db.list("attempt").length, 0);
  } finally {
    s.close();
  }
  const idle = await studio(
    db,
    { mode: "simulation", id: "sampling" },
    false,
    50,
  );
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(idle.server.listening, false);
});

test("Sample statistics and binomial probabilities require no provider", async () => {
  const e = new Engine(new Store());
  assert.match(await e.run("/sample 1 2 3"), /Mean 2\nMedian 2\nSample SD 1/);
  assert.match(await e.run("/binomial 10 0.5 4"), /105\/512/);
  assert.match(await e.run("/binomial 5 0 0"), /= 1 ≈/);
  await assert.rejects(e.run("/binomial 8 0.5 9"));
  await assert.rejects(e.run("/sample 1 Infinity"));
});
