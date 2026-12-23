import type { Metadata } from "next";
import { Coins, Lock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { demoCheckoutAllowed } from "@/lib/payments";
import { getPlan } from "@/lib/plans";
import { Checkout } from "@/components/app/Checkout";
import { PageHeader, Panel, formatDate } from "@/components/app/ui";

export const metadata: Metadata = { title: "Buy credits · Dragon AI" };

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-emerald-500/10 text-emerald-600 border-emerald-500/25",
  created: "bg-slate-900/[0.04] text-slate-600 border-slate-900/10",
  failed: "bg-accent-500/10 text-accent-600 border-accent-500/25",
};
const STATUS_LABEL: Record<string, string> = { paid: "Paid", created: "Pending", failed: "Failed" };

export default async function BuyPage() {
  const user = await requireUser();
  const payments = await db.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 });

  return (
    <>
      <PageHeader
        title="Buy credits"
        subtitle="One credit covers one interview session. No subscription, and nothing auto-renews."
        action={
          <div className="flex items-center gap-2 rounded-xl border border-volt-400/25 bg-volt-400/10 px-4 py-2 text-sm text-volt-700">
            <Coins size={16} /> You have <strong className="font-semibold">{user.credits}</strong> credit{user.credits === 1 ? "" : "s"}
          </div>
        }
      />

      <Checkout demoMode={demoCheckoutAllowed()} />

      <p className="mt-6 flex items-center gap-2 text-xs text-slate-500">
        <Lock size={12} /> Secure checkout via Razorpay: UPI, cards and net banking. INR prices include 18% GST.
      </p>

      <Panel title="Payment history" className="mt-10">
        {payments.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No payments yet.</p>
        ) : (
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-900/[0.06] text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Plan</th>
                  <th className="px-6 py-3 font-medium">Credits</th>
                  <th className="px-6 py-3 font-medium">Amount</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.04]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-3.5 text-slate-600">{formatDate(p.createdAt)}</td>
                    <td className="px-6 py-3.5 text-slate-900">
                      {getPlan(p.planId)?.name ?? p.planId}
                      {p.provider === "demo" && <span className="ml-2 text-[10px] uppercase text-slate-500">demo</span>}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">+{p.credits}</td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {new Intl.NumberFormat(p.currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency: p.currency }).format(p.amount / 100)}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status] ?? STATUS_STYLE.created}`}>
                        {STATUS_LABEL[p.status] ?? p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
