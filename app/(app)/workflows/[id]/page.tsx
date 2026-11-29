import WorkflowPage from "@/components/flow/WorkflowPage";

export const dynamic = "force-dynamic";

export default async function Page(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  return <WorkflowPage id={id} />;
}
