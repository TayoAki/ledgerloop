import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/server/db";
import { createFirm } from "@/lib/server/createFirm";
import { HttpError } from "@/lib/server/access";
import AuthCard, { inputCls, primaryCls } from "@/components/AuthCard";
import { PACKS } from "@/lib/packs";

export const dynamic = "force-dynamic";

/** Where a new firm opens: a blank start goes straight to describing its first workflow. */
const landing = (id: string, pack?: string) => (pack === "blank" ? `/build?firm=${id}&first=1` : `/?firm=${id}`);

export default async function Onboarding(props: { searchParams: Promise<{ firm?: string; sample?: string; plan?: string; another?: string; error?: string; pack?: string }> }) {
  const searchParams = await props.searchParams;
  const s = await auth();
  if (!s?.user?.id) redirect("/login?next=/onboarding");
  const user = { id: s.user.id, email: s.user.email ?? "" };
  const count = await db.membership.count({ where: { userId: user.id } });
  const plan = ["solo", "practice", "firm"].includes(searchParams.plan ?? "") ? searchParams.plan : "";
  // Coming back from sign-up with a firm name: create it straight away.
  if (!count && searchParams.firm && searchParams.firm.trim().length >= 2 && !searchParams.error) {
    const f = await createFirm(user, { name: searchParams.firm, sampleData: searchParams.sample === "1", pack: searchParams.pack });
    redirect(plan && f.plan !== "owner" ? `/billing?firm=${f.id}&choose=${plan}` : landing(f.id, searchParams.pack));
  }
  if (count && !searchParams.another) redirect("/");
  async function create(form: FormData) {
    "use server";
    const s2 = await auth();
    if (!s2?.user?.id) redirect("/login");
    let id = "";
    try {
      id = (await createFirm({ id: s2.user.id, email: s2.user.email ?? "" }, { name: String(form.get("firm") ?? ""), sampleData: form.get("sample") === "on", pack: String(form.get("pack") ?? "bookkeeping") })).id;
    } catch (e) {
      redirect(`/onboarding?another=${form.get("another") ?? ""}&error=${encodeURIComponent(e instanceof HttpError ? e.message : "Couldn't create the firm")}`);
    }
    redirect(landing(id, String(form.get("pack") ?? "")));
  }
  return (
    <AuthCard title={count ? "Add another firm" : "Name your firm"} subtitle={count ? "Each firm has its own clients, team and plan." : `Signed in as ${user.email}.`}>
      {searchParams.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{searchParams.error}</p>}
      <form action={create} className="space-y-3">
        <input type="hidden" name="another" value={searchParams.another ?? ""} />
        <label className="block text-sm">Firm name<input name="firm" required minLength={2} maxLength={80} aria-label="Firm name" className={inputCls} defaultValue={searchParams.firm ?? ""} /></label>
        <fieldset className="space-y-1.5 text-sm"><legend className="mb-1">What kind of business?</legend>
          {Object.values(PACKS).map((p, i) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-paper-line p-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40">
              <input type="radio" name="pack" value={p.id} defaultChecked={i === 0} aria-label={p.name} className="mt-0.5" />
              <span><b>{p.name}</b><span className="block text-xs text-ink-soft">{p.blurb}</span></span>
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" name="sample" aria-label="Start with a sample practice" /> Start with sample data to explore</label>
        <button type="submit" className={primaryCls}>Create firm</button>
      </form>
    </AuthCard>
  );
}
