/** The dragon from the Dragon AI brand video: a blue dragon curling into a "C". */
export function DragonMark({ className = "h-8 w-8" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/dragon-logo.png" alt="" aria-hidden="true" className={`${className} object-contain`} />;
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <DragonMark className="h-9 w-9" />
      <span className="font-display text-lg font-bold tracking-tight text-slate-900">
        Dragon<span className="text-gradient"> AI</span>
      </span>
    </span>
  );
}
