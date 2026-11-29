import { requireMember, HttpError } from "./access";
import { openbotFor } from "./openbot";
import type { Role } from "@prisma/client";

/** Signed in, a member of this firm (with at least `min` role), and the firm has an OpenBot. */
export async function assistantTarget(firmId: string, min: Role = "member") {
  const ctx = await requireMember(firmId, min);
  const t = openbotFor(ctx.firm);
  if (!t) throw new HttpError(409, "This firm's assistant isn't connected yet.");
  return { ...ctx, t };
}
