"use client";

import { isValidElement, useEffect, useState } from "react";
import type { Components } from "react-markdown";

const MERMAID_SCRIPT_ID = "mermaid-script";
const MERMAID_CDN_URL = "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js";

let mermaidIdCounter = 0;

interface MermaidApi {
  initialize: (config: Record<string, unknown>) => void;
  render: (id: string, code: string) => Promise<{ svg: string }>;
}

function getMermaid(): MermaidApi | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { mermaid?: MermaidApi }).mermaid;
}

function ensureMermaidScript() {
  if (typeof document === "undefined") return;
  if (document.getElementById(MERMAID_SCRIPT_ID)) return;

  const script = document.createElement("script");
  script.id = MERMAID_SCRIPT_ID;
  script.src = MERMAID_CDN_URL;
  script.async = true;
  script.onload = () => {
    try {
      getMermaid()?.initialize({
        startOnLoad: false,
        theme: "dark",
        securityLevel: "loose",
      });
    } catch (err) {
      console.error("Failed to initialize mermaid", err);
    }
  };
  document.body.appendChild(script);
}

/**
 * Renders a Mermaid diagram string into an SVG using the Mermaid CDN runtime.
 */
export function MermaidDiagram({ code }: { code: string }) {
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const uniqueId = `mermaid-diagram-${++mermaidIdCounter}`;

    ensureMermaidScript();

    const renderChart = async () => {
      try {
        const m = getMermaid();
        if (!m) {
          retryTimer = setTimeout(renderChart, 100);
          return;
        }

        m.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "loose",
        });

        const { svg: svgText } = await m.render(uniqueId, code);
        if (isMounted) {
          setSvg(svgText);
          setError(null);
        }
      } catch (err) {
        console.error("Mermaid rendering failed:", err);
        if (isMounted) {
          setError("Failed to render diagram. Please check Mermaid syntax.");
        }
        const badEl = document.getElementById(uniqueId);
        if (badEl) {
          badEl.remove();
        }
      }
    };

    renderChart();

    return () => {
      isMounted = false;
      if (retryTimer) {
        clearTimeout(retryTimer);
      }
    };
  }, [code]);

  if (error) {
    return (
      <div className="my-6 p-4 bg-rose-950/20 border border-rose-900/30 text-rose-400 rounded-xl font-mono text-xs leading-relaxed">
        <p className="font-bold mb-1">Mermaid Syntax Error:</p>
        <pre className="whitespace-pre-wrap !bg-transparent !border-0 !p-0 !m-0 !shadow-none">{code}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="my-6 p-6 bg-slate-950/50 border border-slate-800 rounded-xl flex justify-center items-center">
        <div className="animate-pulse text-xs text-slate-500 font-bold uppercase tracking-wider">
          Generating diagram flow...
        </div>
      </div>
    );
  }

  return (
    <div
      className="mermaid-svg-container not-prose my-6 bg-slate-950/50 p-6 border border-slate-800 rounded-xl flex justify-center overflow-x-auto shadow-inner"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

const MERMAID_CLASS_RE = /(?:^|\s)language-mermaid(?:\s|$)/;

/**
 * ReactMarkdown `components` map that renders ```mermaid fenced blocks as diagrams
 * without wrapping them in <pre>.
 */
export const mermaidMarkdownComponents: Components = {
  pre({ children, ...props }) {
    const child = Array.isArray(children) ? children[0] : children;
    if (
      isValidElement<{ className?: string }>(child) &&
      MERMAID_CLASS_RE.test(child.props?.className || "")
    ) {
      return <>{children}</>;
    }
    return <pre {...props}>{children}</pre>;
  },
  code({ className, children, ...props }) {
    if (MERMAID_CLASS_RE.test(className || "")) {
      const codeText = String(children).replace(/\n$/, "");
      return <MermaidDiagram code={codeText} />;
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
};
