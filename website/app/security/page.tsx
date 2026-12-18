import { Intro, End } from "../../components/common";
import { meta } from "../../lib/links";
import { MD } from "../../components/markdown";
export const metadata = meta(
  "Security and reporting",
  "security",
  "Keep private learning data and vulnerability details out of public issues.",
);
export default function Page() {
  return (
    <div className="shell">
      <Intro label="ClassMate / security" title="Security and reporting">
        Keep private learning data and vulnerability details out of public
        issues.
      </Intro>
      <div className="read">
        <MD
          tag="main"
          text={
            "## Report privately\n\nOpen the [repository security page](https://github.com/linux-cmd/classmate-cli/security). Use private vulnerability reporting if offered. Otherwise [request a private contact channel](https://github.com/linux-cmd/classmate-cli/issues/new?template=security.md) with no technical details, exploit, attachments or personal information. Wait for a trusted maintainer to confirm a private route.\n\n## Before you install\n\nFollow official GitHub release links and compare the SHA-256 value. The Windows preview is unsigned. Keep operating system protections enabled. Use only trusted source checkouts and voice environments.\n\n## When studying\n\nCheck AI suggestions, especially generated grading keys. The browser studio restricts Python exercises and uses temporary local sessions. Keep studio URLs private. Never paste account tokens into prompts or diagnostics. Back up records before installing a preview.\n\n[Read the privacy guide](/privacy) · [Check release limitations](https://github.com/linux-cmd/classmate-cli/blob/main/BUILD_STATUS.md)"
          }
        />
      </div>
    </div>
  );
}
