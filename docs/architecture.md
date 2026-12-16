# Architecture and maintenance

ClassMate runs as a local Node process. Node 26 was available on the development host and ran the official local DevKit, SQLite FTS5 and Ink together. Bun was absent. Ink allowed a single runtime and an alternate terminal buffer. OpenTUI and OpenCode were interface references. No agent shell or copied upstream TUI source is included.

## Request path

1. main.ts dispatches command-line arguments or opens ui.tsx. The screen uses Ink layout, terminal size, key events and a filtered command list. One AbortController belongs to each interactive request.
2. engine.ts handles connection changes, history, materials, settings and notes. learn.ts owns instructional state and calls a Provider interface. Automatic model selection uses name heuristics for structured versus conversational work.
3. provider.ts uses the DevKit for browser consent, sharing scope checks, renewal, model listing and streaming. AES-256-GCM encrypts SDK state with a random 32-byte OS keyring key and a new IV per write. Ollama uses loopback HTTP tags and newline-delimited chat responses. A cancelled generation never creates a completed chat.
4. Zod validates AI-generated units, answer keys and rubric data. Each unit depends only on earlier indices. Normalized subject and concept labels link evidence across courses. This detects exact normalized matches only. A course recommends the first unfinished unit. Explicit navigation can bypass prerequisites.
5. MCQ and numeric grading use the generated key. Numeric tolerance is one part per million with a minimum absolute tolerance of 0.000001. Free responses use a provisional model score. An assessment transaction closes the pending question, records the response and schedules a card. A review transaction writes the updated FSRS card and log together.

## Records

store.ts initializes SQLite user_version 1 with a strict records table, kind index and FTS5 index updated by triggers. Use a new versioned migration before changing persisted structure. Course metadata stores modules and prerequisite edges. Lessons reference course and unit. Assessment and review attempts supply the evidence for derived analytics. Skill percentages use the latest five scores per skill. Passing uses an 80% mean across recent non-retention evidence. No calibration or minimum sample size is implied.

The first attempt on a normalized prompt earns up to ten XP. Successful due reviews earn three XP at most once per concept per local day. Each 100 XP advances a level. Streaks count consecutive local activity dates through today or yesterday. Rewards can be hidden.

## Optional boundaries

materials.ts uses fixed executable arguments and pipes speech text through stdin. External converters run as the user. research.ts permits a configured loopback search server. lab.ts exposes a tokenized, short-lived IPv4 listener, restricts methods, hosts, origins and asset paths, and serves bundled math assets. Browser scripts are fixed. There is no arbitrary code runner.

A future sync adapter should read an allowlisted learning export, assign durable cross-device IDs, and merge append-only evidence by ID. Mutable notes need explicit conflict resolution and deletions need tombstones. Exclude credentials, provider configuration and keyring entries. No sync transport runs today.

## Upstream review

Reviewed repository READMEs and license metadata for OpenTUI, OpenCode, Codex, Ollama, ts-fsrs, MarkItDown, KaTeX, Plotly.js, Pyodide, SymPy, whisper.cpp, Piper, SearXNG and Ink. The optional Python sandbox needs a separate resource and network isolation design. Piper is GPL-3.0 and SearXNG is AGPL-3.0. Neither is redistributed.

The authentication adapter follows the [quickstart](https://developers.openai.com/siwc/quickstart), [cookbook](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt), [preview constraints](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) and pinned SDK source. See THIRD_PARTY_NOTICES.md.

