// Stripe tells us when a firm subscribes, changes plan, fails a payment or cancels. Each event is
// checked against STRIPE_WEBHOOK_SECRET and applied once, however often Stripe retries it.
import type Stripe from "stripe";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/server/db";
import { applySubscription, stripe } from "@/lib/server/stripe";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook secret not set", { status: 500 });
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, sig ?? "", secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  try {
    await db.billingEvent.create({ data: { id: event.id, type: event.type } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return Response.json({ received: true, duplicate: true });
    throw e;
  }
  let firmId: string | null = null;
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      firmId = s.metadata?.firmId ?? s.client_reference_id ?? null;
      if (firmId && s.customer) await db.firm.updateMany({ where: { id: firmId, plan: { not: "owner" } }, data: { stripeCustomerId: String(typeof s.customer === "string" ? s.customer : s.customer.id) } });
      if (s.subscription) firmId = (await applySubscription(await stripe().subscriptions.retrieve(String(typeof s.subscription === "string" ? s.subscription : s.subscription.id)))) ?? firmId;
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.trial_will_end":
      firmId = await applySubscription(event.data.object as Stripe.Subscription);
      break;
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const cust = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      if (cust) await db.firm.updateMany({ where: { stripeCustomerId: cust, plan: { not: "owner" } }, data: { status: "past_due" } });
      break;
    }
  }
  if (firmId) await db.billingEvent.update({ where: { id: event.id }, data: { firmId } }).catch(() => {});
  return Response.json({ received: true });
}
