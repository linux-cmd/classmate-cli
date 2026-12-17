# 0.3.1 · Live Tutor validation

Baseline aee4cb6 passed build, check and all 45 tests. Python 3.12 isolated speech environment. Audio verification restricted to memory, no microphone or speaker use. Verified Qwen CustomVoice Q8 and Kokoro int8 audio before end of a paced stream, Whisper keyword loopback and pause/cancel. Live momentum turn completed via ChatGPT and Kokoro. Device tests excluded. Final checks pending.

# ClassMate CLI 0.3.0-preview.1 · Interactive Learning

**Preview.** Start from main with Node 26. Run `npm run install:local`, then `classmate`. Optional local Python and SymPy assets require `npm run setup:studio` and reopening the studio. Use a disposable CLASSMATE_HOME for all validation.

## Release evidence

- Baseline e86f2ab passed build, check and all 27 tests. Terminal renderer checkpoint 17a4b61, studio checkpoint 709df46 and release code 063de4f are on main.
- On Windows, clean install/link, installed launcher, build, strict TypeScript for host and browser, Oxlint, **45 automated tests** and npm audit passed. The [release code matrix](https://github.com/linux-cmd/classmate-cli/actions/runs/49937492885) passed on Windows, Ubuntu and macOS. CI uses fixtures for providers.
- Windows Terminal reported 120 columns, 122 lines and maximum line width 116 for a mixed rendering fixture containing a real Ollama calculus response, a table, Python, CJK characters, a matrix and nested lists. This is a width measurement, not a manual inspection of every glyph. Ink tests cover live resizing, scrolling through the final line, returning to a saved lesson and menu-driven offline statistics. The README terminal frames use Ink and xterm.js with disposable data. Browser captures come from headless Chrome.
- Local Chrome and the [Ubuntu Chrome job](https://github.com/linux-cmd/classmate-cli/actions/runs/49937508726/job/153916724192) passed all five scenarios in `npm run test:studio`. The mathematics checks include two real quadratic roots, differentiation, a two-sided limit, integration, a determinant, exact fractions, a canceled denominator and zero division. CodeMirror tested both statistics cases, note saving, restricted syntax, import, host and network rejection, output limits, Stop and malformed messages. Simulations tested changes and reset for projectile and sampling models. A fusion fixture exercised the real graph and selection handoff.
- A mock timed AP Statistics exam resumed from ten generated questions and again after fifty responses. It preserved the flag, edit history and deadline, graded 100 answers, repeated submission without additional XP and restored the encrypted backup. No live 100-question request was made.
- Schema 2 is unchanged. An encrypted round trip from a **copy** of the previous test database preserved one course, two assessments, six attempts, five cards and one chat. Restore tests also cover prior exports, migrations and rollback. Use this version for new assessment types. Keep a pre-upgrade backup for downgrades.
- The saved official ChatGPT connection passed the sharing check and a minimal live inference. No fresh login, revocation or quota exhaustion was attempted. Local Ollama supplied the rendering sample. AI explanations can contain errors, including one corrected by the model in that sample. Only supported local results receive deterministic labels. No live SearXNG instance was configured.
- Windows enumerated two installed voices and the synthesis process completed. No microphone was activated. Recognition, transcript accuracy, audible playback and device interruption remain unverified.

## Remaining work before stable release

1. Exercise dictation, cancel, transcript correction and spoken follow-ups on Windows hardware. Capture uses the default device. Other platforms have text input and optional OS playback. No Whisper or Piper download is required.
2. Keep the Python AST restriction. The worker limits time and output but cannot enforce a hard memory quota. Exercise checks are visible practice feedback. Only saved work persists, and studio visits earn no mastery. General execution and arbitrary package installation are disabled.
3. Broaden symbolic verification beyond rational polynomials. Check domains and numerical plots independently. Verify unusual terminal fonts, complex TeX, ambiguous Markdown and long uninterrupted streams manually. Unsupported notation retains a KaTeX action. One-shot output waits for completion.
4. Broader device, OCR and live search coverage, continuous voice, sync and standalone executables remain future work.

## Historical 0.2.0 checks

- Started from clean main 9dd7485 on Windows with 11 baseline tests passing. Retained Node, TypeScript, React, Ink, SQLite, Zod, ts-fsrs, the pinned DevKit and Ollama.
- The npm run install:local workflow, linked classmate command, live Ollama response, saved ChatGPT model discovery, local build, TypeScript, Oxlint and 27 tests passed. The [release code matrix](https://github.com/linux-cmd/classmate-cli/actions/runs/49724074653) passed on all three platforms. [Platform CI](https://github.com/linux-cmd/classmate-cli/actions/workflows/ci.yml) covers Windows, macOS and Linux. The interactive installed launcher was exercised on Windows. Test screenshots use disposable sample records.
- Created a database with the previous build, migrated a copy, then found the original note through FTS. Tests cover migration rollback, repeated open, plaintext and encrypted restore, tamper rejection, invalid metadata and menu passphrase masking. No destructive tests on learner data.
- Live ChatGPT verification used the existing authorized connection. Sharing and inference succeeded. A seven-position AP Statistics course and two three-question exam batches were generated. The first short test oversampled distributions. The updated sampler selected positions 1, 4 and 7, covering distributions, relationships and experiments. Answers entered for testing produced topic reports and remediation. These are software exercises, not student performance or AP predictions.
- NASA Glenn HTML was imported directly and a separate live flight explanation correctly described the forces in steady, level flight and rejected equal transit time. Search and synthesis tests use fixtures. No live SearXNG server was available.
- Generated PDF, DOCX, PPTX and XLSX fixtures converted using MarkItDown 0.1.10 with all four matching the search term. Tests import text, Markdown, CSV, TSV, VTT, SRT and HTML. Headless Chrome confirmed slider-driven graph changes in all six templates, prerequisite navigation and escaped document text.
- Automated tests use mock providers for fusion diagnostics, AP assessment persistence, interruption and scoring, consent lifecycle, simulated limit and explicit switch. The original connection was preserved. Refresh expiry, revocation and real usage exhaustion were not forced.
