// Start or change a plan. A new subscription goes through Stripe Checkout, which keeps any
// trial days left; an existing one is switched in place, prorated.
import { z } from "zod";
import { db } from "@/lib/server/db";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { applySubscription, customerFor, ensurePrices, stripe } from "@/lib/server/stripe";
import { PLANS, type PlanId } from "@/lib/plans";

const Body = z.object({ firmId: z.string(), plan: z.enum(["solo", "practice", "firm"]) });

export async function POST(req: Request) {
  try {
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Choose a plan");
    const { user, firm } = await requireMember(b.data.firmId, "owner");
    if (firm.plan === "owner") throw new HttpError(400, "Your own firm is free");
    const prices = await ensurePrices();
    const price = prices[PLANS[b.data.plan as PlanId].lookupKey!];
    const base = process.env.AUTH_URL ?? new URL(req.url).origin;

    if (firm.stripeSubscriptionId && !["canceled", "incomplete_expired"].includes(firm.status)) {
      const sub = await stripe().subscriptions.retrieve(firm.stripeSubscriptionId);
      if (sub.status !== "canceled") {
        const updated = await stripe().subscriptions.update(sub.id, {
          items: [{ id: sub.items.data[0].id, price }], proration_behavior: "create_prorations", cancel_at_period_end: false,
          metadata: { firmId: firm.id },
        });
        await applySubscription(updated);
        return Response.json({ url: `${base}/billing?changed=${b.data.plan}` });
      }
    }
    const customer = await customerFor(firm, user.email);
    const trialLeft = firm.trialEndsAt ? firm.trialEndsAt.getTime() - Date.now() : 0;
    const session = await stripe().checkout.sessions.create({
      mode: "subscription", customer, client_reference_id: firm.id,
      line_items: [{ price, quantity: 1 }],
      // Stripe needs a trial end at least 2 days out; shorter remainders just start billing now.
      subscription_data: { metadata: { firmId: firm.id }, ...(trialLeft > 2.1 * 864e5 ? { trial_end: Math.floor(firm.trialEndsAt!.getTime() / 1000) } : {}) },
      metadata: { firmId: firm.id },
      allow_promotion_codes: true,
      success_url: `${base}/billing?success=1`,
      cancel_url: `${base}/billing?canceled=1`,
    });
    await db.firm.update({ where: { id: firm.id }, data: { stripeCustomerId: customer } });
    return Response.json({ url: session.url });
  } catch (e) { return problem(e); }
}
