import { published } from "../../../lib/releases";
export const revalidate = 1800;
export async function GET() {
  const { releases } = await published();
  return Response.json({
    latest: releases[0],
    stable: releases.find((r) => !r.preview),
    preview: releases.find((r) => r.preview),
    releases,
  });
}
