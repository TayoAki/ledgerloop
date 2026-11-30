// Everything inside the cockpit needs a signed-in person who belongs to at least one firm.
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { firmsForUser } from "@/lib/server/firms";
import { LeftRail, BottomBar } from "@/components/shell";
import Providers from "@/components/Providers";
import SearchPalette from "@/components/SearchPalette";
import TrialBanner from "@/components/TrialBanner";
import AssistantPanel from "@/components/AssistantPanel";
import RunWatcher from "@/components/RunWatcher";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const firms = await firmsForUser(session.user.id);
  if (!firms.length) redirect("/onboarding");
  return (
    <Providers user={{ id: session.user.id, email: session.user.email ?? "", name: session.user.name ?? null }} firms={JSON.parse(JSON.stringify(firms))}>
      <div className="flex h-screen flex-col print:block print:h-auto">
        <TrialBanner />
        <div className="flex min-h-0 flex-1 print:block">
          <LeftRail />
          {children}
        </div>
        <BottomBar />
      </div>
      <SearchPalette />
      <AssistantPanel />
      <RunWatcher />
    </Providers>
  );
}
