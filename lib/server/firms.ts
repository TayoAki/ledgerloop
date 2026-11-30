import type { Firm, FirmState, Membership } from "@prisma/client";
import { COUNTED_STAGES, PLANS, canWrite, type PlanId } from "@/lib/plans";
import { db } from "./db";

export const countClients = (data: unknown) =>
  ((data as { clients?: { stage?: string }[] } | null)?.clients ?? []).filter((c) => COUNTED_STAGES.includes(c.stage ?? "")).length;

export async function firmSummary(m: Membership & { firm: Firm & { state: FirmState | null; _count?: { members: number } } }) {
  const f = m.firm;
  const plan = PLANS[f.plan as PlanId];
  const seatsUsed = f._count?.members ?? (await db.membership.count({ where: { firmId: f.id } }));
  return {
    id: f.id, name: f.name, slug: f.slug, role: m.role, plan: f.plan, planName: plan.name, status: f.status,
    trialEndsAt: f.trialEndsAt, currentPeriodEnd: f.currentPeriodEnd, cancelAtPeriodEnd: f.cancelAtPeriodEnd,
    timezone: f.timezone, sampleData: f.sampleData, pack: f.pack, about: f.about, dataSource: f.dataSource, openbotOrgId: f.openbotOrgId, openbotPersonId: f.openbotPersonId,
    canWrite: canWrite(f), hasBilling: Boolean(f.stripeCustomerId),
    usage: { clients: countClients(f.state?.data), clientLimit: plan.clients, seats: seatsUsed, seatLimit: plan.seats },
    createdAt: f.createdAt,
  };
}
export type FirmSummary = Awaited<ReturnType<typeof firmSummary>>;

export async function firmsForUser(userId: string) {
  const ms = await db.membership.findMany({
    where: { userId }, orderBy: { createdAt: "asc" },
    include: { firm: { include: { state: true, _count: { select: { members: true } } } } },
  });
  return Promise.all(ms.map(firmSummary));
}
