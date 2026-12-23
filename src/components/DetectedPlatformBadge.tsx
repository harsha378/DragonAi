"use client";

import { useEffect, useState } from "react";
import { detectPlatform, getPlatform, type PlatformId } from "@/lib/downloads";
import { OsIcon } from "./OsIcon";

export function DetectedPlatformBadge() {
  const [os, setOs] = useState<PlatformId | null>(null);
  useEffect(() => setOs(detectPlatform()), []);
  if (!os) return null;

  return (
    <a
      href={`#${os}`}
      className="mt-7 inline-flex items-center gap-2 rounded-full border border-slate-900/10 bg-slate-900/[0.03] px-4 py-2 text-sm text-slate-700 transition hover:border-brand-500/40"
    >
      <OsIcon os={os} size={15} className="text-brand-700" />
      Looks like you&apos;re on <strong className="font-semibold text-slate-900">{getPlatform(os).name}</strong>
      <span className="text-brand-700">↓</span>
    </a>
  );
}
