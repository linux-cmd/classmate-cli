import "@fontsource-variable/inter";
import "@fontsource-variable/literata";
import "@fontsource-variable/literata/wght-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import Link from "next/link";
import { Nav, Brand } from "../components/nav";
import { origin, repo, web } from "../lib/links";
export const metadata = {
  metadataBase: new URL(origin),
  title: { default: "ClassMate CLI", template: "%s · ClassMate CLI" },
  creator: "Abhijay Panwar",
  authors: [{ name: "Abhijay Panwar" }],
  twitter: { card: "summary_large_image" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch{}",
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Nav />
        <main id="main">{children}</main>
        <footer>
          <div className="shell foot">
            <div>
              <Brand />
              <p>
                Created by <Link href="/about">Abhijay Panwar</Link>.
              </p>
            </div>
            {Object.entries({
              Product: {
                Features: "/features",
                Download: "/download",
                Roadmap: "/roadmap",
                "ClassMate Web": web,
              },
              Resources: {
                Documentation: "/docs",
                Releases: "/changelog",
                GitHub: repo,
                Community: "/community",
              },
              Project: {
                About: "/about",
                Privacy: "/privacy",
                Security: "/security",
                Licenses: "/license",
              },
            }).map(([title, links]) => (
              <div key={title}>
                <b>{title}</b>
                {Object.entries(links).map(([label, url]) => (
                  <Link key={url} href={url}>
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </footer>
      </body>
    </html>
  );
}
