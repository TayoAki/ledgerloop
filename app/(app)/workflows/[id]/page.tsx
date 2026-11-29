import { notFound } from "next/navigation";
import WorkflowView from "@/components/flow/WorkflowView";
import { getWorkflow } from "@/data/workflows";

export const dynamic = "force-dynamic";

export default function Page({ params }: { params: { id: string } }) {
  if (!getWorkflow(params.id)) notFound();
  return <WorkflowView id={params.id} />;
}
