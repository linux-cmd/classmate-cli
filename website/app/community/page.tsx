import { Intro, End } from "../../components/common";
import { meta } from "../../lib/links";
import { MD } from "../../components/markdown";
export const metadata = meta(
  "Build with ClassMate",
  "community",
  "Found a rough edge in a lesson or a better way to teach a topic? Start with a small, reproducible example.",
);
export default function Page() {
  return (
    <div className="shell">
      <Intro label="ClassMate / community" title="Build with ClassMate">
        Found a rough edge in a lesson or a better way to teach a topic? Start
        with a small, reproducible example.
      </Intro>
      <div className="read">
        <MD
          tag="main"
          text={
            "## Join the project\n\n[View source and star on GitHub](https://github.com/linux-cmd/classmate-cli) · [Release notes](/changelog) · [Contribution guide](https://github.com/linux-cmd/classmate-cli/blob/main/CONTRIBUTING.md)\n\nUse [GitHub Issues](https://github.com/linux-cmd/classmate-cli/issues) to reach Abhijay Panwar and other contributors about the project. [Founder profile](https://github.com/linux-cmd)\n\n## Give feedback\n\n- [Report a bug](https://github.com/linux-cmd/classmate-cli/issues/new?template=bug.md)\n- [Request a feature](https://github.com/linux-cmd/classmate-cli/issues/new?template=feature.md)\n- [Get installation help](https://github.com/linux-cmd/classmate-cli/issues/new?template=installation.md)\n- [Report a speech or audio issue](https://github.com/linux-cmd/classmate-cli/issues/new?template=voice.md)\n- [Correct the documentation](https://github.com/linux-cmd/classmate-cli/issues/new?template=docs.md)\n- [Report a security concern safely](/security)\n\n## Share less when reporting\n\nInclude the version, operating system and steps using fictional content. Replace names, device paths, school URLs and IDs with placeholders. Remove credentials, transcripts, backups, raw logs and recordings. Check the full screenshot before posting."
          }
        />
      </div>
    </div>
  );
}
