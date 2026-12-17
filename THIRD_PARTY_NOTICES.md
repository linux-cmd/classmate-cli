# Third-party notices

The MIT license in this repository covers original ClassMate source only.

The standard build downloads a separate, unmodified [Sign in with ChatGPT DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit/tree/0a36fefeb913055c8c7a1a29b63d82b96b2e841a) checkout. Copyright 2026 OpenAI. Its [Noncommercial License v1.0](https://github.com/openai/sign-in-with-chatgpt-devkit/blob/0a36fefeb913055c8c7a1a29b63d82b96b2e841a/LICENSE) restricts use, including development, testing and distribution, to noncommercial purposes. Read it before building. Commercial use of that work requires separate permission. Its license and third-party notices remain in .sdk. No OpenAI code or logos are included in this Git repository.

npm dependencies retain their own terms and notices under node_modules. See package-lock.json for the exact inventory. Direct integrations include Ink, React, wrap-ansi, open, Zod, jose, proper-lockfile, ts-fsrs, KaTeX, Plotly.js and @napi-rs/keyring. The OpenAI Node SDK is Apache-2.0. Keep upstream notices when redistributing dependencies.

Additional v0.2 integrations include [parse5](https://github.com/inikulin/parse5) (MIT), [ipaddr.js](https://github.com/whitequark/ipaddr.js) (MIT) and [simple-statistics](https://github.com/simple-statistics/simple-statistics) (ISC). The built-in flight teaching note refers to [NASA Glenn, What is Lift?](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/what-is-lift/). Documentation screenshots were captured with xterm.js and Playwright. Those capture tools are not runtime dependencies.

Ollama, MarkItDown, Tesseract and system speech tools are separately installed programs. No Piper, SearXNG, model weights, voice assets, OpenCode or Codex source is bundled.

## 0.3 additions

The terminal uses [unified](https://github.com/unifiedjs/unified), [remark-parse](https://github.com/remarkjs/remark), [remark-gfm](https://github.com/remarkjs/remark-gfm), mdast types, Chalk and string-width under MIT terms, plus cli-highlight under ISC. Local calculation uses [Fraction.js](https://github.com/rawify/Fraction.js) under MIT. Browser bundles use [CodeMirror and its Python language package](https://github.com/codemirror/dev), [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) and [esbuild](https://github.com/evanw/esbuild) under MIT. Browser tests use playwright-core under Apache-2.0. Keep the upstream licenses and bundled legal notices with redistributed artifacts.

The optional setup downloads [Pyodide](https://github.com/pyodide/pyodide) 314.0.8 (MPL-2.0), including its separately licensed CPython runtime, and wheels for [SymPy](https://github.com/sympy/sympy) 1.14.0 and [mpmath](https://github.com/mpmath/mpmath) 1.4.1 (BSD). Their respective distribution licenses apply. These assets remain outside Git. No third-party speech engine, GPL Piper code or model weights are redistributed.

## Optional Live Tutor dependencies

Installed locally on explicit request. No model weights, voices or CUDA libraries are distributed in this repository. Review the terms for your intended use, including the voice assets. Model revisions and SHA-256 pins are in [voice/assets.py](voice/assets.py).

- [RealtimeTTS](https://github.com/KoljaB/RealtimeTTS) 0.8.10 and [realtimetts-qwen-native](https://github.com/KoljaB/realtimetts-qwen-native) 0.2.0 (MIT), with [qwentts.cpp](https://github.com/KoljaB/qwentts.cpp). NVIDIA runtime components retain their own licenses.
- [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) 12Hz 0.6B CustomVoice, [Q8_0 GGUF conversion and tokenizer](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF) (Apache-2.0).
- [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx) 0.6.1 (MIT), [v1.0 int8 model and voice bank](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0), [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0). Phonemizer and eSpeak NG components retain GPL terms. Keep optional binaries separate.
- [RealtimeSTT](https://github.com/KoljaB/RealtimeSTT) 1.2.0 and [stream2sentence](https://github.com/KoljaB/stream2sentence) 1.2.1 (Apache-2.0). [faster-whisper](https://github.com/SYSTRAN/faster-whisper) 1.2.1, [base.en conversion](https://huggingface.co/Systran/faster-whisper-base.en) and [Silero VAD](https://github.com/snakers4/silero-vad) (MIT).
- python-sounddevice 0.5.3 (MIT) and psutil 7.2.2 (BSD). [Voicebox API](https://github.com/jamiepine/voicebox/blob/v0.5.0/docs/openapi.json) is an optional external interface. No Voicebox code is bundled.
- [Python-SoXR](https://github.com/dofuuz/python-soxr) 1.0.0 and libsoxr (LGPL-2.1-or-later) provide optional streaming rate conversion via a separately installed wheel.

## Connected Learning

Calendar parsing and serialization use [ical.js 2.2.1](https://github.com/kewisch/ical.js/tree/v2.2.1) under MPL-2.0. The linked source and the unmodified package under node_modules/ical.js include the covered source. Time-zone conversion uses [Temporal polyfill 0.5.1](https://github.com/js-temporal/temporal-polyfill) under ISC. No Canvas server code is incorporated.

The Windows package is for noncommercial purposes only. It contains the pinned, unmodified compiled local DevKit with its LICENSE and THIRD_PARTY_NOTICES.md under .sdk. The official Node.js v26.13.1 Windows x64 executable retains its own terms in NODE-LICENSE. See NOTICES.txt, YOGA-LICENSE, individual dependency notices under node_modules and [NSIS licensing](https://nsis.sourceforge.io/License). The installer uses zlib compression. No speech models, CUDA wheels, separate Python installation or personal data are bundled.
