import { Intro, End } from "../../components/common";
import { meta } from "../../lib/links";
import { MD } from "../../components/markdown";
export const metadata = meta(
  "Licenses and credits",
  "license",
  "The ClassMate source license and third-party terms apply separately.",
);
export default function Page() {
  return (
    <div className="shell">
      <Intro label="ClassMate / license" title="Licenses and credits">
        The ClassMate source license and third-party terms apply separately.
      </Intro>
      <div className="read">
        <MD
          tag="main"
          text={
            "## ClassMate CLI\n\nRead the [MIT license](https://github.com/linux-cmd/classmate-cli/blob/main/LICENSE) for the original application code and the [third-party notices](https://github.com/linux-cmd/classmate-cli/blob/main/THIRD_PARTY_NOTICES.md) for components and assets.\n\n## ChatGPT DevKit\n\nThe official [Sign in with ChatGPT DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit) has separate **noncommercial** terms. The Windows preview includes the DevKit. The source build fetches a pinned revision. Review its terms before using or redistributing these builds.\n\n## Optional components\n\nSpeech engines, models, voices and studio runtimes have their own licenses. Review them before downloading. The website uses self-hosted Inter, Literata and JetBrains Mono fonts under the SIL Open Font License. See [website credits](https://github.com/linux-cmd/classmate-cli/blob/main/website/BRAND.md)."
          }
        />
        <p>
          <a href="/brand/LICENSES.txt">Font and icon licenses</a>
        </p>
      </div>
    </div>
  );
}
