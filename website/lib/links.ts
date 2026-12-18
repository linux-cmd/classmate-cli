export const repo = "https://github.com/linux-cmd/classmate-cli",
  founder = "https://github.com/linux-cmd",
  web = "https://www.classmateai.app/",
  origin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://" +
      (process.env.VERCEL_PROJECT_PRODUCTION_URL || "classmate-cli.vercel.app");
export function meta(title: string, slug: string, description: string) {
  return {
    title,
    description,
    alternates: { canonical: "/" + slug },
    openGraph: {
      title,
      description,
      url: "/" + slug,
      images: ["/brand/social.png"],
    },
  };
}
