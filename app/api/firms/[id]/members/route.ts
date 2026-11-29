import { z } from "zod";
import { db } from "@/lib/server/db";
import { HttpError, problem, requireMember } from "@/lib/server/access";

export const dynamic = "force-dynamic";

export async function GET(_: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    await requireMember(params.id);
    const [members, invites] = await Promise.all([
      db.membership.findMany({ where: { firmId: params.id }, include: { user: { select: { email: true, name: true } } }, orderBy: { createdAt: "asc" } }),
      db.invite.findMany({ where: { firmId: params.id, acceptedAt: null }, orderBy: { createdAt: "asc" } }),
    ]);
    return Response.json({
      members: members.map((m) => ({ id: m.id, userId: m.userId, email: m.user.email, name: m.user.name, role: m.role })),
      invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role, createdAt: i.createdAt })),
    });
  } catch (e) { return problem(e); }
}

const Del = z.object({ membershipId: z.string().optional(), inviteId: z.string().optional() });

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { user } = await requireMember(params.id, "admin");
    const b = Del.parse(await req.json().catch(() => ({})));
    if (b.inviteId) await db.invite.deleteMany({ where: { id: b.inviteId, firmId: params.id } });
    if (b.membershipId) {
      const m = await db.membership.findFirst({ where: { id: b.membershipId, firmId: params.id } });
      if (!m) throw new HttpError(404, "Not a member");
      if (m.role === "owner") throw new HttpError(400, "The owner can't be removed");
      if (m.userId === user.id) throw new HttpError(400, "You can't remove yourself");
      await db.membership.delete({ where: { id: m.id } });
      // Sign them out of this firm straight away.
      await db.session.deleteMany({ where: { userId: m.userId } });
    }
    return new Response(null, { status: 204 });
  } catch (e) { return problem(e); }
}
