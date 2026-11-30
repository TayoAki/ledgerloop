import { db } from "./db";
import { HttpError, isOwnerEmail, slugify } from "./access";
import { TRIAL_DAYS } from "@/lib/plans";

/** Create a firm owned by this person. Paid firms get a 14-day trial; OWNER_EMAIL's first firm is free. */
import { PACKS } from "@/lib/packs";

export async function createFirm(user: { id: string; email: string }, input: { name: string; sampleData?: boolean; timezone?: string; pack?: string; about?: string }) {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) throw new HttpError(400, "Give the firm a name of 2 to 80 characters");
  const owned = await db.membership.count({ where: { userId: user.id, role: "owner" } });
  if (owned >= 5) throw new HttpError(400, "You can own up to 5 firms. Contact support for more.");
  const own = isOwnerEmail(user.email) && !(await db.firm.findFirst({ where: { plan: "owner" } }));
  const base = slugify(name);
  let slug = base;
  for (let n = 2; await db.firm.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
  return db.firm.create({
    data: {
      name, slug, timezone: input.timezone ?? "America/New_York", sampleData: Boolean(input.sampleData),
      pack: input.pack && PACKS[input.pack] ? input.pack : "bookkeeping",
      about: (input.about ?? "").trim().slice(0, 500),
      plan: own ? "owner" : "solo", status: own ? "complimentary" : "trialing",
      trialEndsAt: own ? null : new Date(Date.now() + TRIAL_DAYS * 864e5),
      members: { create: { userId: user.id, role: "owner" } },
    },
  });
}
