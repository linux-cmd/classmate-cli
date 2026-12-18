import { Intro } from "../../components/common";
import { Picker, Code } from "../../components/controls";
import { published } from "../../lib/releases";
import { meta } from "../../lib/links";
import Link from "next/link";
export const metadata = meta(
  "Download",
  "download",
  "Choose an official GitHub release, check the SHA-256 digest and get platform-specific setup instructions.",
);
export const revalidate = 1800;
export default async function Page() {
  const { releases } = await published();
  return (
    <div className="shell">
      <Intro label="Official releases / GitHub" title="Download ClassMate CLI">
        Choose a version and platform. Previews can change how study data is
        stored. Back up before upgrading.
      </Intro>
      <Picker releases={releases} />
      <div className="read">
        <small>Current preview / Setup</small>
        <h2>First launch</h2>
        <p>
          The Windows x64 package includes Node.js. Install for your user and
          open ClassMate from Start. With PATH enabled, open a new terminal and
          run the command below. On Windows try <code>classmate.cmd</code> if
          needed.
        </p>
        <Code text="classmate" />
        <p>
          Using macOS or Linux? Choose your platform above for source commands.
          Keep the checkout after linking.
        </p>
        <h2>Choose your tutor</h2>
        <p>
          Authorize plan usage for an{" "}
          <Link href="/docs/chatgpt">eligible ChatGPT subscription</Link> or
          connect <Link href="/docs/ollama">Ollama</Link>. Models and usage
          limits depend on your plan and hardware. Open cached lessons and
          reviews offline.
        </p>
        <h2>Optional voice</h2>
        <p>
          <Link href="/docs/live-tutor">Local speech setup</Link> downloads
          several GB. Check Python, audio and GPU requirements first. For device
          errors use the <Link href="/docs/audio">speaker guide</Link>.
        </p>
        <h2>Upgrading safely</h2>
        <p>
          Create a separate <Link href="/docs/backup">encrypted backup</Link>,
          close all sessions and follow the{" "}
          <Link href="/docs/updating">update guide</Link>. A matching hash
          checks file integrity. It cannot authenticate a publisher
          independently of GitHub.
        </p>
      </div>
    </div>
  );
}
