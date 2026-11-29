import Stripe from "stripe";
import { PAID_PLANS, PLANS, planForLookupKey, type PlanId } from "@/lib/plans";
import { db } from "./db";

let client: Stripe | null = null;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Billing is not configured: set STRIPE_SECRET_KEY");
  // STRIPE_API_HOST points at stripe-mock in tests; unset in real use.
  const host = process.env.STRIPE_API_HOST;
  return (client ??= new Stripe(key, host ? { host, port: Number(process.env.STRIPE_API_PORT ?? 12111), protocol: "http" } : {}));
}
export const billingEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);

/** Finds the three LedgerLoop prices by lookup key, creating the product and prices the first time. */
export async function ensurePrices(): Promise<Record<string, string>> {
  const s = stripe();
  const keys = PAID_PLANS.map((p) => p.lookupKey!) ;
  const found = await s.prices.list({ lookup_keys: keys, active: true, limit: 10 });
  const byKey: Record<string, string> = Object.fromEntries(found.data.map((p) => [p.lookup_key!, p.id]));
  for (const p of PAID_PLANS) {
    if (byKey[p.lookupKey!]) continue;
    const product = await s.products.create({ name: `LedgerLoop ${p.name}`, description: p.blurb, metadata: { ledgerloop_plan: p.id } });
    const price = await s.prices.create({
      product: product.id, currency: "usd", unit_amount: p.price * 100, recurring: { interval: "month" },
      lookup_key: p.lookupKey!, transfer_lookup_key: true, metadata: { ledgerloop_plan: p.id },
    });
    byKey[p.lookupKey!] = price.id;
  }
  return byKey;
}

export async function customerFor(firm: { id: string; name: string; stripeCustomerId: string | null }, email: string) {
  if (firm.stripeCustomerId) return firm.stripeCustomerId;
  const c = await stripe().customers.create({ name: firm.name, email, metadata: { firmId: firm.id } });
  await db.firm.update({ where: { id: firm.id }, data: { stripeCustomerId: c.id } });
  return c.id;
}

const STATUS: Record<string, string> = { trialing: "trialing", active: "active", past_due: "past_due", canceled: "canceled", unpaid: "unpaid", incomplete: "incomplete", incomplete_expired: "canceled", paused: "canceled" };

/** Copies a Stripe subscription onto its firm. */
export async function applySubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const firm = (sub.metadata?.firmId && (await db.firm.findUnique({ where: { id: sub.metadata.firmId } })))
    || (await db.firm.findUnique({ where: { stripeCustomerId: customerId } }));
  if (!firm || firm.plan === "owner") return null;
  const item = sub.items.data[0] as Stripe.SubscriptionItem & { current_period_end?: number };
  const plan: PlanId = planForLookupKey(item?.price?.lookup_key) ?? (firm.plan as PlanId);
  const periodEnd = item?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
  await db.firm.update({
    where: { id: firm.id },
    data: {
      plan, status: STATUS[sub.status] ?? sub.status, stripeCustomerId: customerId, stripeSubscriptionId: sub.id,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null, cancelAtPeriodEnd: sub.cancel_at_period_end,
      trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : firm.trialEndsAt,
    },
  });
  return firm.id;
}

export { PLANS };
