import { notFound } from "next/navigation";
import CategoryView from "@/components/CategoryView";

export const dynamic = "force-dynamic";
// Categories belong to each firm, so the page itself works out whether this one exists.
export default async function Page(props: { params: Promise<{ group: string }> }) {
  const { group } = await props.params;
  const g = Number(group);
  if (!Number.isInteger(g) || g < 1) notFound();
  return <CategoryView group={g} />;
}
