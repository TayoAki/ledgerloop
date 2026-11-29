import { billingEnabled } from "@/lib/server/stripe";
import BillingView from "@/components/BillingView";
export const dynamic = "force-dynamic";
export default async function BillingPage(props: { searchParams: Promise<{ success?: string; canceled?: string; changed?: string; choose?: string }> }) {
  const searchParams = await props.searchParams;
  return <BillingView enabled={billingEnabled()} flags={searchParams} />;
}
