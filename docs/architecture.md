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
