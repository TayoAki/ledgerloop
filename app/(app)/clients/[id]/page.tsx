import ClientView from "@/components/client/ClientView";

// Each firm's clients live in that firm's records, so pages resolve them in the browser.
export default function Page({ params }: { params: { id: string } }) {
  return <ClientView id={params.id} />;
}
