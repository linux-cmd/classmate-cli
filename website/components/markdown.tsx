import Markdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import highlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import { repo } from "../lib/links";
export function MD({ text, tag }: { text: string; tag: string }) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[gfm, math]}
      rehypePlugins={[
        [katex, { trust: false, maxExpand: 300, maxSize: 10 }],
        highlight,
      ]}
      components={{
        img: () => null,
        table: ({ children }) => (
          <div className="scroll">
            <table>{children}</table>
          </div>
        ),
        a: ({ href, children }) => {
          if (
            tag === "main" &&
            href?.match(/^\/[a-z/-]+$/) &&
            !href.startsWith("//")
          )
            return <a href={href}>{children}</a>;
          try {
            const url = new URL(
              href || "",
              repo + "/blob/" + tag + "/README.md",
            );
            if (url.protocol === "https:" && !url.username && !url.password)
              return (
                <a href={url.href} rel="noreferrer">
                  {children}
                </a>
              );
          } catch {}
          return <>{children}</>;
        },
      }}
    >
      {text}
    </Markdown>
  );
}
