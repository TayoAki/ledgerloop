"use client";

import { useEffect, useState } from "react";
import { Card, SectionTitle, Button, Badge } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useActiveFirm, useFirms, type DataSourceKind } from "@/lib/firm";
import { sourceFor } from "@/lib/datasource";

const field = "mt-1 w-full rounded-lg border border-paper-line bg-paper-card px-3 py-2 text-sm disabled:bg-paper-sunk";

export default function FirmSettings() {
  const firm = useActiveFirm();
  const update = useFirms((s) => s.updateFirm);
  const toast = useToast((s) => s.show);
  const [name, setName] = useState(firm.name);
  const [tz, setTz] = useState(firm.timezone);
  const [about, setAbout] = useState(firm.about ?? "");
  const [org, setOrg] = useState(firm.openbotOrgId);
  const [person, setPerson] = useState(firm.openbotPersonId);
  const [testing, setTesting] = useState(false);
  useEffect(() => { setName(firm.name); setTz(firm.timezone); setAbout(firm.about ?? ""); setOrg(firm.openbotOrgId); setPerson(firm.openbotPersonId); }, [firm.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const admin = firm.role !== "member";
  const save = async (patch: Parameters<typeof update>[1]) => { const err = await update(firm.id, patch); toast(err ?? "Saved"); };

  async function test() {
    setTesting(true);
    try { toast(`Connected · ${(await sourceFor(firm).listReviewItems()).length} approvals waiting`); }
    catch (e) { toast(`Couldn't reach OpenBot: ${(e as Error).message}`); }
    finally { setTesting(false); }
  }

  return (
    <>
      <Card className="space-y-3">
        <SectionTitle>Firm</SectionTitle>
        <label className="block text-sm">Firm name<input aria-label="Firm name" disabled={!admin} className={field} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== firm.name && save({ name: name.trim() })} /></label>
        <label className="block text-sm">Time zone<input aria-label="Time zone" disabled={!admin} className={field} value={tz} onChange={(e) => setTz(e.target.value)} onBlur={() => tz !== firm.timezone && save({ timezone: tz })} /></label>
        <label className="block text-sm">What the business does<textarea aria-label="What the business does" disabled={!admin} rows={3} maxLength={500} className={field} value={about} onChange={(e) => setAbout(e.target.value)} onBlur={() => about.trim() !== (firm.about ?? "") && save({ about: about.trim() })} />
          <span className="text-xs text-ink-soft">The Assistant reads this on every run, so it knows who it works for.</span></label>
        <div className="flex items-center gap-2 text-sm text-ink-soft">Plan <Badge>{firm.planName}</Badge> · your role <Badge>{firm.role}</Badge></div>
        {!admin && <p className="text-xs text-ink-soft">Only the firm's owner or an admin can change these.</p>}
      </Card>
      <Card className="space-y-3">
        <SectionTitle>Where the Bots run</SectionTitle>
        <div className="flex gap-2">
          {(["hosted", "openbot"] as DataSourceKind[]).map((k) => (
            <Button key={k} disabled={!admin} variant={firm.dataSource === k ? "primary" : "ghost"} onClick={() => save({ dataSource: k })}>
              {k === "hosted" ? "LedgerLoop only" : "Connected to OpenBot"}
            </Button>
          ))}
        </div>
        {firm.dataSource === "openbot" ? (
          <>
            <label className="block text-sm">OpenBot organization id<input aria-label="OpenBot organization id" disabled={!admin} className={field} value={org} placeholder="org_…" onChange={(e) => setOrg(e.target.value.trim())} onBlur={() => org !== firm.openbotOrgId && save({ openbotOrgId: org })} /></label>
            <label className="block text-sm">Your person id in OpenBot<input aria-label="OpenBot person id" disabled={!admin} className={field} value={person} placeholder="person_…" onChange={(e) => setPerson(e.target.value.trim())} onBlur={() => person !== firm.openbotPersonId && save({ openbotPersonId: person })} /></label>
            <p className="text-xs text-ink-soft">The OpenBot address and API key are set on the server, never in the browser.</p>
            <Button onClick={test} disabled={testing || !firm.openbotOrgId}>{testing ? "Testing…" : "Test connection"}</Button>
          </>
        ) : <p className="text-sm text-ink-soft">Records are saved to this firm in LedgerLoop. Connect OpenBot when the firm's Bots are running.</p>}
      </Card>
    </>
  );
}
