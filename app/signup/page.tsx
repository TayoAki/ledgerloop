import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn, googleEnabled } from "@/auth";
import AuthCard, { inputCls, primaryCls, secondaryCls } from "@/components/AuthCard";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { PACKS } from "@/lib/packs";

export const dynamic = "force-dynamic";

const onboardingUrl = (firm: string, sample: boolean, plan: string, pack = "bookkeeping") =>
  `/onboarding?firm=${encodeURIComponent(firm)}${sample ? "&sample=1" : ""}${plan ? `&plan=${plan}` : ""}${pack !== "bookkeeping" ? `&pack=${encodeURIComponent(pack)}` : ""}`;

export default async function SignupPage(props: { searchParams: Promise<{ plan?: string }> }) {
  const searchParams = await props.searchParams;
  const plan = ["solo", "practice", "firm"].includes(searchParams.plan ?? "") ? searchParams.plan! : "";
  if ((await auth())?.user) redirect(`/onboarding${plan ? `?plan=${plan}` : ""}`);
  async function start(form: FormData) {
    "use server";
    const firm = String(form.get("firm") ?? "").trim().slice(0, 80);
    const to = onboardingUrl(firm, form.get("sample") === "on", String(form.get("plan") ?? ""), String(form.get("pack") ?? "bookkeeping"));
    await signIn("email", { email: String(form.get("email") ?? "").trim().toLowerCase(), redirectTo: to });
  }
  // Google uses the same form, so the firm name, kind of business and sample choice carry over.
  async function google(form: FormData) {
    "use server";
    const firm = String(form.get("firm") ?? "").trim().slice(0, 80);
    await signIn("google", { redirectTo: onboardingUrl(firm, form.get("sample") === "on", String(form.get("plan") ?? ""), String(form.get("pack") ?? "bookkeeping")) });
  }
  return (
    <AuthCard
      title="Start your free trial"
      subtitle={<>{TRIAL_DAYS} days free{plan ? ` on ${PLANS[plan as "solo"].name}` : ""}. No card needed until you choose a plan.</>}
      footer={<>Already have an account? <Link href="/login" className="font-medium text-brand">Sign in</Link> · <Link href="/pricing" className="text-brand">Pricing</Link></>}
    >
      <form action={start} className="space-y-3">
        <input type="hidden" name="plan" value={plan} />
        <label className="block text-sm">Firm name<input name="firm" required minLength={2} maxLength={80} aria-label="Firm name" className={inputCls} placeholder="e.g. Hale Bookkeeping" /></label>
        <label className="block text-sm">Work email<input name="email" type="email" required autoComplete="email" aria-label="Work email" className={inputCls} /></label>
        <fieldset className="space-y-1.5 text-sm"><legend className="mb-1">What kind of business?</legend>
          {Object.values(PACKS).map((p, i) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-paper-line p-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40">
              <input type="radio" name="pack" value={p.id} defaultChecked={i === 0} aria-label={p.name} className="mt-0.5" />
              <span><b>{p.name}</b><span className="block text-xs text-ink-soft">{p.blurb}</span></span>
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" name="sample" aria-label="Start with a sample practice" /> Start with sample data to explore</label>
        <button type="submit" className={primaryCls}>Create my firm</button>
        {googleEnabled && <button type="submit" formAction={google} formNoValidate className={secondaryCls}>Sign up with Google</button>}
      </form>
      <p className="text-xs text-ink-soft">By creating a firm you agree to the terms of service. Your clients&apos; data stays in your firm and is never shared with other firms.</p>
    </AuthCard>
  );
}
