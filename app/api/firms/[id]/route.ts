import { z } from "zod";
import { db } from "@/lib/server/db";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { firmsForUser } from "@/lib/server/firms";

const Patch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  timezone: z.string().max(60).optional(),
  about: z.string().trim().max(500).optional(),
  dataSource: z.enum(["hosted", "openbot"]).optional(),
  openbotOrgId: z.string().max(200).optional(),
  openbotPersonId: z.string().max(200).optional(),
}).strict();

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { user } = await requireMember(params.id, "admin");
    const body = Patch.safeParse(await req.json().catch(() => ({})));
    if (!body.success) throw new HttpError(400, "Those settings aren't valid");
    await db.firm.update({ where: { id: params.id }, data: body.data });
    return Response.json({ firms: await firmsForUser(user.id) });
  } catch (e) { return problem(e); }
}
