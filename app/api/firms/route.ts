import { z } from "zod";
import { HttpError, problem, requireUser } from "@/lib/server/access";
import { createFirm } from "@/lib/server/createFirm";
import { firmsForUser } from "@/lib/server/firms";

const Body = z.object({ name: z.string(), sampleData: z.boolean().optional(), timezone: z.string().max(60).optional(), pack: z.string().max(40).optional() });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Give the firm a name");
    const firm = await createFirm(user, b.data);
    return Response.json({ id: firm.id, firms: await firmsForUser(user.id) }, { status: 201 });
  } catch (e) { return problem(e); }
}
