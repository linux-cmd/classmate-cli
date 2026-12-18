# ClassMate CLI website

[Production](https://classmate-cli.vercel.app/) · [Desktop capture](captures/home1440.png) · [Mobile capture](captures/home390.png) · [Dark mode](captures/dark.png) · [Downloads](captures/download1440.png)

This directory is an independent Next.js app. Use Node 24 or 26, npm and local Chrome. From website run the following.

```sh
npm ci
npm run dev
```

For a production check run npm run check, npm test, npm run build and npm run browser. The browser test starts its own loopback server on port 3398. SITE can point to a deployed origin. Review the captures under test-results. The tests cover the sitemap, internal links, both themes, narrow navigation, clipboard, docs search, simulation, screenshot selection, download options and selected axe checks.

## Release workflow

GitHub Releases supplies metadata including draft state, previews, uploaded asset names, sizes and checksums. The server checks up to 100 recent releases every 30 minutes on demand. HTML can remain cached through a revalidation cycle. No API token is required. Requests have fixed origins, deadlines, byte limits and redirect rejection. On failure the app keeps its in-process snapshot or the checked-in content/published.json. The public /api/releases feed exposes public release fields only.

Run npm run refresh to update the fallback from GitHub. The tag supplies README and CHANGELOG content. Keep release tags immutable. On published or edited releases the Website workflow tests the refreshed snapshot, then commits a changed fallback to main if branch policy permits it. Otherwise rerun manually or submit the reviewed manifest via pull request. A release tag must contain the website workflow and sources for release CI. The site revalidates independently.

Update content/milestones.ts explicitly with state and version. Add reviewed screenshots from ../docs to public/screens and map their original tags in content/scenes.ts. Check content/guides.ts against tagged headings, review any new installer naming conventions in lib/data.mjs and confirm platform requirements and signing status. Keep preview limitations visible. Regenerate brand images via node scripts/brand.mjs after building. See [BRAND.md](BRAND.md).

## Deployment

Use only the separate classmate-cli Vercel project connected to linux-cmd/classmate-cli with root website and Next.js defaults. Production tracks main. Set NEXT_PUBLIC_SITE_URL only to a verified canonical HTTPS origin when changing the production alias.

For cli.classmateai.app the domain administrator should add the subdomain to this project and use the CNAME target Vercel displays. At inspection Spaceship hosted DNS and Vercel recommended a CNAME at host cli pointing to cname.vercel-dns.com. Leave apex and www untouched. Confirm HTTPS and canonical metadata after verification. The parent platform can then add a public navigation link labeled ClassMate CLI. No parent application changes are required.