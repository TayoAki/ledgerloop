import { billingEnabled } from "@/lib/server/stripe";
import BillingView from "@/components/BillingView";
export const dynamic = "force-dynamic";
export default function BillingPage({ searchParams }: { searchParams: { success?: string; canceled?: string; changed?: string; choose?: string } }) {
  return <BillingView enabled={billingEnabled()} flags={searchParams} />;
}
