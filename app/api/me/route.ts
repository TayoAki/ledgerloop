import { requireUser, problem } from "@/lib/server/access";
import { firmsForUser } from "@/lib/server/firms";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await requireUser();
    return Response.json({ user, firms: await firmsForUser(user.id) });
  } catch (e) { return problem(e); }
}
