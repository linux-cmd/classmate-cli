# ClassMate CLI 0.4.0-preview.1 · Connected Learning

**Preview.** Release code 9c9ff7e. Starting revision 2eed69e passed build, check, 62 application tests, 11 audio tests and five browser studio scenarios. The first connected checkpoint c8c4aae passed 69 tests including the keyboard-only School → Planner → Live Tutor workflow.

## Release validation

- Windows local clean developer install and link, Node 26.13.1 build, both TypeScript checks, Oxlint and **75 application tests passed**. The installed launcher returned /school and /plan. The [release-code CI matrix](https://github.com/linux-cmd/classmate-cli/actions/runs/49979969612) passed on Windows, Ubuntu and macOS. The opt-in Chrome studio suite passed locally for math, Python statistics, projectile motion, sampling and graph exploration.
- [Windows packaging CI](https://github.com/linux-cmd/classmate-cli/actions/runs/49979982793) passed. Local and hosted tests used the isolated NSIS target, restricted PATH, temporary profiles, launcher invocation, same-version repair, note persistence and uninstall. Physical Windows host and hosted Windows runner both had development software installed. Neither is a pristine Windows image. Interactive registry, PATH registration and Start Menu behavior still require separate validation. The developer launcher was reinstalled locally.
- Final unsigned Windows x64 installer SHA-256 `42765bf372624a6e342bd99155622762f9b7f4aa364aa0ac9cc126b26d59abb7`. Verified that exact local package through isolated install, repair and removal. The official GitHub checker discovered stable and preview releases. Digest rejection and channel filtering also have fixture coverage.
- Schema 3 tested on a disposable database created with the baseline binary and a copied schema-2 fixture. Existing IDs, text, search and speech preference survived. Old logical exports remain supported. Planner backup round trip passed. Keep a pre-upgrade backup to downgrade. Existing ChatGPT authorization code and SDK pin are unchanged. No new live provider sign-in or model request was required.
- Canvas tests used synthetic responses and denial, cancellation, rate-limit, pagination, wrong-origin, wrong-user, status, grade opt-in, deadline refresh and cache preservation checks. The demo includes AP Statistics, AP Physics and computer science. No live institution or token was used. The [screenshots](README.md#connected-learning-preview) are real Ink frames rendered via xterm.js with fictional data.
- Planning checks include DST gaps, ambiguous times, all-day and recurring calendar events, UTC export, deadline changes, priorities, daily bounds, A/B days, lock conflicts, moving and skipping blocks. The planner estimates work. It cannot establish school submission status.
- Real loopback snapshot service tested with independent SQLite profiles, encryption, wrong keys, stale and simultaneous writers, divergent edits, aborted requests, tampering, recovery and device settings. No live SSH deployment or automatic merge. School cache and linked tasks are excluded. Ordinary Library files and learning records may themselves contain private information.
- All **11** audio regressions passed. Kokoro and Qwen generated audio before a paced stream finished, passed in-memory keyword transcription, pause, cancellation and turn replacement. Qwen took 43.574 s to report model readiness cold, then 157 ms from first phrase to PCM. A warm phrase took 156 ms. Kokoro cold first PCM was 2.760 s and warm phrase to PCM 703 ms. This points to model initialization as the slow stage. No microphone or physical speaker was used for 0.4. The preceding release's WASAPI result is historical.

## Open work

1. Validate an authorized institution's registered OAuth flow, renewal, actual scopes and Canvas variations. The UI accepts a grant provisioned in the OS keyring. It has no built-in OAuth broker. Public multi-user personal-token login is not supported. Refresh reads a bounded snapshot, with optional hourly checks. It does not mirror attachments, every schedule exception or instructor-only data.
2. Validate real remote tunnel operation, longer-term recurrence handling and planner load on a large profile. Course prerequisites feed recommendations through the existing next-unit logic. Assignment diagnostics are ephemeral generated checks. School-context conversations deliberately stay separate from ordinary chat history.
3. Verify interactive install, optional voice setup and a cross-version upgrade on a clean Windows image. No signing certificate, automatic update replacement or standalone macOS/Linux releases. The standalone browser companion excludes optional Pyodide and document parser setup. See [deployment](docs/installation.md), [school privacy](docs/canvas.md) and [snapshot recovery](docs/snapshots.md).

---

Historical handoff follows.

# ClassMate CLI 0.3.1-preview.2 · Playback hotfix

C02 WASAPI #36 rejected 24 kHz mono (-9997). Confirmed 48 kHz stereo chime and Qwen speech on the physical endpoint with the listener. No microphone access. The 35% chime wrote 28,800 stereo frames and the spoken test wrote 266,640, both with zero reported underruns. Qwen model readiness took 49.029 s cold. The first output write completed 344 ms after the first phrase. These are device and worker observations, not acoustic latency measurements.

Windows clean install/link, build, check, 62 application tests, 3 queue tests and 8 output tests passed. The installed launcher reported the companion and differentiated x². Streaming conversion tests used simulated devices with real SoXR for 44.1 and 48 kHz and a 24 kHz mono bypass. Real Qwen and Kokoro passed memory-only paced synthesis, synthetic transcription and paused interruption/replacement. The device picker and Test Speaker button have Ink fixture coverage. The hardware check used the production VoiceRuntime directly. No physical microphone, other headsets or non-Windows playback tested.

After upgrading, rerun npm run setup:voice -- --download for Python-SoXR. Existing verified models are reused. Select Output in Live Tutor to pin a named device. No schema or authentication change.

## Historical verification


# ClassMate CLI 0.3.1-preview.1 · Live Tutor & Stabilization

**Prerelease.** Tested code b62fc3e. Run `npm run install:local` and launch `classmate`. See the [voice setup and privacy guide](README.md#live-tutor-preview) and [actual Ink capture](docs/live-tutor.png). No SQLite schema change. Preserve the existing sign-in and use disposable CLASSMATE_HOME directories for testing.

## Validation

- Baseline aee4cb6 passed build, check and 45 tests. Windows final clean install and link, build, check, 60 application tests, 3 Python playback tests, installed launcher capabilities and differentiation passed. The [code matrix](https://github.com/linux-cmd/classmate-cli/actions/runs/49964021852) passed on Windows, macOS and Ubuntu. Local Chrome studio checks passed five scenarios. The optional studio job is skipped on push. CI uses fixtures and no physical devices.
- Windows Terminal ran the lesson fixture at 120 columns with 122 lines and maximum content width 116. Logical widths 60, 80, 100, 120 and 160 stayed within budget. These were renderer widths in one terminal, not five physical window sizes. Coverage includes calculus, AP equations, tables, grouped powers, fractions, matrices, piecewise expressions, nested lists, code, Unicode, incomplete streams, ANSI safety and Ink resize/scroll. Complex notation still benefits from KaTeX.
- Real ChatGPT requests used existing subscription authorization. No new login was necessary. Airplanes, momentum and AP Statistics turns persisted. For AP Statistics the first delta arrived at 2.034 s, first normalized phrase at 2.499 s, first Qwen PCM at 3.353 s, final text at 4.923 s and synthesis completed at 8.376 s. The momentum run with cold Kokoro produced PCM at 4.553 s after text finished at 3.762 s. The airplanes response began with a local source note, so its early audio cannot measure provider latency.
- Setup, doctor and both in-memory voice checks passed on Windows x64, Python 3.12.10, RTX 4070 SUPER 12 GB. Whisper recovered keywords from synthetic audio. Tests include stale turns, pause, cancellation, backpressure, device errors, provider limits and switching. Voicebox 0.5.0 interface tested against loopback fixtures only.

## Local speech measurements

Single runs with generated audio in memory. Cold time includes loading. Warm time starts at a speakable fragment. Both warm engines produced PCM before the deliberately paced input ended. Real-time factor is elapsed synthesis time divided by generated audio duration, excluding model initialization for the unpaced run.

| Measurement | Qwen CustomVoice Q8_0 | Kokoro v1.0 int8 |
|---|---:|---:|
| Cold first PCM | 45.605 s | 2.505 s |
| Warm first PCM | 157 ms | 609 ms |
| Unpaced real-time factor | 0.140 | 0.316 |
| Paced real-time factor including waits | 0.254 | 0.357 |
| Warm process CPU, 100% per core | 52.5% | 588.7% |
| Warm process RSS | 1872 MiB | 365 MiB |
| System GPU usage before → after | 1851 → 4205 MiB | 1761 → 1762 MiB |
| Replacement ready after paused cancel | ~11 ms | ~1 ms |

## Gaps and next checks

No physical microphone or speaker access was authorized. No device latency, audible quality, acoustic cancellation or real speech recognition accuracy is established. Next, with separate permission, verify record/edit/confirm, pause, interrupt, endpoint behavior and shutdown on actual devices. Test simultaneous Ollama GPU contention, live Voicebox with an authorized local service and other platform wheels separately. Only English recognition is installed. No hands-free listening, full duplex, reference cloning or automatic model download. Qwen CustomVoice was chosen over Base for its built-in voices. CUDA setup is large even for CPU fallback. No stable release until device checks pass.

---

Historical handoff follows.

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
