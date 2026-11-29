// Invite a person by email. They join when they first sign in with that address.
import { z } from "zod";
import { db } from "@/lib/server/db";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { PLANS, type PlanId } from "@/lib/plans";
import { sendMail } from "@/lib/server/mail";

const Body = z.object({ email: z.string().trim().toLowerCase().email(), role: z.enum(["admin", "member"]).default("member") });

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { user, firm } = await requireMember(params.id, "admin");
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Enter a valid email address");
    const limit = PLANS[firm.plan as PlanId].seats;
    const [members, pending] = await Promise.all([
      db.membership.count({ where: { firmId: firm.id } }),
      db.invite.count({ where: { firmId: firm.id, acceptedAt: null } }),
    ]);
    if (limit !== null && members + pending >= limit) throw new HttpError(402, `Your ${PLANS[firm.plan as PlanId].name} plan includes ${limit} ${limit === 1 ? "person" : "people"}. Upgrade in Billing to invite more.`);
    const existing = await db.user.findUnique({ where: { email: b.data.email }, include: { memberships: { where: { firmId: firm.id } } } });
    if (existing?.memberships.length) throw new HttpError(409, "They're already in this firm");
    if (existing) {
      // Already has an account: add them now.
      await db.membership.create({ data: { userId: existing.id, firmId: firm.id, role: b.data.role } });
    } else {
      await db.invite.upsert({ where: { firmId_email: { firmId: firm.id, email: b.data.email } }, create: { firmId: firm.id, email: b.data.email, role: b.data.role, invitedBy: user.id }, update: { role: b.data.role } });
    }
    const url = `${process.env.AUTH_URL ?? ""}/login?email=${encodeURIComponent(b.data.email)}`;
    await sendMail({
      to: b.data.email, subject: `You're invited to ${firm.name} on LedgerLoop`,
      text: `${user.email} added you to ${firm.name} on LedgerLoop. Sign in with this email address: ${url}`,
      html: `<p>${user.email} added you to <b>${firm.name}</b> on LedgerLoop.</p><p><a href="${url}">Sign in with this email address</a></p>`,
      devLink: url,
    }).catch((e) => console.error("invite email failed", e));
    return Response.json({ ok: true, added: Boolean(existing) }, { status: 201 });
  } catch (e) { return problem(e); }
}
