import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import katex from "katex";
import cytoscape from "cytoscape";
import { z } from "zod";
import { expression, evaluate, calculate } from "../src/math";
import { models, simulate, experiments, exercises } from "../src/activities";
import { lessons } from "./work";
const $ = (id: string) => document.getElementById(id)!;

const valueField = (id: string) =>
  document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
const nodeSchema = z.object({
  id: z.string(),
  course: z.number(),
  unit: z.number(),
  title: z.string(),
  objective: z.string(),
  subject: z.string(),
  status: z.string(),
  count: z.number(),
  next: z.boolean(),
  requires: z.array(z.string()),
});
const data = z
  .object({
    ticket: z.string(),
    available: z.boolean(),
    canSelect: z.boolean(),
    nodes: z.array(nodeSchema),
    mode: z.enum(["simulation", "math", "python", "graph"]),
    id: z.string().optional(),
    input: z.string().optional(),
    code: z.string().optional(),
  })
  .parse(JSON.parse($("data").textContent!));
const main = document.querySelector("main")!;
function text(id: string, msg: string) {
  $(id).textContent = msg;
}
let job: Worker | undefined, timer: number | undefined;
function stop() {
  if (job) job.terminate();
  job = undefined;
  clearTimeout(timer);
}
async function post(path: string, body = "") {
  const r = await fetch(path, {
    method: "POST",
    headers: { "X-ClassMate": data.ticket },
    body,
  });
  if (!r.ok) throw Error("Session expired");
  return r.text();
}
$("close").onclick = async () => {
  stop();
  await post("close").catch(() => {});
  main.textContent = "Session closed. Return to ClassMate.";
  window.close();
};
let last = 0;
function touch() {
  if (Date.now() - last > 30000) {
    last = Date.now();
    void post("touch").catch(() => {
      document.title = "Expired · ClassMate";
    });
  }
}
for (const event of ["pointerdown", "keydown"])
  document.addEventListener(event, touch);
const graph = (lines: object[], x: string, y: string, equal = false) =>
  Plotly.react(
    "graph",
    lines,
    {
      colorway: ["#f9f9fa", "#91a9cb"],
      paper_bgcolor: "#101113",
      plot_bgcolor: "#101113",
      font: { color: "#c9cbd1" },
      margin: { t: 30, b: 65 },
      xaxis: { title: { text: x }, gridcolor: "#333539" },
      yaxis: {
        title: { text: y },
        gridcolor: "#333539",
        ...(equal ? { scaleanchor: "x" } : {}),
      },
    },
    { responsive: true, displaylogo: false },
  );
