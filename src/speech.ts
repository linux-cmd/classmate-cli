import type { Nodes } from "mdast";
import { safe, md, mask, unicodeMath } from "./format.js";
const onScreen = "See the full equation on screen.";
const words: Record<string, string> = {
  π: "pi",
  θ: "theta",
  α: "alpha",
  β: "beta",
  γ: "gamma",
  Δ: "delta",
  σ: "sigma",
  μ: "mu",
  λ: "lambda",
  ρ: "rho",
  ω: "omega",
  "<": "less than",
  ">": "greater than",
  "≤": "less than or equal to",
  "≥": "greater than or equal to",
  "≠": "not equal to",
  "≈": "approximately equals",
  "=": "equals",
  "×": "times",
  "·": "times",
  "⋅": "times",
  "÷": "divided by",
  "²": "squared",
  "³": "cubed",
  "−": "minus",
  "±": "plus or minus",
  "+": "plus",
  "∞": "infinity",
  "%": "percent",
};
function plain(s: string) {
  return s
    .replace(
      /\bF\s*=\s*m\s*[·⋅×*]?\s*a\b/g,
      "Force equals mass times acceleration",
    )
    .replace(/∫\s*f\(x\)\s*d\s*x/g, "the integral of f of x with respect to x")
    .replace(/\bH(?:₂|2)O\b/g, "water")
    .replace(/CO₂|\bCO2\b/g, "carbon dioxide")
    .replace(/\bm\/s(?:²|\^2)/g, "meters per second squared")
    .replace(/\bm\/s\b/g, "meters per second")
    .replace(/([a-z0-9])\s*\*\s*([a-z0-9])/gi, "$1 times $2")
    .replace(/\bkg\b/g, "kilograms")
    .replace(/\be\.g\./gi, "for example")
    .replace(/\bi\.e\./gi, "that is")
    .replace(
      /([a-z0-9])\^([23])\b/gi,
      (_, x, n) => x + (n === "2" ? " squared" : " cubed"),
    )
    .replace(/([a-z0-9])\s*-\s*(?=\d)/gi, "$1 minus ")
    .replace(/[₀-₉]+/gu, (x) => " subscript " + x.normalize("NFKC") + " ")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu, (x) =>
      x.length === 1 && words[x]
        ? " " + words[x] + " "
        : " to the power " + x.normalize("NFKC") + " ",
    )
    .replace(/[πθαβγΔσμλρω<>≤≥≠≈=×·⋅÷−±+∞%]/gu, (x) => " " + words[x] + " ");
}
function formula(tex: string) {
  const x = unicodeMath(tex);
  if (/^(?:\(?[a-z0-9]+\/[a-z0-9]+\)?)$/i.test(x))
    return x.replace("/", " over ");
  if (/^(?:∫\s*f\(x\)\s*d\s*x)$/.test(x)) return plain(x);
  if (x.length > 95 || /[\\{};^_⟨/∫√]|[⁺⁻]|(?:vec|root|lim|bar)\s*\(/u.test(x))
    return onScreen;
  return plain(x);
}
export function speakable(raw: string) {
  const math: string[] = [];
  const tree = md.parse(
    mask(
      safe(raw)
        .replace(/[\ue000\ue001]/g, "")
        .replace(/\[\[(?:activity|lab):[^\n]*/g, "")
        .replace(/https?:\/\/[^\s)]+/gi, "")
        .replace(/\[\d+(?:,\s*\d+)*\]/g, ""),
      math,
    ),
  );
  function read(n: Nodes): string {
    switch (n.type) {
      case "code":
        return "See the code example on screen.";
      case "table":
        return "See the table on screen.";
      case "inlineCode":
        return /^[\w ]+$/.test(n.value)
          ? n.value
          : "See the expression on screen.";
      case "image":
        return n.alt ?? "";
      case "text":
        return n.value.replace(/\ue000(\d+)\ue001/g, (_, i) =>
          formula(math[Number(i)] ?? ""),
        );
      case "html":
      case "definition":
      case "thematicBreak":
        return "";
      case "break":
        return " ";
      default:
        return "children" in n
          ? n.children
              .map(read)
              .join(
                ["root", "list", "listItem", "blockquote"].includes(n.type)
                  ? "\n"
                  : "",
              )
          : "";
    }
  }
  return plain(read(tree))
    .replace(/(?:\\[a-zA-Z]+|\$)[^\n]*/g, onScreen)
    .replace(/[\x60*_#|]/g, " ")
    .replace(/([^\s.!?])\n/g, "$1. ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}
// ICU finds candidate utterances. Hold unfinished markup until remark can read it.
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
export class Narration {
  private pending = "";
  private sent = 0;
  constructor(private output: (s: string) => void) {}
  feed(chunk: string, final = false) {
    if (this.sent > 10000)
      throw Error("Speech limit reached. Continue reading on screen.");
    this.pending += chunk;
    if (this.pending.length > 16000) throw Error("Speech text limit reached");
    if (!final && !/[.!?\n\s]/.test(chunk)) return;
    let cut = 0;
    if (final) cut = this.pending.length;
    else
      for (const part of sentences.segment(this.pending)) {
        const end = part.index + part.segment.length;
        if (end === this.pending.length && !/\s$/.test(part.segment)) break;
        const p = this.pending.slice(0, end);
        if (
          (p.match(/^\s*(?:\x60{3,}|~{3,})/gm)?.length ?? 0) % 2 ||
          (p.match(/(?<!\\)\$/g)?.length ?? 0) % 2 ||
          p.lastIndexOf("\\[") > p.lastIndexOf("\\]") ||
          p.lastIndexOf("\\(") > p.lastIndexOf("\\)") ||
          p.lastIndexOf("[[") > p.lastIndexOf("]]") ||
          (/(?:^|\n)\s*\|/.test(p) && !p.endsWith("\n\n"))
        )
          continue;
        if (
          (p.match(/\x60/g)?.length ?? 0) % 2 ||
          (p.match(/\*\*/g)?.length ?? 0) % 2
        )
          continue;
        if (end >= 24) cut = end;
      }
    if (!cut) return;
    const message = speakable(this.pending.slice(0, cut));
    this.pending = this.pending.slice(cut);
    if (message) {
      if (message.length > 1750)
        throw Error("Speech fragment too large. Continue reading on screen.");
      this.sent += message.length;
      this.output(message + " ");
    }
  }
}
