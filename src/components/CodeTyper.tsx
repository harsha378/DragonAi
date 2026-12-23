"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Keyboard, Play, RotateCcw } from "lucide-react";
import { Reveal } from "./Reveal";

const CODE = `def two_sum(nums: list[int], target: int) -> list[int]:
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []`;

const POINTS = [
  "Reads the problem from your screen, no copy-paste needed",
  "Writes idiomatic code in 20+ languages",
  "Types at a human pace with natural pauses",
  "Explains time and space complexity so you can talk it through",
];

export function CodeTyper() {
  const [chars, setChars] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!running) return;
    if (chars >= CODE.length) {
      setRunning(false);
      return;
    }
    // Vary the delay so it feels like a person typing, with longer pauses at line ends.
    const ch = CODE[chars];
    const delay = ch === "\n" ? 260 : ch === " " ? 35 : 22 + Math.random() * 45;
    timer.current = setTimeout(() => setChars((c) => c + 1), delay);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [running, chars]);

  const start = () => {
    setChars(0);
    setRunning(true);
  };

  const done = chars >= CODE.length;

  return (
    <section id="code-typer" className="relative scroll-mt-20 py-28">
      <div className="container-x grid grid-cols-1 items-center gap-14 lg:grid-cols-2 [&>*]:min-w-0">
        <Reveal>
          <span className="eyebrow">
            <Keyboard size={13} /> Auto Code-Typer
          </span>
          <h2 className="section-title mt-5">
            Coding round? <br />
            <span className="text-gradient">Dragon writes. You ship.</span>
          </h2>
          <p className="section-sub">
            Press one shortcut. Dragon Vision captures the problem, generates a clean, runnable solution, and types it
            into CoderPad, HackerRank, LeetCode or your IDE character by character.
          </p>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-slate-700">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/15">
                  <Check size={12} className="text-brand-600" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.15}>
          <div className="card overflow-hidden border-slate-900/10 bg-slate-50/90 shadow-glow-lg">
            <div className="flex items-center justify-between border-b border-slate-900/[0.06] px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-slate-900/10" />
                  <span className="h-3 w-3 rounded-full bg-slate-900/10" />
                  <span className="h-3 w-3 rounded-full bg-slate-900/10" />
                </div>
                <span className="font-mono text-xs text-slate-500">solution.py</span>
              </div>
              <button
                onClick={start}
                disabled={running}
                className="flex items-center gap-1.5 rounded-lg bg-brand-500/15 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-500/25 disabled:opacity-50"
              >
                {done ? <RotateCcw size={12} /> : <Play size={12} />}
                {running ? "Typing…" : done ? "Replay" : "Run Code-Typer"}
              </button>
            </div>

            <pre className="min-h-[260px] overflow-x-auto p-5 font-mono text-[13px] leading-6">
              <code>
                {CODE.slice(0, chars)
                  .split("\n")
                  .map((line, i, arr) => (
                    <div key={i} className="flex">
                      <span className="mr-5 w-4 select-none text-right text-slate-400">{i + 1}</span>
                      <span className="whitespace-pre text-slate-800">
                        <Highlight line={line} />
                        {i === arr.length - 1 && <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-brand-500" />}
                      </span>
                    </div>
                  ))}
                {chars === 0 && (
                  <span className="text-slate-500">
                    {"# Click \"Run Code-Typer\" to watch Dragon type a solution"}
                  </span>
                )}
              </code>
            </pre>

            <div className="flex items-center justify-between border-t border-slate-900/[0.06] px-4 py-2.5 font-mono text-[11px] text-slate-500">
              <span>Python 3.12</span>
              <span className={done ? "text-emerald-600" : ""}>{done ? "✓ O(n) time · O(n) space" : "Ctrl + Shift + C to trigger"}</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const KEYWORDS = new Set(["def", "for", "in", "if", "return", "int", "list"]);

function Highlight({ line }: { line: string }) {
  return (
    <>
      {line.split(/(\s+|[()[\]{}:,.\->=])/).map((tok, i) => {
        if (KEYWORDS.has(tok)) return <span key={i} className="text-brand-600">{tok}</span>;
        if (tok === "enumerate") return <span key={i} className="text-volt-700">{tok}</span>;
        if (/^\d+$/.test(tok)) return <span key={i} className="text-accent-600">{tok}</span>;
        return <span key={i}>{tok}</span>;
      })}
    </>
  );
}
