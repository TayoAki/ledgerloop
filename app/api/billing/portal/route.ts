// Stripe's billing portal: card, invoices, cancel. Only the firm's owner can open it.
import { z } from "zod";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { stripe } from "@/lib/server/stripe";

export async function POST(req: Request) {
  try {
    const b = z.object({ firmId: z.string() }).safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Missing firm");
    const { firm } = await requireMember(b.data.firmId, "owner");
    if (!firm.stripeCustomerId) throw new HttpError(400, "Choose a plan first");
    const base = process.env.AUTH_URL ?? new URL(req.url).origin;
    const s = await stripe().billingPortal.sessions.create({ customer: firm.stripeCustomerId, return_url: `${base}/billing` });
    return Response.json({ url: s.url });
  } catch (e) { return problem(e); }
}
