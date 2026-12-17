import { unified } from "unified";
import parse from "remark-parse";
import gfm from "remark-gfm";
import type { Nodes } from "mdast";
import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import katex from "katex";
import { highlight } from "cli-highlight";
import chalk from "chalk";
import width from "string-width";
import wrap from "wrap-ansi";
import { stripVTControlCharacters } from "node:util";

export const md = unified().use(parse).use(gfm, { singleTilde: false });
export const safe = (s: string) =>
  stripVTControlCharacters(s)
    .replace(/\r\n?/g, "\n")
    .replaceAll("\t", "    ")
    // oxlint-disable-next-line no-control-regex
    .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e]/g, "");
function exponent(s: string, down = false) {
  if (!down && /^′+$/.test(s)) return s;
  const keys = "0123456789+-()in",
    values = down ? "₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ" : "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ";
  const normalized = s.replaceAll("−", "-").replaceAll(" ", "");
  return Array.from(normalized).every((c) => keys.includes(c))
    ? Array.from(normalized, (c) => values[keys.indexOf(c)]).join("")
    : (down ? "_" : "^") + "(" + s + ")";
}
type Tree = DefaultTreeAdapterMap["node"];
function notation(n: Tree, depth = 0): string {
  if (depth > 65) throw Error("Deep expression");
  if ("value" in n) return n.value;
  if (!("childNodes" in n) || n.nodeName === "annotation") return "";
  const v = n.childNodes.map((c) => notation(c, depth + 1)),
    [a, b, c] = v;
  const group = (s: string) => (/^[\p{L}\d.]+$/u.test(s) ? s : "(" + s + ")");
  const base =
    ["mrow", "mfrac", "msup", "msub", "msubsup"].includes(
      n.childNodes[0]?.nodeName,
    ) && !a?.startsWith("lim")
      ? "(" + a + ")"
      : a;
  switch (n.nodeName) {
    case "mrow":
      if (a === "{" && n.childNodes[1]?.nodeName === "mtable" && !c)
        return "cases { " + b + " }";
      return v
        .map((item, i) =>
          n.childNodes[i].nodeName === "mfrac" && v.length > 1
            ? "(" + item + ")"
            : item,
        )
        .join("");
    case "menclose":
    case "mphantom":
      throw Error("Use typeset notation");
    case "msup":
      return base + exponent(b);
    case "msub":
    case "munder":
      return base.replace(/\u2061/g, "") + exponent(b, true);
    case "msubsup":
    case "munderover":
      return base + exponent(b, true) + exponent(c);
    case "mfrac":
      return (
        group(a) +
        "/" +
        (/^(?:[\p{L}]|\d+(?:\.\d+)?)$/u.test(b) ? b : "(" + b + ")")
      );
    case "msqrt":
      return "√(" + v.join("") + ")";
    case "mroot":
      return "root(" + b + ", " + a + ")";
    case "mover":
      return b === "⃗"
        ? "vec(" + a + ")"
        : b === "ˉ" || b === "¯"
          ? "bar(" + a + ")"
          : group(a) + b;
    case "mtr":
      return v.join(", ");
    case "mtable":
      return v.join(" ; ");
    case "mspace":
      return " ";
    case "mo":
      return /^[=+→≤≥]$/.test(a) ? " " + a + " " : v.join("");
    default:
      return v.join("");
  }
}
const cache = new Map<string, string>();
export function unicodeMath(tex: string) {
  const previous = cache.get(tex);
  if (previous) return previous;
  try {
    if (tex.length > 1500) throw Error();
    const html = katex.renderToString(tex, {
      output: "mathml",
      trust: false,
      maxExpand: 200,
      maxSize: 10,
      strict: "ignore",
    });
    const result = safe(notation(parseFragment(html)))
      .replace(/\u2061/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cache.size >= 256) cache.clear();
    if (result) cache.set(tex, result);
    return result || "⟨equation⟩";
  } catch {
    return "⟨equation · open in KaTeX⟩";
  }
}
export function mask(source: string, formulas: string[]) {
  return source.replace(
    /^\x60\x60\x60[^\n]*\n[\s\S]*?(?:^\x60\x60\x60[^\n]*|$(?![\s\S]))|\x60[^\x60\n]*\x60|\\\[([\s\S]*?)\\\]|\\\((.*?)\\\)|\$\$([\s\S]+?)\$\$|(?<!\\)\$([^\n$]+?)\$/gm,
    (all, ...v) => {
      const tex = v.slice(0, 4).find((x) => typeof x === "string");
      if (!tex) return all;
      const marker = "\ue000" + (formulas.push(tex.trim()) - 1) + "\ue001";
      return v[0] || v[2] ? "\n\n" + marker + "\n\n" : marker;
    },
  );
}
const split = (s: string, w: number) =>
  wrap(s, Math.max(5, w), { hard: true, trim: false, wordWrap: true }).split(
    "\n",
  );
