import { redirect } from "next/navigation";
// The dashboard is now one generated page per category.
export default async function Page(props: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await props.searchParams;
  redirect(`/categories/${Number(category) || 1}`);
}
