<picture>
  <source media="(prefers-color-scheme: dark)" srcset="website/public/brand/wordmark-dark.png">
  <img src="website/public/brand/wordmark-light.png" alt="ClassMate CLI">
</picture>

# ClassMate CLI 0.4.0-preview.1 · Connected Learning

**Learn anything. Master everything.**

ClassMate CLI — created by [Abhijay Panwar](https://github.com/linux-cmd).

[Official website](https://classmate-cli.vercel.app/) · [Downloads](https://classmate-cli.vercel.app/download) · [Guides](https://classmate-cli.vercel.app/docs) · [Roadmap](https://classmate-cli.vercel.app/roadmap) · [Devpost project](https://devpost.com/software/classmate-cli)

[![Verify](https://github.com/linux-cmd/classmate-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/linux-cmd/classmate-cli/actions/workflows/ci.yml)

A terminal study space for short explanations, longer courses and exam practice. Bring an eligible ChatGPT connection or run a model on your machine with Ollama. Your notebook, lessons, assessment evidence and review queue live in SQLite.

![ClassMate workspace with AP Statistics practice data](docs/overview.png)

[Terminal text capture](docs/overview.txt) · [Release status](BUILD_STATUS.md) · [Architecture](docs/architecture.md) · [License boundaries](THIRD_PARTY_NOTICES.md)

## Connected Learning preview

**[Download the unsigned Windows x64 installer](https://github.com/linux-cmd/classmate-cli/releases/tag/v0.4.0-preview.1)** · [Installation and updates](docs/installation.md) · [Canvas and privacy](docs/canvas.md) · [Encrypted snapshots](docs/snapshots.md)

The Windows package includes Node and the pinned ChatGPT DevKit for **noncommercial purposes only**. Read the [license boundaries](THIRD_PARTY_NOTICES.md) before installing. Keep Windows security checks enabled.

**Upgrade carefully.** Back up your learning data before first launch. Schema 3 adds local School, Planner and pairing state without renumbering existing records. Older releases cannot open the upgraded database. Downgrade using a separate profile and a pre-upgrade backup. The OS keyring and existing audio preferences stay in place.

### From a deadline to a study session

1. Open **School → Preview fictional coursework → Confirm import** to try AP Statistics, AP Physics and computer science offline. A real connection needs institution authorization. You can also import a local calendar or use Library for a syllabus.
2. Select **Momentum review → Add to study plan**. Enter the estimated total minutes, priority and task type. School deadlines stay linked to the cached assignment.
3. In **Planner → Availability and commitments**, set hours, daily limits, breaks, the time zone and any fixed events. Pick a study block to lock, move, resize, postpone, skip or mark it complete. Completion records study time only.
4. Select **Tutor and Live Tutor**. Review and edit the excerpt before choosing an explanation, original practice, diagnostic questions or a voice conversation. School tutoring uses the selected AI provider. It cannot submit work or change a school grade.

![School dashboard rendered with fictional coursework](docs/school.png)

![Seven-day Planner with example study blocks](docs/planner.png)

### How the plan works

The seven-day schedule recalculates locally from the current time. Defaults are 90 minutes on weekdays, 120 on weekends, 25-minute sessions and five-minute breaks. Edit these estimates to match your routine. A/B alternation follows calendar-day parity from an A date on weekdays. Dated exceptions take precedence. Use IANA zone names such as `America/Chicago`. Ambiguous or nonexistent local boundary times are rejected or left unavailable.

Assignments enter the plan when you choose **Add to study plan**. Goals, due review cards, recent weak concepts and the next eligible lesson from each course supply other suggestions. Earlier deadlines come first, then priority and exam status. The scheduler respects commitments, locks, breaks, daily capacity and opening times. Check **Backlog** for unscheduled minutes and review lock conflicts after a deadline change. Past deadlines require an explicit new study task or a revised deadline. Time estimates and generated diagnostic keys are provisional.

Import local `.ics` events as busy time. **All tasks and history** can turn an event into a preparation task. The importer supports common VEVENT recurrences over a 120-day forward horizon and all-day events. It rejects unsupported exceptions and ambiguous dates. Calendar import is a snapshot. Review stale events after reimport. Export writes scheduled sessions in UTC to a new file. No calendar subscriptions or external writes.

```sh
classmate /school
classmate /school-refresh
classmate /calendar "semester.ics"
classmate /plan
```

## Install from source

Use Git, Node.js 26 and npm. The build fetches the official [ChatGPT DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit) at a pinned revision. **Read its [noncommercial terms](THIRD_PARTY_NOTICES.md) before building.** The ClassMate source is MIT licensed.

In Bash, cmd.exe or PowerShell 7, run this from a directory where you want to keep the checkout.

```sh
git clone https://github.com/linux-cmd/classmate-cli.git && cd classmate-cli && npm run install:local
```

On Windows PowerShell 5 run each step separately, using `npm.cmd run install:local`. The command installs dependencies, compiles the SDK and app, and links the checkout to your npm bin directory. Keep the folder in place. If your npm prefix is unwritable, use `npm ci`, `npm run build`, then `npm start` in the checkout.

Launch **`classmate`** in an interactive terminal. Try `classmate.cmd` if PowerShell blocks script shims. For one-shot use try `classmate /stats` or `classmate "How do airplanes fly?"`. Run `npm unlink -g classmate-cli` to remove the link.

## Live Tutor preview

![Live Tutor showing an AP Statistics review in the terminal](docs/live-tutor.png)

Voice is optional. Settings → Voice idle timeout keeps a resident model warm for 1–30 minutes between turns. Closing Live Tutor releases the companion.

Open **AI Tutor → Live Tutor**, select it from a lesson or find it with **Ctrl+K**. Type a question and press Enter. Use Tab to reach controls, Enter to change a selection, PgUp/PgDn to read and Esc to interrupt or go back. Choose a mode such as Socratic tutoring or oral examination. In Practice, dictate a written answer and confirm it for grading when the paper is submitted. Conversation alone earns no mastery credit.

### Choose and test your speakers

If you have the preview.1 speech environment, rerun `npm run setup:voice -- --download` after updating. This adds Python-SoXR and reuses verified assets.

1. Open Live Tutor with Qwen or Kokoro selected. With an empty prompt, use Left/Right or Tab/Shift+Tab to select **Output** and press Enter.
2. Filter by name, host API or number. On Windows try **WASAPI**. Check the device name, default rate and maximum channels. Select with Up/Down and press Enter. Choose System default to follow the OS. Devices and volume persist locally outside learning exports.
3. Start with a comfortable volume. **Test Speaker** sends two soft notes through the neural playback path without loading a model, recording or contacting a provider. The report shows the actual negotiated format, frames and underruns. Successful writes cannot detect mute or prove audibility.
4. If a saved endpoint disappears, choose it again. Restart Live Tutor after plugging in a new device. Run `npm run doctor:voice -- --devices` to inspect device IDs and WASAPI output checks.

While editing, Left/Right move the caret. Home/End go to either edge. Delete removes the next character and Backspace removes the previous one. Tab selects controls without submitting the draft. Esc leaves control focus. PgUp suspends automatic scrolling during an answer and PgDn at the bottom resumes it. In the main workspace Left/Right switch sections with an empty prompt. Tab cycles filtered results inside the palette.

### Local neural speech

Tested on Windows x64 with Python 3.12 and an RTX 4070 SUPER. The installer also accepts Linux x64 with compatible wheels. It creates a separate `.voice` environment in the checkout. **The download flag approves several GB of CUDA wheels, local voices and English recognition files.** Check the [third-party terms](THIRD_PARTY_NOTICES.md) first. The installer includes both engines even if you plan to use only CPU speech.

```sh
npm run setup:voice -- --download
npm run doctor:voice
npm run test:voice
npm run test:voice -- --cpu
```

Diagnostics check model hashes and report GPU availability. Both tests use generated audio in memory. To list audio device IDs separately, run `npm run doctor:voice -- --devices`. If Windows PowerShell blocks npm, use `npm.cmd`.

- Choose **Qwen** for CUDA, **Kokoro** for CPU, system speech where available or text. Select **Warm voice** before a session to load a neural engine. Qwen needs at least 3,000 MiB free on the first GPU at startup. If another model is competing for memory, choose Kokoro. Voice selection, rate and device controls depend on the engine.
- Choose **Record** to start the microphone. Enter finishes capture or wait for silence. Review and edit the transcript. Enter sends the accepted text to the selected provider. Esc cancels. Only confirmed text and normal learning context go to the provider. ClassMate keeps audio in memory.
- **Pause** and **Resume** control neural playback. **Interrupt & record** stops the current turn before listening. The level bar reflects audio samples. The timer measures generated audio availability, excluding speaker latency. This is turn-based speech. A listener confirmed the two notes and Qwen speech on one Windows WASAPI headset. Physical microphone capture and other audio setups remain unverified.
- If speech fails, keep studying by text. Changing the voice engine leaves the AI provider unchanged. Interrupted turns are labeled in history.

### Optional Voicebox export

Set `CLASSMATE_VOICEBOX` to your explicitly trusted `http://127.0.0.1:PORT` and run `/voicebox` to list profiles. With a model already available, `/voicebox-save VOICE_NUMBER RECORD_ID` sends up to 1,600 normalized characters from a chat, note or lesson to that local service. **Voicebox retains the generated item in its history.** Play it there. This adapter supports complete utterances only. Leave access controls enabled. Only fixture tests have been run for this adapter.

## Connect

- **Sign in with ChatGPT** using `/login`, then `/login consent`. Approve plan use in the browser. The app checks the sharing scope and sends a small verification request that uses your allowance. Identity alone is insufficient. Use `/status`, `/cloud` to verify and select a saved account, `/usage` to manage allowance, or `/logout` to disconnect. Reconnect with `/login consent`. You need a working OS credential store. No API key or paid API fallback.
- **Ollama** users can start their local server, install a chat model, then enter `/ollama` or `/ollama http://127.0.0.1:11434`. Use `/models` and `/model NAME` or `/model auto`. Choose a locally installed model. ClassMate filters common cloud and embedding names.
- **Offline** use `/offline` to stop selecting either provider. Review cards, reopen lessons, search materials and take notes. After a usage error, choose whether to switch locally or continue offline. Use Settings → Test provider and models to check connectivity. Provider changes are explicit.

## First study session

**No commands required.** Type a short question on Overview, or choose Learn → Build a path. The wizard asks about your goal, current knowledge, rigor, deadline, time and preferences. If you have imported a syllabus, enter its material ID. Pick a unit, open a lesson, then select an explanation style or start practice. Return to the curriculum to check dependencies, adjust constraints or skip familiar topics.

![A curriculum generated during the live AP Statistics test](docs/curriculum.png)

**Practice** offers diagnostic, practice and exam sessions. Choose 1–100 questions, a timer in minutes (zero for untimed), the course positions and a format. Use all for broad coverage, or repeat indices such as 1,1,2,3 to weight topics. Course positions refer to your generated path and may differ from school unit numbers. Choose answers, edit them, flag questions and navigate before confirming submission. Only practice has hints. Untimed diagnostics and practice can pause. Timers continue while closed and late answers are rejected. Reopen a session in Practice to resume generation, grading or review.

Scores are unofficial practice results. Mean, median, sample SD, sample variance, sum and range items with supplied data use recomputed keys. Supported derivative items use exact polynomial comparison. Inconclusive derivative answers are excluded from scoring. Other objective keys are model-generated. Rubric grades for essays, short answers, mathematical reasoning and FRQs are provisional. Check disputed items with your instructor or source.

### Keyboard and one-shot examples

Type a question in Overview. Use Tab or arrows to change sections, Ctrl K to filter commands and Enter to insert one. Esc returns to the section or cancels work. PgUp and PgDn scroll. Ctrl H and Ctrl L adjust the sidebar where supported. Ctrl C exits. A terminal of at least 100 × 28 is recommended.

```text
/profile I know precalculus. Teach with physical examples and brief checks.
/deep Nuclear fusion through advanced physics, six months
/lesson 1
/ask Derive that result more slowly
/save
/quiz 1 MCQ
/hint
/answer B
/knowledge
/resume
```

The example answer illustrates syntax. Choose your own answer from the generated options. Reading a lesson earns no credit. The legacy /quiz shortcut creates one question. Use `/pending` to recover it. A missed answer creates a review card and keeps the topic in the study path. Check model-generated keys and provisional rubric scores against trusted material.

| Goal | Commands |
| --- | --- |
| Take a timed exam | `/test exam 12 1800 all mixed` (seconds), `/respond B`, `/jump 2`, `/flag`, `/submit` |
| Resume a session | `/papers`, `/paper ID`, `/pause`, `/clue` in practice |
| Check readiness | `/test diagnostic 5 0 all mixed`, `/analytics`, `/adjust advanced by 2027-06-01` |
| Read the second lesson in unit one | `/lesson 1.2` |
| Get a quick explanation | `/quick How do airplanes fly in steady flight?`, `/ask Show an analogy`, `/new` |
| Prepare for an exam | `/exam AP Statistics Units 1–3, one week`, `/quiz 1 MCQ 90s`, `/quiz 2 numeric`, `/quiz 3 FRQ` |
| Learn by building | `/project Learn circuits by making a timer`, `/lesson 1 practical walkthrough` |
| Manage courses | `/courses`, `/resume ID`, `/lessons`, `/skip 1`, `/revisit 1`, `/lesson 1 simplify` |
| Review | `/card front \| back`, `/cards`, `/review`, `/flip`, `/rate 3` (1 Again, 2 Hard, 3 Good, 4 Easy) |
| Save and find work | `/history`, `/open ID`, `/save ID`, `/note text`, `/notes`, `/edit ID replacement text`, `/search phrase` |
| Set a goal | `/goal Finish algebra by Friday`, `/goals`, `/stats`, `/rewards off` |
| Change appearance | `/theme oled`, `/theme dark`, `/theme light` |

Record IDs come from lists. Omit the # when opening a record. Unit numbers in /lesson and /quiz refer to positions in the active course.

## Materials and tools

Import a local file with `/import path`. Use `/library` to find its ID. Try `/study 7 What should I practice?` or `/exam #7 Cover this syllabus in ten days`. The # prefix here identifies a syllabus. The app selects 1,200-character passages by keyword relevance and samples across the document. Open a cited passage using /passage ID NUMBER. References identify retrieved evidence. Model judgments about support can be wrong.

- UTF-8 TXT, Markdown, CSV, TSV, SRT and VTT work directly. The file limit is 25 MB.
- For PDF, DOCX, PPTX, XLSX and saved HTML, install `python -m pip install "markitdown[pdf,docx,pptx,xlsx]==0.1.10"` in an activated environment. ClassMate also detects a checkout-local `.converters` virtual environment. PNG and JPEG require Tesseract on PATH. Use trusted files and converters. Scanned PDFs may need separate OCR.
- Import a public HTTPS page with /website URL. Direct HTML responses only, up to 1.5 MB. Redirects and private destinations are rejected.
- For search set `CLASSMATE_SEARXNG` to a loopback SearXNG instance with JSON enabled. `/research query` saves result URLs and snippets. The search engine can forward queries upstream. ClassMate also attempts to fetch up to three public result pages. Use /study on a page for synthesis. Enable automatic lookup in Settings only if you consent to forwarding relevant queries. It defaults off.
- `/lab x^2+2x+1` plots the entered expression. Other TeX opens a standalone KaTeX preview. The legacy laboratory offers sine waves, normal density, histograms, a unit circle, damped oscillations, a linked prerequisite map and document previews. Try /visual histogram 2 3 3 7 9. Lesson suggestions open only after selection. These legacy sessions expire after two minutes of inactivity.
- `/speak ID` reads up to 1,600 characters via Windows Speech, macOS say or espeak-ng. On Windows, `/listen` requests one utterance and pre-fills a tutor question for review before submission.

![Local normal distribution lab with an adjustable standard deviation](docs/lab.png)

## Interactive Learning preview

Use **Laboratory** or choose a studio inside a lesson. Select **Return to study** to resume reading. PgUp and PgDn scroll long explanations. Markdown, highlighted code, tables and Unicode math reflow on resize. **Open equations in KaTeX** shows typeset notation for supported expressions. The original answer stays in your study database.

![A locally generated calculus explanation in Ink](docs/lesson.png)

![Laboratory menu](docs/laboratory.png)

### Optional local runtime

Run `npm run setup:studio` in this checkout to opt into downloading Pyodide and two verified wheels for SymPy and mpmath. On Windows use `npm.cmd` if necessary. Reopen the studio after setup. Check `/capabilities` for runtime status. No Python installation, account or model download is required for local calculation. The application still starts without these assets.

### Mathematics

Open **Mathematics Studio**, enter `x^2-5*x+6`, select **solve**, then **Run**. The plot samples the original expression. The two real roots are 2 and 3. Use **Save to notes** and, back in ClassMate, **View saved results** to request a separate AI explanation. Only choose the AI action if you want to send the result to the selected provider.

![A quadratic, its roots and the corresponding graph](docs/math.png)

| Try in ClassMate | What happens |
| --- | --- |
| `/calc (x+1)^2-1/3` | Exact polynomial expansion over rational coefficients |
| `/calc diff x^3` | Exact polynomial derivative |
| `/prove (x+1)^3 \| 3*(x+1)^2` | Grade a derivative by coefficient identity |
| `/sample 1 2 3` | Sample mean, median and sample standard deviation |
| `/binomial 10 0.5 4` | Probability of exactly four successes in ten independent trials |
| `/math sin(x)/x` | Choose **limit** at zero in the browser |
| `/math [[1,2],[3,4]]` | Choose **determinant** for an integer square matrix up to 4 × 4 |

Use real x, explicit multiplication, positive powers 1–12, pi, sin, cos, exp, log and sqrt. Solve sets the input equal to zero. SymPy provides factoring, simplification, derivatives, indefinite integrals, two-sided limits at integer points, approximations and solution sets. It can leave operations unevaluated. The displayed domain refers to the input. Check endpoints and restrictions on transformed expressions. Graphs are sampled over −10 to 10 and may miss singularities. No automatic proof of intermediate steps is implied. Without the download, polynomial expansion, differentiation, statistics, probability and plotting still work.

### Programming

Open **Programming Studio → Practice statistics**. Replace the starter with the following and select **Run**.

```python
answer = sum(values) / len(values)
print(answer)
```

![Local numeric exercise running in CodeMirror](docs/python.png)

The six sets of exercises use a restricted numeric subset. Try assignments, lists, indexing, arithmetic, sum, len, min, max, abs, round, sqrt, sorted and print. Every exercise supplies two visible test cases. **Save to notes** retains your source. Reopen it from Programming Studio or with `/program NOTE_ID`. No automatic execution, imports, loops, file access, arbitrary packages or general Python runtime access are available. Test feedback alone earns no XP. Read the [execution boundary](docs/architecture.md#studio-execution-boundary).

### Experiments and concepts

Try `/simulate projectile`, pin a comparison, then change the initial angle of a thrown ball. Use **Play** and **Pause** to trace the curve. Save the parameters as a note. The other models cover pendulums, ideal RC charging, wave interference, normal sampling distributions, regression residuals, left sums and elliptical orbits. These are simplified teaching models. Playback traces samples and does not represent real time.

![Comparing model settings in the simulation studio](docs/projectile.png)

[Sampling distribution example](docs/sampling.png) · In **Knowledge Explorer**, filter the active path or all courses. Select a concept, click **Send to terminal**, then choose **Open selected concept** in ClassMate to review its lessons. Evidence counts reflect the recent observations used for estimates. Opening a studio does not count as mastery.

New studio sessions use random loopback URLs. Keep them private. Choose **Close session**, use `/close` in the launching app, or allow 15 minutes of inactivity. One-shot studio commands stay running while serving the page. Ctrl+C ends the session.

### Windows system dictation · Voice Tutor

On Windows select **Voice Tutor → Start recording** to use the default microphone. Enter stops capture, Esc cancels and recording stops after 40 seconds. Review and edit the transcript before Enter submits it. Use **Read aloud**, Esc to interrupt, then **Voice follow-up** for another turn. Choose a Windows voice and rate from −5 to 5. Install the appropriate Windows speech language and allow microphone access if needed. No audio file is saved by ClassMate. Microphone and audible playback need device verification. Text remains available on all platforms.

## Privacy and recovery

The database under `~/.classmate/study.db` and JSON backups contain **unencrypted learning data**. Set `CLASSMATE_HOME` for another study directory. The SDK stores encrypted connection data separately under `~/.config/classmate-cli`. The OS keyring holds the encryption key. Changing study directories does not change the connected account.

AI actions can send prompts, profile, recent conversation, lesson excerpts, assessment evidence and selected material to your chosen provider. Changing providers can carry that context across. Use a separate study directory to isolate subjects. Imported text can mislead a model. Model output never runs as host code.

Use Settings → Encrypted backup and choose a unique passphrase of at least 12 characters. Keep the passphrase separately. Restore through Settings. There is no recovery for a forgotten passphrase. For legacy plaintext export use `/backup new-file.json` outside the repository. Export refuses to overwrite a file. `/restore REPLACE file.json` replaces study data after validation and resets provider selection. Only restore trusted exports. Use `/delete ID DELETE` for individual notes, chats, documents, goals or cards. Derived records remain. `/erase DELETE ALL LEARNING DATA` clears the current database. Sign out separately. Backups remain on disk.

## Develop

Run `npm ci`, `npm run build`, `npm run check` and `npm test`. With local Chrome installed and the optional runtime ready, run `npm run test:studio`. CI exercises mock providers and loopback fixtures without a personal account. See [verification notes](BUILD_STATUS.md) for live checks, known gaps and next steps.
