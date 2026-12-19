import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { copyText } from "../lib/clipboard";
import { CheckIcon, CopyIcon } from "./Icons";

// react-markdown by default raw HTML render NAHI karta — isliye AI ke jawab me
// koi <script> ya HTML aaye to bhi wo sirf text banke dikhega (XSS se safe).

// hast (HTML tree) node se plain text nikaalo — copy button ke liye
function nodeText(node) {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return (node.children || []).map(nodeText).join("");
}

function CodeBlock({ node, children }) {
  const [copied, setCopied] = useState(false);
  const codeNode = node?.children?.find((c) => c.tagName === "code");
  const className = codeNode?.properties?.className || [];
  const langClass = className.find((c) => String(c).startsWith("language-"));
  const lang = langClass ? String(langClass).replace("language-", "") : "code";
  const text = nodeText(codeNode).replace(/\n$/, "");

  async function handleCopy() {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  return (
    <div className="code-block group/code my-4 overflow-hidden rounded-xl border border-zinc-800 bg-[#0d1117]">
      {/* Upar ki patti: language ka naam + copy button */}
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/80 px-4 py-1.5 text-xs text-zinc-400">
        <span className="font-mono lowercase">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-10 items-center gap-1.5 rounded-md px-2.5 transition pointer-fine:min-h-8 hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-violet-400"
          aria-label={copied ? "Code copied" : "Copy code"}
        >
          {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed">{children}</pre>
    </div>
  );
}

const components = {
  pre: CodeBlock,
  // Links naye tab me khulein aur opener access na mile
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  // Badi tables mobile pe horizontally scroll hon, page na faile
  table: ({ node: _node, ...props }) => (
    <div className="my-4 overflow-x-auto">
      <table {...props} />
    </div>
  ),
};

function Markdown({ content }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false }]]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

// memo — sirf content badle tabhi dobara render ho (streaming me baaki messages re-render na hon)
export default memo(Markdown);
