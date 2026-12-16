import { z } from "zod";
import { expression } from "./math.js";
export const experiments = [
  "projectile",
  "pendulum",
  "circuit",
  "interference",
  "sampling",
  "regression",
  "integral",
  "orbit",
] as const;
export const exercises = [
  "fundamentals",
  "algorithms",
  "mathematics",
  "statistics",
  "physics",
  "scientific",
] as const;
const text = z.string().trim().min(1).max(240);
export const activity = z
  .object({
    objective: text,
    concept: text,
    explanation: text,
    expected: text.optional(),
    parameters: z.discriminatedUnion("type", [
      z
        .object({
          type: z.literal("math"),
          input: z
            .string()
            .max(240)
            .refine((s) => {
              try {
                expression(s);
                return true;
              } catch {
                return false;
              }
            }),
        })
        .strict(),
      z
        .object({ type: z.literal("simulation"), id: z.enum(experiments) })
        .strict(),
      z.object({ type: z.literal("python"), id: z.enum(exercises) }).strict(),
      z
        .object({
          type: z.literal("graph"),
          scope: z.enum(["course", "global"]),
        })
        .strict(),
      z.object({ type: z.literal("speech") }).strict(),
    ]),
  })
  .strict();
export type Activity = z.infer<typeof activity>;
export function suggested(body: string) {
  const match = body.match(/\[\[activity:(.{1,1100}?)\]\]/);
  if (match)
    try {
      return activity.parse(JSON.parse(match[1]));
    } catch {
      return;
    }
}
export const invitation =
  'If relevant, append one single-line suggestion matching [[activity:{"objective":"Explore the curve","concept":"Quadratics","explanation":"Compare values","parameters":{"type":"math","input":"x^2-4"}}]]. Use only a simple expression in x, or parameters {"type":"simulation","id":"projectile"} using one of ' +
  experiments.join(", ") +
  ', or {"type":"python","id":"statistics"} using one of ' +
  exercises.join(", ") +
  ". Do not supply code.";
