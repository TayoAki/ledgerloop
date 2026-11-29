import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn, googleEnabled } from "@/auth";
import AuthCard, { inputCls, primaryCls, secondaryCls } from "@/components/AuthCard";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  Verification: "That sign-in link has expired or was already used. Send yourself a new one.",
  OAuthAccountNotLinked: "That email already signs in another way. Use the email link.",
  EmailSignin: "We couldn't send the email. Try again in a minute.",
  Configuration: "Sign-in isn't set up correctly on the server.",
};

export default async function LoginPage(props: { searchParams: Promise<{ error?: string; email?: string; next?: string }> }) {
  const searchParams = await props.searchParams;
  if ((await auth())?.user) redirect("/");
  const next = searchParams.next?.startsWith("/") ? searchParams.next : "/";
  async function emailLink(form: FormData) {
    "use server";
    await signIn("email", { email: String(form.get("email") ?? "").trim().toLowerCase(), redirectTo: String(form.get("next") || "/") });
  }
  async function google() {
    "use server";
    await signIn("google", { redirectTo: next });
  }
  return (
    <AuthCard title="Sign in" subtitle="We'll email you a link. No password to remember." footer={<>New to LedgerLoop? <Link href="/signup" className="font-medium text-brand">Start a free trial</Link></>}>
      {searchParams.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[searchParams.error] ?? "Sign-in didn't work. Try again."}</p>}
      <form action={emailLink} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        <label className="block text-sm">Work email<input name="email" type="email" required autoComplete="email" defaultValue={searchParams.email ?? ""} aria-label="Work email" className={inputCls} /></label>
        <button type="submit" className={primaryCls}>Email me a sign-in link</button>
      </form>
      {googleEnabled && (
        <form action={google}><button type="submit" className={secondaryCls}>Continue with Google</button></form>
      )}
    </AuthCard>
  );
}
