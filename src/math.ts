import Fraction from "fraction.js";
export type Expr = { op: string; l?: Expr; r?: Expr };
export function expression(source: string): Expr {
  if (source.length > 300) throw Error("Expression exceeds 300 characters");
  const tokens =
    source.replace(/\s+/g, " ").match(/\d+(?:\.\d+)?|[a-z]+|\S/g) ?? [];
  let pos = 0,
    ops = 0;
  function parse(min = 0, depth = 0): Expr {
    if (++ops > 64 || depth > 14) throw Error("Expression too complex");
    const op = tokens[pos++];
    let node: Expr;
    if (op === "(" || ["sin", "cos", "sqrt", "exp", "log"].includes(op)) {
      if (op !== "(" && tokens[pos++] !== "(")
        throw Error("A function requires parentheses");
      const l = parse(0, depth + 1);
      if (tokens[pos++] !== ")") throw Error("Missing closing parenthesis");
      node = op === "(" ? l : { op, l };
    } else if (op === "-" || op === "+") {
      const l = parse(3, depth + 1);
      node = op === "-" ? { op: "neg", l } : l;
    } else if (
      op === "x" ||
      op === "pi" ||
      (/^\d+(?:\.\d+)?$/.test(op) && op.length <= 12)
    )
      node = { op };
    else
      throw Error("Use numbers, x, pi, arithmetic, sin, cos, sqrt, exp or log");
    while (pos < tokens.length) {
      const token = tokens[pos],
        implicit = ["x", "pi", "("].includes(token);
      const operator = implicit ? "*" : token;
      const priority = ["+", "-"].includes(operator)
        ? 1
        : ["*", "/"].includes(operator)
          ? 2
          : operator === "^"
            ? 4
            : 0;
      if (!priority || priority < min) break;
      if (!implicit) pos++;
      if (operator === "^") {
        const n = tokens[pos++];
        if (!/^(?:[1-9]|1[0-2])$/.test(n) || tokens[pos] === "^")
          throw Error("Powers require a single integer 1–12");
        node = { op: "^", l: node, r: { op: n } };
      } else
        node = { op: operator, l: node, r: parse(priority + 1, depth + 1) };
    }
    return node;
  }
  const root = parse();
  if (pos !== tokens.length) throw Error("Unexpected input");
  function bound(n: Expr, d: number): number {
    if (d > 16) throw Error("Expression too deep");
    const cost =
      n.op === "^"
        ? Number(n.r!.op) * bound(n.l!, d + 1)
        : (n.l ? bound(n.l, d + 1) : 1) + (n.r ? bound(n.r, d + 1) : 0);
    if (cost > 96) throw Error("Expansion too large");
    return cost;
  }
  bound(root, 0);
  return root;
}
export function evaluate(n: Expr, x: number): number {
  const a = n.l ? evaluate(n.l, x) : 0,
    b = n.r ? evaluate(n.r, x) : 0;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  switch (n.op) {
    case "x":
      return x;
    case "pi":
      return Math.PI;
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return b ? a / b : NaN;
    case "^":
      return a ** b;
    case "neg":
      return -a;
    case "sin":
      return Math.sin(a);
    case "cos":
      return Math.cos(a);
    case "exp":
      return Math.exp(a);
    case "log":
      return Math.log(a);
    case "sqrt":
      return Math.sqrt(a);
    default:
      return Number(n.op);
  }
}
type Poly = Fraction[];
function product(a: Poly, b: Poly) {
  if (a.length + b.length > 26) throw Error("Polynomial degree limit is 24");
  const c = Array.from(
    { length: a.length + b.length - 1 },
    () => new Fraction(0),
  );
  a.forEach((v, i) =>
    b.forEach((w, j) => {
      c[i + j] = c[i + j].add(v.mul(w));
    }),
  );
  return c;
}
export function polynomial(n: Expr): Poly {
  if (n.op === "x") return [new Fraction(0), new Fraction(1)];
  if (/^\d/.test(n.op)) return [new Fraction(n.op)];
  if (!n.l) throw Error("Expected a rational polynomial");
  const a = polynomial(n.l),
    b = n.r ? polynomial(n.r) : [];
  if (n.op === "neg") return a.map((x) => x.neg());
  if (n.op === "*") return product(a, b);
  if (n.op === "/") {
    if (b.length !== 1 || b[0].equals(0))
      throw Error("Undefined or variable denominator");
    return a.map((v) => v.div(b[0]));
  }
  if (n.op === "^") {
    let value = [new Fraction(1)];
    for (let i = 0; i < Number(n.r!.op); i++) value = product(value, a);
    return value;
  }
  if (n.op === "+" || n.op === "-")
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
      (a[i] ?? new Fraction(0))[n.op === "+" ? "add" : "sub"](b[i] ?? 0),
    );
  throw Error(
    "Use a polynomial here or open Mathematics Studio for other functions",
  );
}
export function derivative(p: Poly) {
  return p.length === 1
    ? [new Fraction(0)]
    : p.slice(1).map((c, i) => c.mul(i + 1));
}
export function printPoly(p: Poly) {
  return (
    p
      .map((c, i) =>
        c.equals(0)
          ? ""
          : i
            ? (c.equals(1) ? "" : c.equals(-1) ? "-" : c.toFraction() + "*") +
              "x" +
              (i > 1 ? "^" + i : "")
            : c.toFraction(),
      )
      .reverse()
      .filter(Boolean)
      .join(" + ")
      .replaceAll("+ -", "- ") || "0"
  );
}
export function compare(a: string, b: string) {
  try {
    const left = polynomial(expression(a)),
      right = polynomial(expression(b));
    return Array.from({ length: Math.max(left.length, right.length) }, (_, i) =>
      (left[i] ?? new Fraction(0)).equals(right[i] ?? 0),
    ).every(Boolean);
  } catch {
    return undefined;
  }
}
export function calculate(input: string) {
  const derived = input.startsWith("diff ");
  const n = expression(derived ? input.slice(5) : input);
  const p = polynomial(n);
  return printPoly(derived ? derivative(p) : p);
}

export function binomial(args: string) {
  const [trials, p, count, ...extra] = args.trim().split(/\s+/);
  const n = Number(trials),
    k = Number(count);
  if (
    extra.length ||
    !/^\d+$/.test(trials) ||
    !/^\d+$/.test(count) ||
    !/^(?:0(?:\.\d{1,8})?|1(?:\.0{1,8})?)$/.test(p) ||
    n < 1 ||
    n > 100 ||
    k > n
  )
    throw Error(
      "Use n p k with 1–100 independent trials, probability 0–1 (up to 8 decimals), and 0–n successes.",
    );
  let result = new Fraction(1);
  for (let i = 1; i <= k; i++) result = result.mul(n - i + 1).div(i);
  const chance = new Fraction(p);
  for (let i = 0; i < n; i++)
    result = result.mul(i < k ? chance : new Fraction(1).sub(chance));
  const exact = result.toFraction();
  return (
    "Binomial · independent trials with fixed probability\nP(X = " +
    k +
    ") = " +
    exact +
    (exact.length < 120 ? " ≈ " + Number(result.valueOf()).toPrecision(10) : "")
  );
}
