"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, GraduationCap, LayoutDashboard, ListVideo, UserRound, Radio } from "lucide-react";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/live", label: "Live session", icon: Radio },
  { href: "/mock", label: "Mock interview", icon: GraduationCap },
  { href: "/interviews", label: "Interviews", icon: ListVideo },
  { href: "/buy", label: "Buy credits", icon: CreditCard },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function SideNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => {
        const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active ? "bg-brand-500/[0.12] text-brand-700" : "text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900"
            }`}
          >
            <n.icon size={18} className={active ? "text-brand-600" : ""} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-900/[0.06] bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <div className="grid grid-cols-6">
        {NAV.map((n) => {
          const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-brand-700" : "text-slate-500"}`}
            >
              <n.icon size={20} />
              {n.label.replace(/ (credits|session|interview)$/, "")}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
