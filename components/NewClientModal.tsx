"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useActiveFirm } from "@/lib/firm";
import type { Client, Stage } from "@/data/firm";

export default function NewClientModal({ open, onClose, mode }: { open: boolean; onClose: () => void; mode: "lead" | "client" }) {
  const addClient = useStore((s) => s.addClient);
  const toast = useToast((s) => s.show);
  const router = useRouter();
  const [f, setF] = useState({ name: "", owner: "", email: "", niche: "Contractor", source: "Thumbtack" as Client["source"], fee: 500, stage: "Active" as Stage });
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }));
  const valid = f.name.trim().length > 1;
  const firm = useActiveFirm();
  const counted = useStore((s) => s.clients.filter((c) => ["Intake", "Proposal", "Onboarding", "Active"].includes(c.stage)).length);

  const submit = () => {
    if (!valid) return;
    if (!firm.canWrite) { toast("Your trial has ended. Choose a plan in Billing to add clients."); return; }
    const limit = firm.usage.clientLimit;
    if (mode === "client" && limit !== null && counted >= limit) { toast(`Your ${firm.planName} plan covers ${limit} active clients. Upgrade in Billing to add more.`); return; }
    const id = addClient({
      name: f.name.trim(), owner: f.owner.trim() || "Owner", email: f.email.trim(), niche: f.niche, source: f.source,
      stage: mode === "lead" ? "Lead" : f.stage, fee: mode === "lead" ? 0 : Number(f.fee) || 0,
    });
    toast(mode === "lead" ? "Lead added · first reply drafted in your queue" : "Client added");
    setF((x) => ({ ...x, name: "", owner: "", email: "" }));
    onClose();
    router.push(mode === "lead" ? "/clients" : `/clients/${id}`);
  };

  return (
    <Modal open={open} onClose={onClose} title={mode === "lead" ? "New lead" : "New client"}>
      <form className="grid grid-cols-2 gap-3 p-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <L label="Business name" full><input autoFocus aria-label="Business name" className="input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Brightside Plumbing" /></L>
        <L label="Owner name"><input aria-label="Owner name" className="input" value={f.owner} onChange={(e) => set("owner", e.target.value)} /></L>
        <L label="Email"><input aria-label="Email" type="email" className="input" value={f.email} onChange={(e) => set("email", e.target.value)} /></L>
        <L label="Industry">
          <select aria-label="Industry" className="input" value={f.niche} onChange={(e) => set("niche", e.target.value)}>
            {["Contractor", "Restaurant", "Dental practice", "Real estate", "Creative agency", "Law firm", "Fitness studio", "E-commerce", "Other"].map((n) => <option key={n}>{n}</option>)}
          </select>
        </L>
        <L label="Source">
          <select aria-label="Source" className="input" value={f.source} onChange={(e) => set("source", e.target.value)}>
            {["Thumbtack", "CPA referral", "Google", "Network"].map((n) => <option key={n}>{n}</option>)}
          </select>
        </L>
        {mode === "client" && (
          <>
            <L label="Monthly fee ($)"><input aria-label="Monthly fee" type="number" min={0} className="input" value={f.fee} onChange={(e) => set("fee", e.target.value)} /></L>
            <L label="Starting stage">
              <select aria-label="Starting stage" className="input" value={f.stage} onChange={(e) => set("stage", e.target.value)}>
                {(["Onboarding", "Active"] as Stage[]).map((n) => <option key={n}>{n}</option>)}
              </select>
            </L>
          </>
        )}
        {mode === "lead" && <p className="col-span-2 text-xs text-ink-soft">The lead workflow drafts a first reply and puts it at the top of your review queue.</p>}
        <div className="col-span-2 flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <button type="submit" disabled={!valid} className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50">
            {mode === "lead" ? "Add lead" : "Add client"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function L({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <label className={full ? "col-span-2 block" : "block"}><span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>{children}</label>;
}
