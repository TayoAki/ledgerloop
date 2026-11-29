import RecordsView from "@/components/RecordsView";
export const dynamic = "force-dynamic";
export default async function Page(props: { params: Promise<{ type: string }> }) {
  const { type } = await props.params;
  return <RecordsView typeId={type} />;
}
