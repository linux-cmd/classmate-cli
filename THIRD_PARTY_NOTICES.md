# Third-party notices

The MIT license in this repository covers original ClassMate source only.

The standard build downloads a separate, unmodified [Sign in with ChatGPT DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit/tree/0a36fefeb913055c8c7a1a29b63d82b96b2e841a) checkout. Copyright 2026 OpenAI. Its [Noncommercial License v1.0](https://github.com/openai/sign-in-with-chatgpt-devkit/blob/0a36fefeb913055c8c7a1a29b63d82b96b2e841a/LICENSE) restricts use, including development, testing and distribution, to noncommercial purposes. Read it before building. Commercial use of that work requires separate permission. Its license and third-party notices remain in .sdk. No OpenAI code or logos are included in this Git repository.

npm dependencies retain their own terms and notices under node_modules. See package-lock.json for the exact inventory. Direct integrations include Ink, React, wrap-ansi, open, Zod, jose, proper-lockfile, ts-fsrs, KaTeX, Plotly.js and @napi-rs/keyring. The OpenAI Node SDK is Apache-2.0. Keep upstream notices when redistributing dependencies.

Additional v0.2 integrations include [parse5](https://github.com/inikulin/parse5) (MIT), [ipaddr.js](https://github.com/whitequark/ipaddr.js) (MIT) and [simple-statistics](https://github.com/simple-statistics/simple-statistics) (ISC). The built-in flight teaching note refers to [NASA Glenn, What is Lift?](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/what-is-lift/). Documentation screenshots were captured with xterm.js and Playwright. Those capture tools are not runtime dependencies.

Ollama, MarkItDown, Tesseract and system speech tools are separately installed programs. No Piper, SearXNG, model weights, voice assets, OpenCode or Codex source is bundled.

## 0.3 additions

The terminal uses [unified](https://github.com/unifiedjs/unified), [remark-parse](https://github.com/remarkjs/remark), [remark-gfm](https://github.com/remarkjs/remark-gfm), mdast types, Chalk and string-width under MIT terms, plus cli-highlight under ISC. Local calculation uses [Fraction.js](https://github.com/rawify/Fraction.js) under MIT. Browser bundles use [CodeMirror and its Python language package](https://github.com/codemirror/dev), [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) and [esbuild](https://github.com/evanw/esbuild) under MIT. Browser tests use playwright-core under Apache-2.0. Keep the upstream licenses and bundled legal notices with redistributed artifacts.

The optional setup downloads [Pyodide](https://github.com/pyodide/pyodide) 314.0.8 (MPL-2.0), including its separately licensed CPython runtime, and wheels for [SymPy](https://github.com/sympy/sympy) 1.14.0 and [mpmath](https://github.com/mpmath/mpmath) 1.4.1 (BSD). Their respective distribution licenses apply. These assets remain outside Git. No third-party speech engine, GPL Piper code or model weights are redistributed.
