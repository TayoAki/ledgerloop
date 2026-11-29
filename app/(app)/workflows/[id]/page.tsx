import { notFound } from "next/navigation";
import WorkflowView from "@/components/flow/WorkflowView";
import { getWorkflow } from "@/data/workflows";

export const dynamic = "force-dynamic";

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  if (!getWorkflow(params.id)) notFound();
  return <WorkflowView id={params.id} />;
}
