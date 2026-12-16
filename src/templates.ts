import { z } from "zod";
export const kinds = [
  "quadratic",
  "sine",
  "normal",
  "histogram",
  "circle",
  "oscillator",
] as const;
export const template = z
  .object({
    kind: z.enum([...kinds, "knowledge", "document"]),
    values: z.array(z.number().min(-1e6).max(1e6)).max(500).optional(),
    nodes: z
      .array(
        z.object({
          concept: z.string().max(300),
          requires: z.array(z.number().int().positive().max(16)).max(16),
        }),
      )
      .max(16)
      .optional(),
    text: z.string().max(100000).optional(),
  })
  .strict();
export type Template = z.infer<typeof template>;
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const presets = {
  quadratic: [
    "Quadratic functions",
    "Change the curvature of y = ax² + 2x + 1",
    "a",
    -3,
    3,
    0.1,
    1,
  ],
  sine: [
    "Periodic functions",
    "Change the angular frequency of sin(ωx)",
    "ω",
    0.1,
    5,
    0.1,
    1,
  ],
  normal: [
    "Normal distribution",
    "Observe the spread of a density centered at zero",
    "σ",
    0.25,
    3,
    0.05,
    1,
  ],
  histogram: [
    "Frequency histogram",
    "Explore bin width on a sample of observations",
    "Width",
    0.5,
    5,
    0.5,
    1,
  ],
  circle: [
    "Unit circle",
    "Move the point (cos θ, sin θ) around the unit circle",
    "Degrees",
    0,
    360,
    1,
    45,
  ],
  oscillator: [
    "Damped oscillation",
    "Adjust the decay rate of a spring displacement over time",
    "Decay",
    0,
    2,
    0.05,
    0.25,
  ],
} as const;
export function visual(raw: Template) {
  const spec = template.parse(raw);
  if (spec.kind === "document")
    return {
      html:
        '<h2>Material preview</h2><pre style="white-space:pre-wrap">' +
        escape(spec.text ?? "") +
        "</pre>",
      demo: "",
    };
  if (spec.kind === "knowledge") {
    const nodes = spec.nodes ?? [];
    return {
      html:
        "<h2>Prerequisite map</h2>" +
        nodes
          .map(
            (n, i) =>
              '<section id="u' +
              (i + 1) +
              '"><b>' +
              (i + 1) +
              " · " +
              escape(n.concept) +
              "</b><p>Depends on " +
              (n.requires
                .map(
                  (k) =>
                    '<a style="color:inherit" href="#u' +
                    k +
                    '">' +
                    k +
                    " " +
                    escape(nodes[k - 1]?.concept ?? "") +
                    "</a>",
                )
                .join(" · ") || "no previous unit") +
              "</p></section>",
          )
          .join(""),
      demo: "",
    };
  }
  const [title, description, label, min, max, step, initial] =
    presets[spec.kind];
  const html = `<h2>${title}</h2><p>${description}</p><label>${label} <input type=range min="${min}" max="${max}" step="${step}" value="${initial}"><output>${initial}</output></label><div id="graph"></div><script src="plot.js"></script><script src="demo.js"></script>`;
  const demo = `const kind=${JSON.stringify(spec.kind)},data=${JSON.stringify(spec.values ?? [1, 2, 2, 3, 4, 4, 4, 5, 6, 6, 7, 8, 9, 10, 10, 12, 15])},slider=document.querySelector('input')
function draw(){
const a=Number(slider.value)
document.querySelector('output').value=slider.value
const x=Array.from({length:401},(_,i)=>i/40-(kind==='oscillator'?0:5))
let traces=[],axis={},horizontal={}
if(kind==='histogram')traces=[{type:'histogram',x:data,xbins:{start:Math.min(...data),end:Math.max(...data)+a,size:Math.max(a,(Math.max(...data)-Math.min(...data))/500)}}]
else if(kind==='circle'){
const angle=a*Math.PI/180,t=x.map(v=>(v+5)*Math.PI/5)
traces=[{x:t.map(Math.cos),y:t.map(Math.sin)},{x:[0,Math.cos(angle),Math.cos(angle)],y:[0,Math.sin(angle),0],mode:'lines+markers'}]
axis={range:[-1.2,1.2],scaleanchor:'x'};horizontal={range:[-1.2,1.2]}
}else{
const fn={sine:v=>Math.sin(a*v),normal:v=>Math.exp(-.5*(v/a)**2)/(a*Math.sqrt(2*Math.PI)),oscillator:v=>Math.exp(-a*v)*Math.cos(4*v),quadratic:v=>a*v*v+2*v+1}[kind]
traces=[{x,y:x.map(fn),mode:'lines'}]
axis={range:kind==='quadratic'?[-35,35]:kind==='normal'?[0,1.7]:[-1.2,1.2]}}
const grid={gridcolor:'#3d4149',zerolinecolor:'#898c91'}
Plotly.react('graph',traces,{showlegend:false,colorway:['#f2f2f2','#99b3d0'],paper_bgcolor:'#18191c',plot_bgcolor:'#18191c',font:{color:'#ddd'},xaxis:{...grid,...horizontal},yaxis:{...grid,...axis}},{responsive:true,displaylogo:false})}
slider.oninput=draw;draw()`;
  return { html, demo };
}