export function command(a: Activity) {
  const p = activity.parse(a).parameters;
  switch (p.type) {
    case "math":
      return "/math " + p.input;
    case "simulation":
      return "/simulate " + p.id;
    case "python":
      return "/python " + p.id;
    case "graph":
      return "/explore " + p.scope;
    case "speech":
      return "/speak";
  }
}
export function simulate(
  name: (typeof experiments)[number],
  a: number,
  b: number,
) {
  const model = models[name];
  if (
    !model ||
    ![a, b].every(
      (v, i) =>
        Number.isFinite(v) &&
        v >= model.controls[i][1] &&
        v <= model.controls[i][2],
    )
  )
    throw Error("Parameter outside model bounds");
  const points = Array.from({ length: 201 }, (_, i) => i / 200);
  let x = points,
    y = points;
  const g = 9.81;
  switch (name) {
    case "projectile": {
      const theta = (b * Math.PI) / 180;
      const time = (2 * a * Math.sin(theta)) / g;
      x = points.map((t) => t * time * a * Math.cos(theta));
      y = points.map(
        (t) => a * Math.sin(theta) * t * time - 0.5 * g * (t * time) ** 2,
      );
      break;
    }
    case "pendulum":
      x = points.map((t) => 10 * t);
      y = x.map((t) => b * Math.cos(Math.sqrt(g / a) * t));
      break;
    case "circuit":
      x = points.map((t) => t * 5 * a * b);
      y = x.map((t) => 5 * (1 - Math.exp(-t / (a * b))));
      break;
    case "interference":
      x = points.map((t) => t * 10);
      y = x.map(
        (t) => Math.sin(2 * Math.PI * a * t) + Math.sin(2 * Math.PI * b * t),
      );
      break;
    case "sampling": {
      const se = b / Math.sqrt(a);
      x = points.map((t) => 8 * se * (t - 0.5));
      y = x.map(
        (v) => Math.exp(-0.5 * (v / se) ** 2) / (se * Math.sqrt(2 * Math.PI)),
      );
      break;
    }
    case "regression":
      x = [1, 2, 3, 4, 5];
      y = [2, 5, 5, 9, 11].map((v, i) => v - a * x[i] - b);
      break;
    case "integral":
      x = Array.from({ length: a + 1 }, (_, i) => (i * b) / a);
      y = x.map((_, i) => (b ** 3 * i * (i - 1) * (2 * i - 1)) / (6 * a ** 3));
      break;
    case "orbit":
      x = points.map((t) => a * (Math.cos(2 * Math.PI * t) - b));
      y = points.map(
        (t) => a * Math.sqrt(1 - b * b) * Math.sin(2 * Math.PI * t),
      );
      break;
  }
  return { x, y };
}
type Control = [string, number, number, number, number];
type Model = {
  controls: [Control, Control];
  equation: string;
  goal: string;
  axes: [string, string];
};
export const models: Record<(typeof experiments)[number], Model> = {
  projectile: {
    controls: [
      ["Speed (m/s)", 1, 60, 1, 20],
      ["Angle (°)", 5, 85, 1, 45],
    ],
    equation: "y=v sin(θ)t − gt²/2",
    goal: "Compare the range of a thrown ball at two angles. Equal launch and landing heights, no drag.",
    axes: ["Distance (m)", "Height (m)"],
  },
  pendulum: {
    controls: [
      ["Length (m)", 0.2, 4, 0.1, 1],
      ["Initial angle (°)", 1, 10, 1, 5],
    ],
    equation: "θ = θ₀ cos(√(g/L)t)",
    goal: "See how length changes the period. Small angles, no damping.",
    axes: ["Time (s)", "Angle (°)"],
  },
  circuit: {
    controls: [
      ["Resistance (kΩ)", 1, 50, 1, 10],
      ["Capacitance (µF)", 1, 100, 1, 10],
    ],
    equation: "V = 5(1 − exp(−t/RC))",
    goal: "Find the 63% charging time of an ideal capacitor initially at zero volts.",
    axes: ["Time (ms)", "Voltage (V)"],
  },
  interference: {
    controls: [
      ["Frequency A (Hz)", 0.1, 3, 0.1, 1],
      ["Frequency B (Hz)", 0.1, 3, 0.1, 1.2],
    ],
    equation: "sin(2πft) + sin(2πht)",
    goal: "Explore beats with two equal-amplitude waves starting in phase.",
    axes: ["Time (s)", "Amplitude"],
  },
  sampling: {
    controls: [
      ["Sample size", 1, 100, 1, 16],
      ["Population SD", 1, 12, 0.5, 4],
    ],
    equation: "SE = σ / √n",
    goal: "Compare sampling densities of means for independent samples from a normal population centered at zero.",
    axes: ["Sample mean", "Density"],
  },
  regression: {
    controls: [
      ["Slope", 0, 4, 0.1, 2],
      ["Intercept", -4, 4, 0.1, 0],
    ],
    equation: "Residual = observed − (mx + b)",
    goal: "Fit a line to five observations (2, 5, 5, 9, 11) by inspecting residuals. The fit is manual.",
    axes: ["Observation x", "Residual"],
  },
  integral: {
    controls: [
      ["Subintervals", 2, 100, 1, 10],
      ["Upper bound", 1, 5, 0.1, 3],
    ],
    equation: "Σ xᵢ² Δx",
    goal: "Compare left-endpoint sums with the exact integral b³/3 from zero.",
    axes: ["Upper limit", "Accumulated area"],
  },
  orbit: {
    controls: [
      ["Semi-major axis (AU)", 1, 5, 0.1, 2],
      ["Eccentricity", 0, 0.9, 0.05, 0.3],
    ],
    equation: "x = a(cos E − e), y = a√(1−e²) sin E",
    goal: "Explore the shape of an ideal two-body ellipse. The parameter is eccentric anomaly, not elapsed time.",
    axes: ["x (AU)", "y (AU)"],
  },
};
