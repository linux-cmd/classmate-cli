# Changelog

## 0.4.0-preview.1 · Connected Learning

- Added School with selected read-only Canvas resources, preview and offline sample data. Institutional OAuth provisioning and live LMS validation remain external.
- Added a seven-day planner, calendar exchange, assignment-scoped tutoring and local scheduling controls. SQLite schema 3 preserves existing record IDs.
- Added optional encrypted revision snapshots over a loopback service, GitHub release checks and an unsigned Windows x64 installer. Source and voice workflows remain available.

## 0.3.1-preview.2 · Speaker playback hotfix

- Negotiate output formats, stream 24 kHz PCM through a per-turn resampler, duplicate mono for stereo and scale in floating point before clipping.
- Added named endpoint selection, local preferences, Test Speaker, device diagnostics and separate synthesis, buffering and playback states.
- Fixed keyboard navigation, draft editing, palette focus and scrolling during speech. Existing speech installs need the updated setup command.

## 0.3.1-preview.1 · Live Tutor & Stabilization

- Added contextual tutoring, local Qwen and Kokoro speech, reviewed Whisper dictation and a Voicebox export action.
- Added bounded playback, interruption, model checks and in-memory speech tests. Device validation remains open.
- Preserved math grouping, improved streaming Markdown and added terminal-width regressions. No schema change.

## 0.3.0-preview.1 · Interactive Learning

- Render GFM, highlighted code, aligned or stacked tables and Unicode math in the terminal. Reopen original formulas in KaTeX and resume at the previous reading position.
- Explore expressions, sample statistics and binomial probabilities offline. Grade polynomial derivatives by exact identity.
- Add opt-in SymPy and constrained Python exercises, eight simulation models, a searchable concept graph and a Windows dictation workflow.
- Add local Chrome verification, a timed 100-question fixture and Ink resize tests. Preserve schema 2 and the official connection.
- Preview limitations include unverified microphone and speaker hardware, restricted programming syntax and browser resource limits.

## 0.2.0 · Intelligence & Interface

- Menu-driven learning, guided course creation, interactive assessment review and compact terminal layouts.
- Multiple lessons per unit, prerequisite-aware recommendations, advanced evidence requirements and deadline pacing.
- Resumable exams and diagnostics with answer editing, flags, rubric checkpoints, calculated statistics items and topic reports.
- Direct HTML ingestion, passage links, optional SearXNG lookup, eight lab views and provider diagnostics.
- SQLite schema 2 indexes, encrypted exports and compatibility with previous plaintext learning backups.
- Source distribution. See BUILD_STATUS.md for limits on verification, scoring and platform coverage.

## 0.1.0

Initial source preview with a full-screen Ink workspace, ChatGPT plan authorization, Ollama, streaming tutor, progressive courses, single-question assessments, mastery evidence, FSRS reviews, local notes and search, JSON backup and restore, equation lab, and optional speech and conversion tools.

See BUILD_STATUS.md for the tested scope and remaining work.