export function formatContent(raw: string, columns: number) {
  const w = Math.max(12, columns),
    formulas: string[] = [];
  const source = safe(raw)
    .replace(/[\ue000\ue001]/g, "")
    .replace(/\[\[(?:activity|lab):.{1,1100}?\]\]/g, "");
  const inline = (n: Nodes): string => {
    const content =
      "children" in n
        ? n.children.map(inline).join("")
        : "value" in n
          ? n.value
          : "";
    switch (n.type) {
      case "text":
        return content.replace(/\ue000(\d+)\ue001/g, (_, i) =>
          chalk.bold(unicodeMath(formulas[+i] ?? "")),
        );
      case "strong":
        return chalk.bold(content);
      case "emphasis":
        return chalk.italic(content);
      case "delete":
        return chalk.strikethrough(content);
      case "inlineCode":
        return chalk.underline(content);
      case "break":
        return "\n";
      case "image":
        return n.alt || "Image";
      case "link":
        return content === n.url ? content : content + " (" + n.url + ")";
      default:
        return content;
    }
  };
  function block(n: Nodes, space: number, depth = 0): string[] {
    if (depth > 24) return split(inline(n), space);
    if (space < 7) return split(inline(n), Math.max(5, space));
    const nested = (items: Nodes[], available = space) =>
      items.flatMap((x) => block(x, available, depth + 1));
    switch (n.type) {
      case "heading":
        return split(chalk.bold.underline(inline(n)), space);
      case "thematicBreak":
        return ["─".repeat(space)];
      case "blockquote":
        return nested(n.children, space - 2).map((l) => "│ " + l);
      case "list":
        return n.children.flatMap((item, i) => {
          const bullet = n.ordered
            ? (n.start ?? 1) + i + ". "
            : item.checked != null
              ? item.checked
                ? "✓ "
                : "□ "
              : "• ";
          const indent = Math.min(bullet.length, Math.max(0, space - 9));
          return nested(item.children, space - indent).map(
            (l, j) => (j ? " ".repeat(indent) : bullet) + l,
          );
        });
      case "code": {
        let code = n.value;
        if (n.lang && code.length < 40000)
          try {
            code = highlight(code, {
              language: n.lang,
              ignoreIllegals: true,
              theme: {
                keyword: chalk.bold,
                string: chalk.italic,
                number: chalk.underline,
                comment: chalk.dim,
                title: chalk.bold,
              },
            });
          } catch {
            /* plain text for unknown fences */
          }
        return [
          chalk.bold("┌ " + (n.lang || "code").slice(0, space - 3)),
          ...code
            .split("\n")
            .flatMap((s) => split(s, space - 2).map((l) => "│ " + l)),
          "└" + "─".repeat(space - 1),
        ];
      }
      case "table": {
        const rows = n.children.map((r) =>
          r.children.map((c) => inline(c).trim()),
        );
        const count = Math.max(...rows.map((r) => r.length));
        if (rows.length === 1) return split(rows[0].join(" │ "), space);
        if (count * 10 - 3 > space)
          return rows
            .slice(1)
            .flatMap((r, i) => [
              chalk.bold("Row " + (i + 1)),
              ...Array.from({ length: count }, (_, j) =>
                split(
                  (rows[0][j] || "Column " + (j + 1)) + " · " + (r[j] ?? ""),
                  space,
                ),
              ).flat(),
            ]);
        const widths = Array<number>(count).fill(6);
        const ideal = widths.map((_, i) =>
          Math.max(...rows.map((r) => width(r[i] ?? ""))),
        );
        for (let left = space - (count - 1) * 3 - 6 * count; left > 0; left--) {
          const need = ideal.map((x, i) => x - widths[i]);
          const j = need.indexOf(Math.max(...need));
          if (need[j] <= 0) break;
          widths[j]++;
        }
        return rows.flatMap((r, i) => {
          const cells = widths.map((x, j) => split(r[j] ?? "", x));
          const lines = Array.from(
            { length: Math.max(...cells.map((c) => c.length)) },
            (_, k) =>
              cells
                .map((c, j) => {
                  const s = c[k] ?? "",
                    gap = Math.max(0, widths[j] - width(s)),
                    pad =
                      n.align?.[j] === "right"
                        ? gap
                        : n.align?.[j] === "center"
                          ? Math.floor(gap / 2)
                          : 0;
                  return " ".repeat(pad) + s + " ".repeat(gap - pad);
                })
                .join(" │ "),
          );
          return i
            ? lines
            : [
                ...lines.map((l) => chalk.bold(l)),
                widths.map((x) => "─".repeat(x)).join("─┼─"),
              ];
        });
      }
      default:
        return split(inline(n), space);
    }
  }
  try {
    const tree = md.parse(mask(source, formulas));
    const lines = tree.children
      .flatMap((n, i) => [...(i ? [""] : []), ...block(n, w)])
      .flatMap((l) => (width(l) > w ? split(l, w) : [l]));
    return { lines, formulas };
  } catch {
    return { lines: split(source, w), formulas };
  }
}
export function stablePrefix(s: string) {
  s = s.replace(/\[\[(?:activity|lab):[^\n]*$/, "");
  const end = s.lastIndexOf("\n");
  const tail = s.slice(end + 1);
  // Stream complete words only in plain prose. Hold markup until its line closes.
  const lastSpace = tail.lastIndexOf(" ");
  const markup = tail.search(/[\\$*_[\]~\x60|<>#]/);
  const cutoff =
    markup < 0 ? lastSpace : Math.min(lastSpace, tail.lastIndexOf(" ", markup));
  const partial = cutoff > 0 && !/^\s*(?:[-+]|\d+\.)\s/.test(tail);
  let visible = partial
    ? s.slice(0, end + 1 + cutoff)
    : s.slice(0, Math.max(end, 0));
  for (const [open, close] of [
    ["$$", "$$"],
    ["\\[", "\\]"],
    ["\\(", "\\)"],
  ]) {
    const unclosed =
      open === close
        ? visible.split(open).length % 2 === 0
        : visible.lastIndexOf(open) > visible.lastIndexOf(close);
    if (unclosed) visible = visible.slice(0, visible.lastIndexOf(open));
  }
  return visible.replace(/(?:^|\n)\|[^\n]*$/, "");
}
