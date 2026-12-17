# ClassMate CLI architecture

## Command and screen model

Node.js 26 runs TypeScript compiled for ESM. main.ts shares Engine.run between one-shot invocation and the Ink app. UI views own selectable actions, a command filter, local form state, scroll offsets and a cancellation controller. Actions call the same commands used in tests. The UI collects backup passphrases in masked form state and calls Store directly. Passphrases are never command strings.

The interface follows the keyboard conventions in [OpenCode](https://github.com/anomalyco/opencode/blob/dev/packages/web/src/content/docs/keybinds.mdx) and [Ink Select Input](https://github.com/vadimdemedes/ink-select-input). The menu is implemented in Ink to share keyboard, palette and pointer selection. Test fixtures use ink-testing-library. The checked-in terminal captures render the real Ink frames in xterm.js against a disposable AP Statistics study profile.

## Provider boundary

provider.ts keeps the pinned DevKit and loopback Ollama separate. The [official integration](https://developers.openai.com/siwc/quickstart) handles consent, scope checks, renewal, revocation and streaming. AES-256-GCM protects SDK data with a 32-byte OS keyring key. Model lists are reused during a single operation. ChatGPT model slugs and local model names and sizes inform automatic routing. These are heuristics. The DevKit exposes no task quality benchmarks, usage balance, reasoning selector or search-tool interface in its pinned stream options.

Provider selection changes only after an explicit user action. Short history and lesson context are bounded, generation can be cancelled, and failures leave previous work in SQLite. Completed chat turns are retained. Partial streams are discarded. Assessment batches and rubric results have independent checkpoints.

## Learning and assessment

learn.ts validates ordered dependencies, generates a course before teaching, and indexes lessons by course, unit and step. Missing lesson lists from v0.1.0 get a three-part sequence. Repeated normalized subject and concept names share measured evidence. The most recent five scores per skill form the evidence window. Knowledge reports measured percentages and a smoothed estimate with one success and one miss added. This is a heuristic, not a calibrated prediction.

The pass rule uses an 80% mean across recent non-retention results. A recent miss in this course requires correction. Two consecutive successful responses in the course can demonstrate recovery. Advanced course titles or constraints also require local application or reasoning evidence. Prerequisites determine which units are ready. An explicit skip bypasses them without awarding evidence. See [EEF mastery learning](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/mastery-learning) for the formative assessment and corrective instruction approach.

assessment.ts persists versioned snapshots. States are building, active, paused, grading and complete. A session holds the topic schedule, questions, edit history, flags, rubric and deadline. Generation checkpoints up to five questions per request. The timer starts after generation and never pauses for timed work. Each mutation checks expiry. Submission locks answers before subjective grading. Resumption skips saved grades. Only the final transaction awards XP, writes evidence, creates cards and publishes the report. Optimistic update checks prevent a stale snapshot from replacing a newer one.

Objective comparison uses a case-insensitive choice or numerical tolerance of one part per million with a minimum absolute tolerance of 0.000001. For supported statistical items the program constructs the question from the values and recomputes the key with simple-statistics. Other answer keys remain unverified. Rubric results are provisional. Quiz and session attempts award up to ten XP per normalized question. Successful due reviews earn three XP once per concept per local day. Levels advance every 100 XP.

## Storage and recovery

SQLite user_version 1 comprises strict records, a kind index and FTS5 maintained by triggers. Version 2 transactionally adds timeline and course link indexes. No rows are rewritten. Back up before upgrading. The v0.1 binary rejects schema 2. To downgrade, use a separate study directory and restore a pre-upgrade plaintext export with v0.1. Never reset user_version manually.

Restore validates record shapes and references before committing replacement. Historical references to deleted cards and documents are allowed. The learning export envelope retains version 1 and an allowlist of study settings. CM2 encrypted exports use Node crypto scrypt with N=65536, r=8, p=2 and a 16-byte salt, then AES-256-GCM with a random 12-byte nonce and a 16-byte tag. KDF settings are fixed. Database and ordinary exports remain plaintext. Credentials stay separate.

## Research, imports and lab

Explicit website imports require standard-port HTTPS and a domain. The fetcher resolves IPv4 addresses, checks public ranges and pins one address in the TLS connection while retaining hostname verification. No redirects, site credentials or arbitrary schemes. A 12-second deadline, 1.5 MB HTML limit and tree traversal bounds apply. See [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). The explicitly configured SearXNG endpoint is restricted to loopback. Results are cached for one hour, fetched pages for one day. Automatic lookup is opt-in. Passage selection combines keyword matches and spaced samples. Inline source markers point to locally indexed 1,200-character ranges. Source presence does not establish entailment.

MarkItDown and Tesseract use fixed executable arguments, restricted inherited variables, timeout and output limits. Treat installed tools as trusted local programs. lab.ts serves only fixed assets and allowlisted templates at a random tokenized loopback path for two minutes. User text is escaped. Only validated numeric data and template names enter the static graph code. No generated code execution. No synchronization service runs.

## Interactive learning

Engine.run remains the command boundary. src/activities.ts validates optional single-line recommendations with a strict discriminated union. The reader presents an action and waits for a selection. Its registry maps only known types and IDs or parsed math to commands. A model cannot request a shell, browser program or arbitrary URL through this mechanism. Graph selections pass a known node ID to an in-memory selection. Opening the associated course requires a terminal action.

src/format.ts masks delimited TeX outside code, parses Markdown with GFM, converts KaTeX MathML to a compact Unicode approximation and wraps by display columns. Narrow tables become labeled rows. Ink buffers unfinished markup and streams plain words. One-shot responses format on completion. Original lesson bodies and messages remain in SQLite. Terminal approximations can lose layout or grouping, so the reader also exposes the original expressions to KaTeX.

src/math.ts parses at most 300 input characters in a bounded arithmetic grammar with real x, positive integer powers up to 12 and a fixed function list. Polynomial products stop at degree 24. Independent derivative grading compares exact rational coefficients. Variable denominators, unsupported functions and oversized trees are inconclusive. Calculated assessment prompts and keys are rebuilt from structured data. Repeated successful standalone derivatives do not grant additional XP. User-saved studio artifacts use existing notes. Sessions, lessons, attempts and encrypted backup format remain on schema 2. Avoid restoring new question types into older applications.

## Studio execution boundary

Each studio binds 127.0.0.1 on an ephemeral port with a 192-bit random path. Keep the URL private. Requests must match the Host, session prefix, allowed resources and any supplied Origin. Writes require the exact origin and a separate random header ticket. Actions are limited to closing or touching the session, bounded note creation and selecting a known graph node. There is no database query, provider or credential API. CSP denies framing and external connections. The trusted UI and worker can fetch same-origin static resources. WebAssembly compilation is permitted. This assumes trusted local dependencies, OS and browser.

The optional setup pins Pyodide and checks wheel SHA-256 values against its package lock. Runtime assets are served from a fixed allowlist. On explicit Run, a fresh worker validates its message and loads a static kernel. Symbolic objects are constructed from the validated tree. The Python exercise interpreter walks a limited AST with a fixed numeric environment. There is no dynamic evaluation, import, attribute lookup, loop, package installation, filesystem or network primitive available to the exercise. This language restriction is essential. A worker alone cannot isolate arbitrary Python, and this design must never be extended to run raw user code.

Exercise limits include 2,400 characters, 140 AST nodes, bounded numbers, powers and print output. Result payloads are limited to 8,000 serialized characters. Stop, Reset and Clear terminate any current job. A 25-second timer terminates a slow worker. Browser memory cannot be hard-capped and scheduling delays can extend deadlines. The studio expires after 15 idle minutes. Closing its server prevents further requests but does not erase already loaded content from browser memory. Close private tabs after use. Arbitrary programs remain disabled.

Legacy Voice Tutor capture uses Windows System.Speech with the default audio device on explicit user action. Recognition runs locally in a fixed PowerShell script. A separate review step precedes submission to the active provider. Speech text, voice and speed are supplied over stdin. No model output becomes a command line. No recorded audio is written by ClassMate.

## Live Tutor

The Ink workspace reuses Engine.run, the selected provider and SQLite. One streaming request feeds the reader and a separate speech normalizer. The original Markdown remains in storage. Intl.Segmenter and stream2sentence gate fragments, while the Markdown tree and math rules suppress incomplete equations, fences, URLs and tables. Complex notation gets an on-screen cue. Only submitted assessments enter the normal grading path.

The optional Python 3.12 child loads a fixed script from the checkout with a restricted environment. The process receives voice options and utterances over private versioned JSON lines. There is no listening port, database handle, credential handoff or model-selected executable. The child runs as the local OS user. This is process separation, not a filesystem sandbox. Only install trusted packages. The browser studio keeps its separate worker and AST restrictions.

Each session and turn has an ID. Superseding a turn aborts its stream and invalidates stale events. A serial worker keeps models resident and uses offline assets. Limits include 16 KiB messages, 12,000 speech characters, 48 queued fragments and 75 playback blocks of up to 20 ms. Backpressure holds the producer. Cancellation releases paused or blocked output. Idle expiry and app shutdown close the companion. A GPU free-memory check reduces contention but cannot reserve VRAM.

QwenEngine uses the in-process native runtime. CustomVoice supplies built-in speakers without reference recordings. Kokoro runs on CPU. The RealtimeSTT faster-whisper adapter uses base.en CPU int8 with bundled Silero VAD. Capture begins only on an explicit action, ends on silence or after 40 seconds and requires review before submission. The installer deliberately omits unused RealtimeSTT recorder and Torch dependencies. A full-package pip check can flag those imports. No hands-free mode or automatic acoustic interruption is enabled. The separate Voicebox adapter accepts only explicit IPv4 loopback endpoints, rejects redirects and bounds replies.

### Output negotiation

The worker enumerates endpoint metadata on request. A saved name and host API accompany the numeric ID to guard against renumbering. A missing or ambiguous identity requires reselection. No automatic redirection to another output occurs for an explicitly selected device. Preferences use existing local settings excluded from backups.

For each neural turn the worker probes the endpoint's default rate first, checking stereo then mono where supported, followed by alternate rates. Shared-mode WASAPI uses the same PortAudio path. The playback thread scales mono samples in float32 and keeps one SoXR stream across fragments when the output rate differs. It rounds and saturates to signed int16 and duplicates samples for stereo. Normal drain flushes the filter tail. Cancellation skips the tail and aborts output. Writes are split into at most 20 ms each. The first PCM event is distinct from the first successful write and the completed drain. Test Speaker uses the same path with a short two-note signal. OS speech uses its own device routing.

## Connected Learning

Schema 3 adds one strict JSON table keyed by school, planner and pair. Existing record IDs, FTS triggers and numeric course relationships stay intact. Each namespace has its own Zod schema. A school refresh stages the selected account in memory and checks that the prior snapshot has not changed before replacing it transactionally. Connector credentials have separate origin- and account-bound entries in the OS keyring. The interface never passes a school credential into Engine.run.

Canvas implements the Connector discovery and collection interface. Public HTTPS origin checks, pinned IPv4 addresses, no redirects, bounded JSON, per-request deadlines, optional-feed warnings and same-path pagination limit exposure. The preview stores normalized records, not downloaded attachments. Material is untrusted. A separate reviewed Focus scope in Engine.run avoids global conversational history, automatic research and unrelated lessons for assignment support. Focus conversations are ephemeral. Diagnostic actions reuse the assessment generator and question validator without treating provisional keys as mastery evidence.

Planner defaults and exceptions are stored separately from its seven-day projections. The planner ranks work by deadline, priority and exam flag. Existing course prerequisites and weak areas supply eligible suggestions. It reserves completed minutes, locked blocks and fixed commitments before filling gaps. Skips disallow the specified task in that slot. The scheduler uses Temporal for wall times and elapsed minutes. ICAL.js runs in a time- and heap-bounded worker for imports. UTC export uses a new file. Event preparation is explicit. See the [Canvas boundary](canvas.md).

Snapshot synchronization reuses logical exports and CM2. The authenticated server has no SQLite access. One directory holds immutable numbered encrypted envelopes. Exact revision preconditions and atomic link creation prevent competing commits. Pairing records the workspace ID, last ciphertext digest, revision, port and a digest of portable local records. Pull checks local state inside the same transaction used for restore. No resolver overwrites divergent histories. Recovery creates separate backups. See [deployment](snapshots.md).

The [Windows installer](installation.md) uses a staging directory, private Node runtime and unmodified DevKit with separate notices. A versioned directory supports native addons and local studio files without virtual filesystem workarounds. Speech assets stay external. Stable release checks opt into preview visibility separately and verify local files against GitHub asset digests. No updater runs downloaded code.
