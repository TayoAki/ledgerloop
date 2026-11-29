import Link from "next/link";
import { Check } from "lucide-react";
import { PAID_PLANS, TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Pricing — LedgerLoop" };

const FEATURES: Record<string, string[]> = {
  solo: ["Up to 25 active clients", "1 person", "All 25 agentic workflows", "Review queue with bulk approve", "Independent Checker on every close"],
  practice: ["Up to 75 active clients", "3 people", "Everything in Solo", "Team roles: owner, admin, member", "Standing rules and close scheduling"],
  firm: ["Unlimited active clients", "10 people", "Everything in Practice", "Connect your own OpenBot", "Priority support"],
};

export default function Pricing() {
  return (
    <main className="min-h-screen bg-paper px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-white">LL</span> LedgerLoop</span>
          <Link href="/login" className="text-sm font-medium text-brand">Sign in</Link>
        </div>
        <h1 className="mt-10 text-center text-3xl font-semibold text-ink">Run a bigger practice without a bigger week</h1>
        <p className="mx-auto mt-3 max-w-2xl text-center text-ink-soft">AI agents do the reconciliations, closes, chasing and drafting. You review and approve. {TRIAL_DAYS}-day free trial on every plan, no card needed to start.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {PAID_PLANS.map((p) => (
            <div key={p.id} className={`flex flex-col rounded-xl border bg-paper-card p-6 ${p.id === "practice" ? "border-brand shadow-md" : "border-paper-line"}`}>
              {p.id === "practice" && <span className="mb-2 self-start rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-deep">Most popular</span>}
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p className="text-sm text-ink-soft">{p.blurb}</p>
              <p className="mt-4"><span className="text-3xl font-semibold">${p.price}</span><span className="text-sm text-ink-soft"> / month</span></p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {FEATURES[p.id].map((f) => <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-brand" />{f}</li>)}
              </ul>
              <Link href={`/signup?plan=${p.id}`} className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-brand text-sm font-medium text-white hover:bg-brand-deep">Start free trial</Link>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-ink-soft">Prices in USD, billed monthly. Change or cancel any time from Billing. Active clients exclude leads and clients being offboarded.</p>
      </div>
    </main>
  );
}
