import { notFound } from "next/navigation";
import CategoryView from "@/components/CategoryView";
import { groups } from "@/data/workflows";

export const dynamic = "force-dynamic";
export default async function Page(props: { params: Promise<{ group: string }> }) {
  const { group } = await props.params;
  const g = Number(group);
  if (!groups.some((x) => x.id === g)) notFound();
  return <CategoryView group={g} />;
}
