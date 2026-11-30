import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn, googleEnabled } from "@/auth";
import AuthCard, { inputCls, primaryCls, secondaryCls } from "@/components/AuthCard";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import PackPicker from "@/components/PackPicker";

export const dynamic = "force-dynamic";

const onboardingUrl = (firm: string, sample: boolean, plan: string, pack = "bookkeeping", about = "") =>
  `/onboarding?firm=${encodeURIComponent(firm)}${sample ? "&sample=1" : ""}${plan ? `&plan=${plan}` : ""}${pack !== "bookkeeping" ? `&pack=${encodeURIComponent(pack)}` : ""}${about ? `&about=${encodeURIComponent(about)}` : ""}`;
const aboutOf = (form: FormData) => String(form.get("about") ?? "").trim().slice(0, 500);

export default async function SignupPage(props: { searchParams: Promise<{ plan?: string }> }) {
  const searchParams = await props.searchParams;
  const plan = ["solo", "practice", "firm"].includes(searchParams.plan ?? "") ? searchParams.plan! : "";
  if ((await auth())?.user) redirect(`/onboarding${plan ? `?plan=${plan}` : ""}`);
  async function start(form: FormData) {
    "use server";
    const firm = String(form.get("firm") ?? "").trim().slice(0, 80);
    const to = onboardingUrl(firm, form.get("sample") === "on", String(form.get("plan") ?? ""), String(form.get("pack") ?? "bookkeeping"), aboutOf(form));
    await signIn("email", { email: String(form.get("email") ?? "").trim().toLowerCase(), redirectTo: to });
  }
  // Google uses the same form, so the firm name, kind of business and sample choice carry over.
  async function google(form: FormData) {
    "use server";
    const firm = String(form.get("firm") ?? "").trim().slice(0, 80);
    await signIn("google", { redirectTo: onboardingUrl(firm, form.get("sample") === "on", String(form.get("plan") ?? ""), String(form.get("pack") ?? "bookkeeping"), aboutOf(form)) });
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
        <PackPicker />
        <label className="flex items-center gap-2 text-sm text-ink-soft"><input type="checkbox" name="sample" aria-label="Start with a sample practice" /> Start with sample data to explore</label>
        <button type="submit" className={primaryCls}>Create my firm</button>
        {googleEnabled && <button type="submit" formAction={google} formNoValidate className={secondaryCls}>Sign up with Google</button>}
      </form>
      <p className="text-xs text-ink-soft">By creating a firm you agree to the terms of service. Your clients&apos; data stays in your firm and is never shared with other firms.</p>
    </AuthCard>
  );
}
