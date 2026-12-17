import test from "node:test";
import assert from "node:assert/strict";
import width from "string-width";
import { stripVTControlCharacters as strip } from "node:util";
import { formatContent, stablePrefix, unicodeMath } from "../dist/format.js";
const sample =
  String.raw`## Rate of change
**Bold** and *italics* with $x^2+\alpha_1$.

- Parent
  - Child 漢字 🧠

> Focus

---

| Measure | Formula | Long observation with Unicode |
| --- | ---: | --- |
| Area | $\frac{1}{2}$ | A triangle with a very long description |

\[\int_0^1 x^2\,dx=\frac{1}{3}\]
$\begin{pmatrix}1&2\\3&4\end{pmatrix}$
` + '\n```python\nif True:\n    print("ok")\n```';
for (const cols of [24, 38, 54, 78, 120])
  test("Markdown, TeX, tables and code fit " + cols, () => {
    const { lines, formulas } = formatContent(sample, cols);
    for (const l of lines) assert.ok(width(l) <= cols, strip(l));
    const s = strip(lines.join("\n"));
    assert.match(s, /x²[^]*α₁/);
    assert.match(s, /∫/);
    assert.match(s, /1, 2 ; 3, 4/);
    assert.match(s, /│     print/);
    assert.match(s, /• Child/);
    assert.doesNotMatch(s, /\*\*|\$|\\frac|##/);
    assert.equal(formulas.length, 4);
  });
test("stream buffers partial Markdown and TeX and preserves long code", () => {
  assert.equal(stablePrefix("Ready\n**part"), "Ready");
  assert.doesNotMatch(stablePrefix("Ready\n$$\n\\frac{a}{b}\n"), /frac/);
  assert.equal(unicodeMath("f'(x)"), "f′(x)");
  const s = formatContent("paragraph\n\n".repeat(500) + "Last line", 42);
  assert.equal(s.lines.at(-1), "Last line");
});

test("plain streaming, metadata suppression and narrow table headers", () => {
  assert.equal(stablePrefix("Plain prose is arriv"), "Plain prose is");
  assert.equal(stablePrefix("**part"), "");
  const text = formatContent(
    "Hello\n[[activity:{}]]\n\n|One|Two|Three|\n|---|---|---|",
    24,
  ).lines.join("\n");
  assert.match(text, /Three/);
  assert.doesNotMatch(text, /activity/);
});
