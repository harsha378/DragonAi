import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="relative z-10 flex min-h-screen flex-col overflow-hidden">
        <div className="bg-grid absolute inset-0 -z-10" />
        <div className="absolute left-1/2 top-[-300px] -z-10 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.22),transparent_70%)] blur-2xl" />

        <header className="container-x flex h-16 items-center">
          <Link href="/" aria-label="Dragon AI home">
            <Logo />
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>

        <footer className="pb-6 text-center text-xs text-slate-400">🔒 Encrypted · Your data is never sold</footer>
      </div>
    </>
  );
}
