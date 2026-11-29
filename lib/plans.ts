// The three paid tiers. Your own firm (OWNER_EMAIL) is on "owner": free, no limits.
export type PlanId = "owner" | "solo" | "practice" | "firm";

export interface PlanInfo {
  id: PlanId;
  name: string;
  price: number; // USD per month
  clients: number | null; // active clients allowed; null = unlimited
  seats: number | null; // people in the firm; null = unlimited
  lookupKey: string | null; // Stripe price lookup key
  blurb: string;
}

export const PLANS: Record<PlanId, PlanInfo> = {
  owner: { id: "owner", name: "Owner", price: 0, clients: null, seats: null, lookupKey: null, blurb: "Your own firm" },
  solo: { id: "solo", name: "Solo", price: 99, clients: 25, seats: 1, lookupKey: "ledgerloop_solo_monthly", blurb: "One bookkeeper, up to 25 clients" },
  practice: { id: "practice", name: "Practice", price: 249, clients: 75, seats: 3, lookupKey: "ledgerloop_practice_monthly", blurb: "Up to 75 clients and 3 people" },
  firm: { id: "firm", name: "Firm", price: 499, clients: null, seats: 10, lookupKey: "ledgerloop_firm_monthly", blurb: "Unlimited clients, up to 10 people" },
};

export const PAID_PLANS = [PLANS.solo, PLANS.practice, PLANS.firm];
export const TRIAL_DAYS = 14;

export const planForLookupKey = (k: string | null | undefined): PlanId | null =>
  (Object.values(PLANS).find((p) => p.lookupKey === k)?.id as PlanId | undefined) ?? null;

/** Clients that count toward the limit: everyone except leads and clients being offboarded. */
export const COUNTED_STAGES = ["Intake", "Proposal", "Onboarding", "Active"];

/** Whether the firm can make changes. Reading always works so nobody is locked out of their records. */
export function canWrite(f: { plan: string; status: string; trialEndsAt: Date | string | null }) {
  if (f.plan === "owner" || f.status === "complimentary" || f.status === "active") return true;
  if (f.status === "past_due") return true; // Stripe is retrying; keep working while it does
  if (f.status === "trialing") return !f.trialEndsAt || new Date(f.trialEndsAt).getTime() > Date.now();
  return false;
}
