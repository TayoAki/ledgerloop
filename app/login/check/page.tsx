import Link from "next/link";
import AuthCard from "@/components/AuthCard";
export default function CheckEmail() {
  return (
    <AuthCard title="Check your email" subtitle="We sent you a sign-in link. It works once and expires in 30 minutes." footer={<Link href="/login" className="text-brand">Use a different email</Link>}>
      <p className="text-sm text-ink-soft">Open it on this device to sign in. Nothing arrived? Check spam, or wait a minute and send another.</p>
    </AuthCard>
  );
}
