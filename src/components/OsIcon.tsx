import type { PlatformId } from "@/lib/downloads";

// Simple monochrome marks that follow currentColor.
export function OsIcon({ os, size = 18, className = "" }: { os: PlatformId; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", className, "aria-hidden": true, fill: "currentColor" } as const;

  if (os === "windows")
    return (
      <svg {...common}>
        <path d="M3 5.1 10.4 4v7.3H3V5.1Zm8.4-1.2L21 2.5v8.8h-9.6V3.9ZM3 12.7h7.4V20L3 18.9v-6.2Zm8.4 0H21v8.8l-9.6-1.4v-7.4Z" />
      </svg>
    );

  return (
      <svg {...common}>
        <path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7ZM14.2 5.6c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2-.5 2.7-1.3Z" />
      </svg>
    );
}
