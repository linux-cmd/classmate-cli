export const guides = [
  [
    "introduction",
    "Introduction",
    "ClassMate CLI keeps courses, notes, practice and due reviews together in a terminal. Choose a provider for new explanations or revisit saved work offline.",
    "Interactive Learning preview",
    "/stats",
  ],
  [
    "installation",
    "Installation",
    "Choose the unsigned Windows package in Downloads or install from source with Git and Node.js 26. Review the separate noncommercial terms first.",
    "Install from source",
    "classmate",
    "docs/installation.md",
  ],
  [
    "getting-started",
    "Getting started",
    "Type a question on Overview. Try a follow-up, save the answer and open Learn when you want a longer path.",
    "First study session",
    "/quick How do airplanes fly?",
  ],
  [
    "keyboard",
    "Keyboard shortcuts",
    "Use the keyboard to move, filter, cancel and scroll. The table below includes one-shot alternatives.",
    "Keyboard and one-shot examples",
    "/help",
  ],
  [
    "providers",
    "AI providers",
    "Use Settings to test the selected provider. Changing providers requires your choice.",
    "Connect",
    "/status",
  ],
  [
    "chatgpt",
    "ChatGPT authorization",
    "An eligible plan and explicit consent are required. A verification request uses a small amount of your allowance. Run each command separately.",
    "Connect",
    "/login\n/login consent",
  ],
  [
    "ollama",
    "Ollama",
    "Start Ollama and install a chat model locally. Choose one that fits your hardware.",
    "Connect",
    "/ollama\n/models",
  ],
  [
    "quick-learn",
    "Quick Learn",
    "Ask for a short explanation and test it with a concrete follow-up. Start a fresh conversation with /new.",
    "First study session",
    "/quick What is inertia?\n/ask Show a worked example",
  ],
  [
    "deep-mastery",
    "Deep Mastery",
    "Build a path with the knowledge you already have. Use diagnostics to decide which prerequisites to revisit.",
    "First study session",
    "/profile I know precalculus.\n/deep Nuclear fusion through advanced physics",
  ],
  [
    "assessments",
    "Assessments",
    "Practice allows hints. Use an untimed diagnostic to identify gaps before taking a timed exam.",
    "First study session",
    "/test diagnostic 5 0 all mixed",
  ],
  [
    "flashcards",
    "Flashcards",
    "Create a card, retrieve the answer before flipping it and rate your recall honestly. TS-FSRS uses ratings to schedule reviews.",
    "Keyboard and one-shot examples",
    "/card Unit of force | Newton\n/review\n/flip\n/rate 3",
  ],
  [
    "math",
    "Mathematics Studio",
    "Use Laboratory to graph expressions. For symbolic operations opt into the source runtime with npm run setup:studio. A useful check is $\\frac{d}{dx} x^2 = 2x$.",
    "Mathematics",
    "/capabilities",
  ],
  [
    "programming",
    "Programming Studio",
    "Use the source checkout. Run npm run setup:studio first. Python exercises support a restricted subset of the language.",
    "Programming",
    "npm run setup:studio",
  ],
  [
    "simulations",
    "Simulations",
    "Open Laboratory and change one parameter at a time. Compare predictions against the assumptions of each model.",
    "Experiments and concepts",
  ],
  [
    "live-tutor",
    "Live Tutor",
    "Choose AI Tutor → Live Tutor. In a Windows package run voice-setup.cmd --download in the installation directory. Below are the source setup instructions.",
    "Local neural speech",
  ],
  [
    "audio",
    "Audio troubleshooting",
    "Select the intended output and run Test Speaker. For limited GPU memory use Kokoro or text.",
    "Choose and test your speakers",
  ],
  [
    "canvas",
    "Canvas setup",
    "Use School → Preview fictional coursework first. Live access needs an approved institution client and an OAuth token provisioned in the OS keyring. Testing used fixtures only. Use calendar import without institutional access.",
    "From a deadline to a study session",
    "",
    "docs/canvas.md",
  ],
  [
    "planner",
    "Study planner",
    "Set your availability in Planner. Compare remaining workload to available time and adjust the estimates before locking blocks.",
    "How the plan works",
  ],
  [
    "sync",
    "Synchronization",
    "Pair a self-hosted snapshot service through a trusted SSH tunnel. Keep the service key separate from your encryption passphrase. Inspect conflicts before choosing a revision. There is no automatic merge.",
    "Privacy and recovery",
    "",
    "docs/snapshots.md",
  ],
  [
    "privacy",
    "Privacy and security",
    "Review selected context before sending anything to a provider. Keep private documents and credentials out of bug reports.",
    "Privacy and recovery",
  ],
  [
    "backup",
    "Backup and recovery",
    "Keep an encrypted backup outside your working directory before migration. Restore only from a trusted file in an appropriate profile.",
    "Privacy and recovery",
  ],
  [
    "updating",
    "Updating",
    "Settings → Software updates checks GitHub on demand. Choose previews explicitly, verify the digest and close the application before installing. Use a separate pre-upgrade database for rollback.",
    "Connected Learning preview",
    "",
    "docs/installation.md",
  ],
  [
    "faq",
    "FAQ",
    "Do I need an API key? No. Can I study offline? Saved lessons and reviews remain available. For new answers with no cloud connection use an installed local model.",
    "Connect",
  ],
  [
    "developer",
    "Developer setup",
    "Use a disposable CLASSMATE_HOME for development and restore tests. Keep optional speech and studio dependencies separate.",
    "Develop",
    "npm run build\nnpm run check\nnpm test",
    "docs/architecture.md",
  ],
];
export function extract(text: string, title: string) {
  const lines = text.split(/\r?\n/),
    i = lines.findIndex((l) => l.replace(/^#+ /, "") === title);
  if (i < 0) return "";
  const chunk = lines.slice(i + 1),
    end = chunk.findIndex((l) => /^#+ /.test(l));
  return chunk
    .slice(0, end < 0 ? undefined : end)
    .filter((l) => !l.startsWith("!["))
    .join("\n")
    .trim();
}
