// Every server route goes through these checks: signed in, a member of that firm, and the
// right role. A firm's id in a URL is never trusted on its own.
import { auth } from "@/auth";
import { db } from "./db";
import type { Role } from "@prisma/client";

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function requireUser() {
  const s = await auth();
  if (!s?.user?.id) throw new HttpError(401, "Sign in first");
  return s.user as { id: string; email: string; name?: string | null };
}

const RANK: Record<Role, number> = { member: 0, admin: 1, owner: 2 };

export async function requireMember(firmId: string, min: Role = "member") {
  const user = await requireUser();
  const m = await db.membership.findUnique({ where: { userId_firmId: { userId: user.id, firmId } }, include: { firm: true } });
  // Not a member looks the same as not existing, so firm ids can't be probed.
  if (!m) throw new HttpError(404, "Firm not found");
  if (RANK[m.role] < RANK[min]) throw new HttpError(403, `Needs the ${min} role`);
  return { user, membership: m, firm: m.firm };
}

export function problem(e: unknown) {
  const status = e instanceof HttpError ? e.status : 500;
  const title = e instanceof HttpError ? e.message : "Something went wrong";
  if (!(e instanceof HttpError)) console.error(e);
  return Response.json({ title, status }, { status, headers: { "Content-Type": "application/problem+json" } });
}

export const isOwnerEmail = (email?: string | null) =>
  !!email && !!process.env.OWNER_EMAIL && email.toLowerCase() === process.env.OWNER_EMAIL.toLowerCase();

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "firm";
