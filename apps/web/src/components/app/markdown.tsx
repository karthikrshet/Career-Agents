import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Raw HTML is not rendered, images are left out and links open in a new tab. */
export const Markdown = memo(function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-app">
      <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={{ a: ({ href, children: text }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow">{text}</a> }}>
        {children}
      </ReactMarkdown>
    </div>
  );
});
