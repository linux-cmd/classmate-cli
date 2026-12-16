import kernel from "./kernel.py";
import { expression } from "../src/math";
import { z } from "zod";
import { lessons } from "./work";
const task = z.discriminatedUnion("mode", [
  z
    .object({
      mode: z.literal("math"),
      input: z.string().min(1).max(300),
      action: z.enum([
        "simplify",
        "factor",
        "expand",
        "solve",
        "derivative",
        "integral",
        "approximate",
        "limit",
        "determinant",
      ]),
      point: z.number().int().min(-100).max(100),
    })
    .strict(),
  z
    .object({
      mode: z.literal("python"),
      id: z.enum([
        "fundamentals",
        "algorithms",
        "statistics",
        "mathematics",
        "physics",
        "scientific",
      ]),
      code: z.string().max(2400),
    })
    .strict(),
]);
let started = false;
self.onmessage = async ({ data }) => {
  if (started) return;
  started = true;
  try {
    const req = task.parse(data);
    const payload =
      req.mode === "python"
        ? { code: req.code, tests: lessons[req.id].tests }
        : req.action === "determinant"
          ? {
              action: req.action,
              matrix: z
                .array(z.array(z.number().int().min(-10000).max(10000)).max(4))
                .min(1)
                .max(4)
                .refine((a) => a.every((r) => r.length === a.length))
                .parse(JSON.parse(req.input)),
            }
          : { ...req, tree: expression(req.input) };
    const indexURL = new URL("./", self.location.href).href;
    const { loadPyodide } = await import(indexURL + "pyodide.mjs");
    const py = await loadPyodide({
      indexURL,
      jsglobals: Object.create(null),
      enableRunUntilComplete: false,
    });
    if (req.mode === "math") await py.loadPackage(["mpmath", "sympy"]);
    py.runPython(kernel);
    const result = JSON.parse(
      py.globals.get("run_task")(JSON.stringify(payload)),
    );
    self.postMessage({ ok: true, ...result });
  } catch (e) {
    self.postMessage({
      ok: false,
      result:
        String(e).trim().split("\n").at(-1)?.slice(0, 360) || "Unable to run",
    });
  }
};
