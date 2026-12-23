import { useId } from "react";

export function DragonMark({ className = "h-8 w-8" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="10" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1d4ed8" />
          <stop offset="0.5" stopColor="#2563eb" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {/* Flame-shaped dragon head: horn at the top, jaw to the right */}
      <path
        fill={`url(#${id}-g)`}
        d="M30 3c2 7 7 11 13 14 7 3.5 12 9.5 13 17 .6 4.4-.4 8.3-2.4 11.6L60 50l-9.2-.4C46.6 55.6 40 59.6 32 60c4.6-4.4 5.8-9.4 4-14-1.2 5.6-5.4 9.6-11.6 11 2.6-4 2.6-8.4.2-12.2C21 40 16 37 13.6 31.4 11 25.2 12.4 18.4 17.6 14c-.8 5.2.6 9.4 4.4 12-1.8-9 1.4-17.4 8-23z"
      />
      {/* Eye */}
      <path fill="#0f172a" d="M37 30.5c2.6-2.6 6.4-3.4 9.6-2-1.4 3.4-4.8 5.6-8.6 5.4-.6-1.2-.9-2.3-1-3.4z" />
      <circle cx="42.6" cy="30.4" r="1.1" fill="#ffffff" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <DragonMark className="h-8 w-8 drop-shadow-[0_0_12px_rgba(37,99,235,0.55)]" />
      <span className="font-display text-lg font-bold tracking-tight text-slate-900">
        Dragon<span className="text-gradient"> AI</span>
      </span>
    </span>
  );
}
