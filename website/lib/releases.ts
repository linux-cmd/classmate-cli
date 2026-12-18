import "server-only";
import { unstable_cache } from "next/cache";
import known from "../content/published.json";
import { safe, parse } from "./data.mjs";
export type Release = ReturnType<typeof parse>[number];
type Source = {
  etag: string;
  releases: Release[];
  manual: string;
  changes: string;
};
let previous: Source = known;
export const published = unstable_cache(
  async (): Promise<Source> => (previous = await safe(previous)),
  ["published", known.etag],
  { revalidate: 1800 },
);
