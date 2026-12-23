import Link from "next/link";
import { Coins, LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { Logo } from "@/components/Logo";
import { MobileNav, SideNav } from "@/components/app/AppNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-slate-900/[0.06] bg-slate-50/50 p-5 lg:flex">
        <Link href="/" className="mb-8 px-2" aria-label="Dragon AI home">
          <Logo />
        </Link>
        <SideNav />

        <div className="mt-auto space-y-3">
          <Link href="/buy" className="card block p-4 transition hover:border-brand-500/30">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Coins size={14} className="text-volt-600" /> Credits
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900">{user.credits}</div>
            <div className="mt-1 text-xs text-brand-700">Top up →</div>
          </Link>
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-slate-900">{user.name}</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
            </div>
            <form action={logout}>
              <button type="submit" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900/[0.05] hover:text-slate-900" aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-900/[0.06] bg-white/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/" aria-label="Dragon AI home">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/buy" className="flex items-center gap-1.5 rounded-full border border-volt-400/25 bg-volt-400/10 px-3 py-1 text-xs font-semibold text-volt-700">
            <Coins size={13} /> {user.credits}
          </Link>
          <form action={logout}>
            <button type="submit" className="rounded-lg p-2 text-slate-600" aria-label="Sign out">
              <LogOut size={18} />
            </button>
          </form>
        </div>
      </header>

      <main className="min-w-0 px-4 pb-28 pt-6 sm:px-8 lg:px-10 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <MobileNav />
    </div>
  );
}
