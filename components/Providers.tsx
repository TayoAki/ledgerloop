"use client";

import { useEffect, useRef } from "react";
import { useStore, switchFirm } from "@/lib/store";
import { useFirms, type Firm, type Me } from "@/lib/firm";
import { onRefused, onSync } from "@/lib/remoteStorage";
import { useToast } from "@/components/ui/Toast";

export default function Providers({ user, firms, children }: { user: Me; firms: Firm[]; children: React.ReactNode }) {
  const started = useRef(false);
  if (!started.current) { started.current = true; useFirms.getState().init(user, firms); }
  const activeId = useFirms((s) => s.activeFirmId);
  const toast = useToast((s) => s.show);

  // After creating a firm, the server sends fresh firms and /?firm=<id>: take both.
  useEffect(() => {
    useFirms.getState().setFirms(firms);
    const id = new URLSearchParams(window.location.search).get("firm");
    if (id && firms.some((f) => f.id === id) && id !== useFirms.getState().activeFirmId) useFirms.getState().setActive(id);
  }, [firms]);

  useEffect(() => {
    if (!activeId) return;
    const f = useFirms.getState().firms.find((x) => x.id === activeId);
    void switchFirm(activeId, Boolean(f?.sampleData), f?.pack ?? "bookkeeping");
  }, [activeId]);

  useEffect(() => {
    // A refused save means the server's copy is the truth: reload it and say why.
    onRefused((firmId) => {
      if (firmId !== useFirms.getState().activeFirmId) return;
      void switchFirm(firmId, false, useFirms.getState().firms.find((x) => x.id === firmId)?.pack ?? "bookkeeping").then(() => useFirms.getState().refresh().catch(() => {}));
    });
    let last = 0;
    const off = onSync((e) => {
      if ((e.kind === "refused" || e.kind === "offline") && Date.now() - last > 1500) { last = Date.now(); toast(e.message ?? "Not saved"); }
      if (e.kind === "saved") {
        // Keep the plan-usage numbers current without a request per keystroke.
        const n = useStore.getState().clients.filter((c) => ["Intake", "Proposal", "Onboarding", "Active"].includes(c.stage)).length;
        useFirms.setState((s) => ({ firms: s.firms.map((f) => (f.id === e.firmId ? { ...f, usage: { ...f.usage, clients: n } } : f)) }));
      }
    });
    return off;
  }, [toast]);

  return <>{children}</>;
}
