import { Intro, End } from "../../components/common";
import { meta } from "../../lib/links";
import { MD } from "../../components/markdown";
export const metadata = meta(
  "Privacy by workspace",
  "privacy",
  "The public website and the installed application have different data flows.",
);
export default function Page() {
  return (
    <div className="shell">
      <Intro label="ClassMate / privacy" title="Privacy by workspace">
        The public website and the installed application have different data
        flows.
      </Intro>
      <div className="read">
        <MD
          tag="main"
          text={
            "## Visiting this website\n\nDocumentation search and experiments run in this browser. Theme selection uses local storage. This site has no student forms, analytics scripts or session replay. Vercel serves requests and may process connection and request metadata. The server retrieves public release information from GitHub. Following external links and downloading files sends requests to the linked service.\n\n## Studying in the CLI\n\nStudy records live in local SQLite by default. Device preferences such as audio output stay on that device. The OS credential store holds account credentials. Protect your user account and any exported copies.\n\nThe selected AI provider receives submitted prompts and relevant context, which can include learning history or excerpts. Check the context before sharing school material. Research and website imports contact external services.\n\n## Speech and school\n\nOptional neural speech uses local models. Live Tutor keeps audio in memory and sends accepted transcript text and tutoring context to the chosen provider. Canvas access needs institutional authorization. Removing its cache can leave related local tasks and saved lessons.\n\n## Transfer and recovery\n\nPlaintext backups can contain sensitive study material. Use encrypted backups and keep the passphrase safe. Optional self-hosted snapshots encrypt data locally. The server sees request metadata and revisions. Review the [transfer guide](/docs/sync) before pairing."
          }
        />
      </div>
    </div>
  );
}