const plot = (x: number[], y: number[], name: string) => ({
  x,
  y,
  name,
  mode: "lines",
  connectgaps: false,
});
function mathOrPython(program: boolean) {
  const task = program ? lessons[z.enum(exercises).parse(data.id)] : undefined;
  const original = data.code ?? task?.starter ?? data.input ?? "";
  main.innerHTML = program
    ? '<h1>Programming Studio</h1><p id="goal"></p><small>Python subset · Use values, numeric assignments, lists, indexing, arithmetic, sum, len, abs, min, max, round, sqrt, sorted and print. Assign your result to answer.</small><div id="editor"></div>'
    : '<h1>Mathematics Studio</h1><p>Real x · rational numbers, pi, + − * / ^, sin, cos, exp, log, sqrt. Solve treats your expression as equal to zero. For matrices use [[1,2],[3,4]].</p><nav><input type="text" id="input" aria-label="Expression" maxlength="300"><select id="action" aria-label="Operation">' +
      [
        "simplify",
        "solve",
        "derivative",
        "integral",
        "factor",
        "expand",
        "limit",
        "approximate",
        "determinant",
      ]
        .map((a) => "<option>" + a + "</option>")
        .join("") +
      '</select><label id="pointLabel" hidden>At x <input id="point" type=number min="-100" max="100" value=0></label></nav>';
  main.innerHTML +=
    '<nav><button id="run">Run</button><button id="stop">Stop</button><button id="reset">Reset</button><button id="clear">Clear</button><button id="save">Save to notes</button><button id="hint">Hint</button></nav><p id="msg"></p><section><div id="notation"></div><pre id="output">Ready.</pre></section><div id="graph"></div>';
  let editor: EditorView;
  if (task) {
    text(
      "goal",
      task.goal +
        "   Tests: " +
        task.tests.map(([v, a]) => "[" + v + "] → " + a).join(" · "),
    );
    editor = new EditorView({
      doc: original,
      parent: $("editor"),
      extensions: [
        basicSetup,
        python(),
        EditorView.theme(
          {
            "&": { backgroundColor: "#17181b", color: "#f3f3f4" },
            ".cm-gutters": { background: "#242529", color: "#ccc" },
            ".cm-content": { caretColor: "white" },
          },
          { dark: true },
        ),
      ],
    });
    $("graph").hidden = true;
  } else {
    valueField("input").value = original;
    $("action").onchange = () => {
      $("pointLabel").hidden = valueField("action").value !== "limit";
    };
    $("hint").hidden = true;
  }
  const source = () =>
    program ? editor.state.doc.toString() : valueField("input").value;
  if (!data.available)
    text(
      "msg",
      "For Pyodide and SymPy run npm run setup:studio in the checkout and reopen. Polynomial simplification, derivatives and graphing work offline.",
    );
  $("hint").onclick = () => text("msg", task?.hint ?? "");
  $("save").onclick = async () => {
    try {
      const value = program
        ? source()
        : source() +
          " · " +
          valueField("action").value +
          "\n" +
          $("output").textContent;
      text("msg", await post("save", value));
    } catch {
      text("msg", "Save failed. Check length and session.");
    }
  };
  $("stop").onclick = () => {
    stop();
    text("output", "Stopped.");
  };
  $("clear").onclick = () => {
    stop();
    text("output", "");
    text("notation", "");
    if (!program) Plotly.purge("graph");
  };
  if (!program)
    for (const id of ["action", "input", "point"])
      $(id).addEventListener("input", () => $("clear").click());
  $("reset").onclick = () => {
    $("clear").click();
    if (program)
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: original },
      });
    else valueField("input").value = original;
  };
  $("run").onclick = () => {
    stop();
    text("output", "Running locally…");
    text("notation", "");
    if (!program) Plotly.purge("graph");
    try {
      const input = source(),
        action = program ? "" : valueField("action").value;
      if (!program) {
        if (action !== "determinant") {
          const n = expression(input);
          const xs = Array.from({ length: 601 }, (_, i) => i / 30 - 10);
          const ys = xs.map((x) => evaluate(n, x));
          if (ys.some(Number.isFinite))
            graph(
              [
                plot(
                  xs,
                  ys.map((y) => (Number.isFinite(y) ? y : NaN)),
                  "Original",
                ),
              ],
              "x",
              "f(x)",
            );
        } else text("graph", "");
        if (!data.available) {
          if (!["derivative", "simplify", "expand"].includes(action))
            throw Error(
              "Install the optional SymPy runtime for this operation.",
            );
          text(
            "output",
            "Exact polynomial · " +
              calculate((action === "derivative" ? "diff " : "") + input),
          );
          return;
        }
      }
      if (!data.available) throw Error("Pyodide setup required.");
      const worker = new Worker("worker.js", { type: "module" });
      job = worker;
      timer = setTimeout(() => {
        stop();
        text("output", "Time limit reached.");
      }, 25000);
      worker.onerror = () => {
        stop();
        text("output", "Worker unavailable. Check local runtime assets.");
      };
      worker.onmessage = ({ data: r }) => {
        if (worker !== job) return;
        stop();
        const parsed = z
          .object({
            ok: z.boolean(),
            result: z.string().max(8000),
            input: z.string().optional(),
            tex: z.string().optional(),
            domain: z.string().optional(),
          })
          .strict()
          .safeParse(r);
        if (!parsed.success) {
          text("output", "Invalid worker result");
          return;
        }
        text(
          "output",
          (r.ok
            ? program
              ? "Local Python exercise\n"
              : "SymPy · input domain " + r.domain + "\n"
            : "Check input · ") +
            r.result +
            (r.ok && action === "integral"
              ? "   + constant on each valid interval"
              : ""),
        );
        if (r.ok && r.tex)
          katex.render(
            r.input + "\\quad\\longrightarrow\\quad " + r.tex,
            $("notation"),
            {
              trust: false,
              maxSize: 12,
              maxExpand: 200,
              throwOnError: false,
              displayMode: true,
            },
          );
      };
      worker.postMessage(
        program
          ? { mode: "python", id: data.id, code: input }
          : {
              mode: "math",
              input,
              action,
              point: Number(valueField("point").value),
            },
      );
    } catch (e) {
      stop();
      text("output", String(e));
    }
  };
}
function simulation() {
  const id = z.enum(experiments).parse(data.id);
  const model = models[id];
  main.innerHTML =
    '<h1 id="title"></h1><p id="goal"></p><section><strong id="eq"></strong><nav id="controls"></nav></section><nav><button id="save">Save observation</button><button id="compare">Pin comparison</button><button id="reset">Reset</button><button id="play">Play</button><select id="speed" aria-label="Speed"><option>1</option><option>2</option><option>4</option></select></nav><div id="graph"></div>';
  text("title", id[0].toUpperCase() + id.slice(1) + " · Simulation Studio");
  text("goal", model.goal);
  text("eq", model.equation);
  let baseline: ReturnType<typeof plot> | undefined,
    progress = 201,
    playing = false;
  const controls = model.controls.map(([title, min, max, step, initial]) => {
    const label = document.createElement("label"),
      slider = document.createElement("input"),
      value = document.createElement("b");
    Object.assign(slider, { type: "range", min, max, step, value: initial });
    label.append(title + "  ", value, slider);
    $("controls").append(label);
    slider.oninput = () => {
      progress = 201;
      draw();
    };
    return { slider, value, initial };
  });
  function draw() {
    const [a, b] = controls.map(({ slider, value }) =>
      Number((value.textContent = slider.value)),
    );
    const { x, y } = simulate(id, a, b),
      end = Math.ceil((progress * x.length) / 201);
    graph(
      [
        plot(x.slice(0, end), y.slice(0, end), "Current"),
        ...(baseline ? [baseline] : []),
      ],
      ...model.axes,
      id === "orbit",
    );
  }
  $("save").onclick = async () => {
    try {
      text(
        "save",
        await post(
          "save",
          id +
            " · " +
            model.goal +
            "\n" +
            model.equation +
            "\n" +
            controls
              .map(
                ({ slider }, i) => model.controls[i][0] + " = " + slider.value,
              )
              .join(", "),
        ),
      );
    } catch {
      text("save", "Save failed");
    }
  };
  $("compare").onclick = () => {
    const { x, y } = simulate(
      id,
      Number(controls[0].slider.value),
      Number(controls[1].slider.value),
    );
    baseline = plot(x, y, "Pinned");
    draw();
  };
  $("reset").onclick = () => {
    baseline = undefined;
    progress = 201;
    playing = false;
    text("play", "Play");
    controls.forEach((c) => (c.slider.value = String(c.initial)));
    draw();
  };
  $("play").onclick = () => {
    if (progress >= 201) progress = 1;
    playing = !playing;
    text("play", playing ? "Pause" : "Resume");
  };
  setInterval(() => {
    if (playing && main.contains($("play"))) {
      progress += Number(valueField("speed").value) * 3;
      draw();
      if (progress >= 201) {
        playing = false;
        text("play", "Play");
      }
    }
  }, 90);
  draw();
}
function explorer() {
  main.innerHTML =
    '<h1>Knowledge Explorer</h1><nav><input id="filter" type="text" placeholder="Find a concept"><button id="weak">Weak only</button><button id="all">Show all</button></nav><div id="graph"></div><section id="details"></section>';
  const cy = cytoscape({
    container: $("graph"),
    elements: data.nodes.flatMap((n) => [
      { data: { ...n, label: n.title + "\n" + n.status } },
      ...n.requires.map((source) => ({ data: { source, target: n.id } })),
    ]),
    layout: { name: "breadthfirst", directed: true, spacingFactor: 1.3 },
    style: [
      {
        selector: "node",
        style: {
          "background-color": "#ddd",
          color: "#eee",
          "font-size": 11,
          "text-wrap": "wrap",
          "text-max-width": "140px",
          label: "data(label)",
          "text-margin-y": -5,
        },
      },
      { selector: "node:selected", style: { "background-color": "#88bbff" } },
      {
        selector: "edge",
        style: {
          "line-color": "#717780",
          "curve-style": "bezier",
          "target-arrow-shape": "triangle",
        },
      },
    ],
  });
  function select(n: z.infer<typeof nodeSchema>) {
    text(
      "details",
      n.subject +
        " · " +
        n.title +
        " · " +
        n.status +
        " · " +
        n.count +
        " evidence records. " +
        n.objective +
        "   In ClassMate: /resume " +
        n.course +
        " then /lesson " +
        n.unit +
        " or /review. Estimates are uncalibrated.",
    );
    if (data.canSelect) {
      const btn = document.createElement("button");
      btn.textContent = "Send to terminal";
      btn.onclick = async () => {
        try {
          const res = await fetch("select", {
            method: "POST",
            headers: { "X-ClassMate": data.ticket, "X-Concept": n.id },
          });
          if (!res.ok) throw Error();
          btn.textContent = await res.text();
        } catch {
          btn.textContent = "Selection unavailable";
        }
      };
      $("details").append(document.createElement("br"), btn);
    }
  }
  cy.on("tap", "node", (e) => select(e.target.data()));
  select(data.nodes.find((n) => n.next) ?? data.nodes[0]);
  function filter(weak = false) {
    cy.nodes().forEach(
      (n) =>
        void n.style(
          "display",
          (!weak || n.data("status") === "Review needed") &&
            n
              .data("title")
              .toLowerCase()
              .includes(valueField("filter").value.toLowerCase())
            ? "element"
            : "none",
        ),
    );
    cy.fit(cy.nodes(":visible"), 40);
  }
  $("filter").oninput = () => filter();
  $("weak").onclick = () => filter(true);
  $("all").onclick = () => {
    valueField("filter").value = "";
    filter();
  };
}
if (data.mode === "graph") explorer();
else if (data.mode === "simulation") simulation();
else mathOrPython(data.mode === "python");
