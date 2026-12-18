import { origin } from "../lib/links";
import { published } from "../lib/releases";
import { guides } from "../content/guides";
export const revalidate = 1800;
export default async function sitemap() {
  return [
    "",
    "features",
    "download",
    "about",
    "privacy",
    "security",
    "license",
    "community",
    "changelog",
    "roadmap",
    ...guides.map((g) => "docs/" + g[0]),
    ...(await published()).releases.map((r) => "changelog/" + r.tag),
  ].map((p) => ({ url: origin + "/" + p }));
}
