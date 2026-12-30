import { PauseCircle, ShieldCheck } from "lucide-react";

/** Shows whether the assistant is active or paused, with the switch that changes it. */
export function SharingPauseBar({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <div
      className={`mb-5 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${paused ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}
    >
      <p role="status" className={`inline-flex items-center gap-2 text-sm ${paused ? "text-amber-900" : "text-emerald-800"}`}>
        {paused ? <PauseCircle size={18} className="shrink-0" /> : <ShieldCheck size={18} className="shrink-0" />}
        <span>
          <strong>{paused ? "Assistant paused." : "Assistant active."}</strong> {paused ? "Not listening, and no answers are created or shown." : "Pause it before you share your screen."}
        </span>
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={paused}
        onClick={onToggle}
        className="inline-flex shrink-0 items-center justify-center gap-3 rounded-xl border border-slate-900/10 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm"
      >
        Pause for Sharing
        <span aria-hidden className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition ${paused ? "justify-end bg-amber-500" : "justify-start bg-slate-300"}`}>
          <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
        </span>
      </button>
    </div>
  );
}

export function PausedNotice() {
  return (
    <div className="card p-10 text-center">
      <p className="font-display text-lg font-semibold text-slate-900">You can share your screen now</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
        Your session and settings are saved. Turn off Pause for Sharing when you finish. The session timer keeps running while paused.
      </p>
    </div>
  );
}
