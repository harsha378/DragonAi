"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked (e.g. insecure context); the command is still selectable.
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-900/[0.06] bg-white py-1.5 pl-3 pr-1.5">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-slate-700">
        <span className="select-none text-brand-600">$ </span>
        {command}
      </code>
      <button
        onClick={copy}
        className="shrink-0 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-900/[0.06] hover:text-slate-900"
        aria-label={copied ? "Copied" : "Copy command"}
      >
        {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
      </button>
    </div>
  );
}
