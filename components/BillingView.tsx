"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Card, SectionTitle, Button, Badge, Meter } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { api, useActiveFirm, useFirms } from "@/lib/firm";
import { PAID_PLANS, type PlanId } from "@/lib/plans";

const STATUS: Record<string, string> = { trialing: "Free trial", active: "Active", past_due: "Payment failed, retrying", canceled: "Canceled", unpaid: "Unpaid", incomplete: "Waiting for payment", complimentary: "Free" };
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

export default function BillingView({ enabled, flags }: { enabled: boolean; flags: { success?: string; canceled?: string; changed?: string; choose?: string } }) {
  const firm = useActiveFirm();
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState("");
  const owner = firm.role === "owner";

  useEffect(() => {
    if (flags.success) toast("Thanks! Your plan is being set up.");
    if (flags.changed) toast("Plan changed");
    if (flags.canceled) toast("No changes made");
    // Stripe confirms by webhook a moment later: refresh a few times so the page catches up.
    if (flags.success || flags.changed) { let n = 0; const t = setInterval(() => { void useFirms.getState().refresh(); if (++n > 5) clearInterval(t); }, 1500); return () => clearInterval(t); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function go(path: string, body: object, key: string) {
    setBusy(key);
    try { const r = await api<{ url: string }>(path, { method: "POST", body: JSON.stringify(body) }); window.location.href = r.url; }
    catch (e) { toast((e as Error).message); setBusy(""); }
  }

  const header = <PageHeader title="Billing" subtitle={`${firm.name} · ${STATUS[firm.status] ?? firm.status}`} />;
  if (firm.plan === "owner") return <Frame header={header}><div className="max-w-3xl p-6"><Card><SectionTitle>Your own firm</SectionTitle><p className="mt-2 text-sm text-ink-soft">This is the owner's firm, so it's free with no limits on clients or people.</p></Card></div></Frame>;

  const subscribed = firm.hasBilling && ["active", "past_due", "trialing"].includes(firm.status) && !!firm.currentPeriodEnd;
  const u = firm.usage;
  return (
    <Frame header={header}>
      <div className="max-w-4xl space-y-4 p-6">
        {!enabled && <Card className="border-amber-200 bg-amber-50 text-sm text-amber-900">Billing isn't switched on for this server yet (STRIPE_SECRET_KEY is not set). Trials still work.</Card>}
        {!owner && <Card className="text-sm text-ink-soft">Only the firm's owner can change the plan.</Card>}
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <SectionTitle>Current plan</SectionTitle><Badge>{firm.planName}</Badge><Badge>{STATUS[firm.status] ?? firm.status}</Badge>
            {firm.status === "trialing" && firm.trialEndsAt && <span className="text-sm text-ink-soft">Trial ends {date(firm.trialEndsAt)}</span>}
            {subscribed && <span className="text-sm text-ink-soft">{firm.cancelAtPeriodEnd ? "Ends" : "Renews"} {date(firm.currentPeriodEnd)}</span>}
            {owner && firm.hasBilling && enabled && <Button className="ml-auto" disabled={!!busy} onClick={() => go("/api/billing/portal", { firmId: firm.id }, "portal")}>{busy === "portal" ? "Opening…" : "Card, invoices and cancel"}</Button>}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><div className="mb-1 flex justify-between text-sm"><span>Active clients</span><span>{u.clients} of {u.clientLimit ?? "unlimited"}</span></div><Meter value={u.clientLimit ? (100 * u.clients) / u.clientLimit : 3} /></div>
            <div><div className="mb-1 flex justify-between text-sm"><span>People</span><span>{u.seats} of {u.seatLimit ?? "unlimited"}</span></div><Meter value={u.seatLimit ? (100 * u.seats) / u.seatLimit : 3} /></div>
          </div>
        </Card>
        <div className="grid gap-4 md:grid-cols-3">
          {PAID_PLANS.map((p) => {
            const current = firm.plan === p.id && subscribed;
            const tooSmall = (p.clients !== null && u.clients > p.clients) || (p.seats !== null && u.seats > p.seats);
            return (
              <Card key={p.id} className={flags.choose === p.id ? "border-brand ring-1 ring-brand" : ""}>
                <div className="flex items-baseline justify-between"><h3 className="font-semibold">{p.name}</h3><span><b>${p.price}</b><span className="text-xs text-ink-soft">/mo</span></span></div>
                <p className="mt-1 text-sm text-ink-soft">{p.blurb}</p>
                {current ? <p className="mt-4 flex items-center gap-1 text-sm font-medium text-brand"><Check size={15} /> Your plan</p> : (
                  <Button className="mt-4 w-full" variant="primary" disabled={!owner || !enabled || !!busy || tooSmall} onClick={() => go("/api/billing/checkout", { firmId: firm.id, plan: p.id as PlanId }, p.id)}>
                    {busy === p.id ? "Opening…" : subscribed ? `Switch to ${p.name}` : `Choose ${p.name}`}
                  </Button>
                )}
                {tooSmall && !current && <p className="mt-2 text-xs text-ink-soft">You're over this plan's limits.</p>}
              </Card>
            );
          })}
        </div>
        <p className="text-xs text-ink-soft">{firm.status === "trialing" ? "Choosing a plan during the trial keeps your remaining free days; you're charged when the trial ends. " : ""}Switching plans is prorated. Payments are handled by Stripe; LedgerLoop never sees your card.</p>
      </div>
    </Frame>
  );
}
