import ClientView from "@/components/client/ClientView";

// Each firm's clients live in that firm's records, so pages resolve them in the browser.
export default async function Page(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <ClientView id={params.id} />;
}
