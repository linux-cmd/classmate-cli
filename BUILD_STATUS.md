# 0.3 Interactive Learning · in validation

Baseline e86f2ab passed build, check and 27 tests. Terminal formatting checkpoint 17a4b61 added six regressions. Studio uses opt-in local Pyodide, numeric AST exercises and SymPy. No schema change. Clean installation, linked launcher, build, strict terminal and browser checks, 45 Windows tests and five Chrome scenarios passed. Existing ChatGPT plan verified by one live request. Release candidate is a preview pending voice hardware tests.

# ClassMate CLI 0.2.0 · Intelligence & Interface

## Verified

- Started from clean main 9dd7485 on Windows with 11 baseline tests passing. Retained Node, TypeScript, React, Ink, SQLite, Zod, ts-fsrs, the pinned DevKit and Ollama.
- The npm run install:local workflow, linked classmate command, live Ollama response, saved ChatGPT model discovery, local build, TypeScript, Oxlint and 27 tests passed. The [release code matrix](https://github.com/linux-cmd/classmate-cli/actions/runs/49724074653) passed on all three platforms. [Platform CI](https://github.com/linux-cmd/classmate-cli/actions/workflows/ci.yml) covers Windows, macOS and Linux. The interactive installed launcher was exercised on Windows. Test screenshots use disposable sample records.
- Created a database with the previous build, migrated a copy, then found the original note through FTS. Tests cover migration rollback, repeated open, plaintext and encrypted restore, tamper rejection, invalid metadata and menu passphrase masking. No destructive tests on learner data.
- Live ChatGPT verification used the existing authorized connection. Sharing and inference succeeded. A seven-position AP Statistics course and two three-question exam batches were generated. The first short test oversampled distributions. The updated sampler selected positions 1, 4 and 7, covering distributions, relationships and experiments. Answers entered for testing produced topic reports and remediation. These are software exercises, not student performance or AP predictions.
- NASA Glenn HTML was imported directly and a separate live flight explanation correctly described the forces in steady, level flight and rejected equal transit time. Search and synthesis tests use fixtures. No live SearXNG server was available.
- Generated PDF, DOCX, PPTX and XLSX fixtures converted using MarkItDown 0.1.10 with all four matching the search term. Tests import text, Markdown, CSV, TSV, VTT, SRT and HTML. Headless Chrome confirmed slider-driven graph changes in all six templates, prerequisite navigation and escaped document text.
- Automated tests use mock providers for fusion diagnostics, AP assessment persistence, interruption and scoring, consent lifecycle, simulated limit and explicit switch. The original connection was preserved. Refresh expiry, revocation and real usage exhaustion were not forced.

## Scope and remaining work

1. Improve independent validation of open-ended answers, ambiguous questions and citation support. Only configured calculations are independently recomputed. AI scoring can be wrong. Generated AP practice is unofficial.
2. Test a full 100-question sitting and calibrate the mastery, difficulty and spacing decisions with learner outcomes. Current checks cover shorter sessions. Changing preferences applies to future generation and leaves cached content intact.
3. Verify self-hosted SearXNG and additional speech and OCR setups. Website ingestion intentionally excludes redirects, private networks, IPv6-only domains, script-rendered pages and large responses. Parser processes are not sandboxed.
4. Further validate mouse handling across terminals and interactive macOS and Linux environments. Keyboard coverage includes compact layouts and menu-only workflows. Analytics estimate session boundaries from activity gaps.
5. Standalone binaries, unrestricted execution, sync, school-platform connectors and continuous voice remain deferred.

Use npm run build, npm run check and npm test to resume. See docs/architecture.md for schema compatibility, security boundaries and assessment state transitions.
v0.3 Stage A. Clean e86f2ab baseline 27 passed. Render checkpoint 33 passed. WT_SESSION true, 120 columns, 113 lines up to 116 cells on a real Ollama lesson plus nested-list and matrix fixtures.
