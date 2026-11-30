"use client";

import Link from "next/link";
import { useActiveFirm } from "@/lib/firm";

/** One line above the cockpit when the firm's plan needs attention. Silent otherwise. */
export default function TrialBanner() {
  const f = useActiveFirm();
  if (!f.id || f.plan === "owner" || f.status === "active" && !f.cancelAtPeriodEnd) return null;
  const days = f.trialEndsAt ? Math.ceil((new Date(f.trialEndsAt).getTime() - Date.now()) / 864e5) : 0;
  let text = "", tone = "bg-amber-50 text-amber-900 border-amber-200";
  if (!f.canWrite) { text = f.status === "trialing" ? "Your free trial has ended. Your records are safe and readable; choose a plan to keep working." : "This firm has no active plan. Records are read-only until a plan is chosen."; tone = "bg-red-50 text-red-900 border-red-200"; }
  else if (f.status === "trialing") { if (f.hasBilling) return null; text = `Free trial: ${days} day${days === 1 ? "" : "s"} left on ${f.planName}.`; tone = "bg-brand-soft text-brand-deep border-paper-line"; }
  else if (f.status === "past_due") text = "Your last payment didn't go through. Stripe will retry; update your card to avoid interruption.";
  else if (f.cancelAtPeriodEnd && f.currentPeriodEnd) text = `Your plan ends on ${new Date(f.currentPeriodEnd).toLocaleDateString()}.`;
  else return null;
  return (
    <div role="status" className={`flex items-center gap-3 border-b print:hidden px-4 py-1.5 text-xs ${tone}`}>
      <span>{text}</span>
      {(f.role === "owner") && <Link href="/billing" className="font-medium underline">{f.canWrite ? "Choose a plan" : "Go to Billing"}</Link>}
      {f.role !== "owner" && !f.canWrite && <span>Ask the firm's owner to choose a plan.</span>}
    </div>
  );
}
