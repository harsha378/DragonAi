"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PLATFORMS, detectPlatform, type PlatformId } from "@/lib/downloads";
import { OsIcon } from "./OsIcon";

/**
 * One button per OS. The visitor's detected OS gets the primary style and moves first.
 * Each button goes to that platform's section of /download so the user can pick a format.
 */
export function DownloadButtons({ size = "lg", className = "" }: { size?: "lg" | "sm"; className?: string }) {
  const [detected, setDetected] = useState<PlatformId | null>(null);
  useEffect(() => setDetected(detectPlatform()), []);

  const ordered = detected ? [...PLATFORMS].sort((a, b) => Number(b.id === detected) - Number(a.id === detected)) : PLATFORMS;
  const pad = size === "lg" ? "px-6 py-3.5 text-base" : "!py-2.5";

  return (
    <div className={`flex flex-col gap-3 sm:flex-row sm:flex-wrap ${className}`}>
      {ordered.map((p) => {
        const primary = detected ? p.id === detected : p.id === "windows";
        return (
          <Link key={p.id} href={`/download#${p.id}`} className={`${primary ? "btn-primary" : "btn-ghost"} ${pad} flex-1 sm:flex-none`}>
            <OsIcon os={p.id} size={size === "lg" ? 18 : 16} />
            {size === "lg" ? `Download for ${p.name}` : p.name}
          </Link>
        );
      })}
    </div>
  );
}
