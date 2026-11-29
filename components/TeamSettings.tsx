"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Card, SectionTitle, Button, Badge } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { api, useActiveFirm, useFirms } from "@/lib/firm";

type Member = { id: string; userId: string; email: string; name: string | null; role: string };
type Invite = { id: string; email: string; role: string };

export default function TeamSettings() {
  const firm = useActiveFirm();
  const me = useFirms((s) => s.me);
  const toast = useToast((s) => s.show);
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const admin = firm.role !== "member";
  const load = useCallback(async () => {
    if (!firm.id) return;
    const r = await api<{ members: Member[]; invites: Invite[] }>(`/api/firms/${firm.id}/members`);
    setMembers(r.members); setInvites(r.invites);
  }, [firm.id]);
  useEffect(() => { void load(); }, [load]);
  const limit = firm.usage.seatLimit;
  const used = members.length + invites.length;

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ added: boolean }>(`/api/firms/${firm.id}/invites`, { method: "POST", body: JSON.stringify({ email, role }) });
      toast(r.added ? "Added to the firm" : "Invitation sent"); setEmail(""); await load(); void useFirms.getState().refresh();
    } catch (err) { toast((err as Error).message); }
  }
  async function remove(body: object) {
    try { await api(`/api/firms/${firm.id}/members`, { method: "DELETE", body: JSON.stringify(body) }); await load(); void useFirms.getState().refresh(); }
    catch (err) { toast((err as Error).message); }
  }

  return (
    <>
      <Card className="divide-y divide-paper-line p-0">
        <div className="flex items-center justify-between px-4 py-3"><SectionTitle>People</SectionTitle><span className="text-xs text-ink-soft">{used} of {limit ?? "unlimited"} seats</span></div>
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="flex-1 truncate">{m.email}{m.userId === me?.id && <span className="text-ink-soft"> (you)</span>}</span>
            <Badge>{m.role}</Badge>
            {admin && m.role !== "owner" && m.userId !== me?.id && <button type="button" aria-label={`Remove ${m.email}`} onClick={() => remove({ membershipId: m.id })} className="text-ink-soft hover:text-red-600"><Trash2 size={14} /></button>}
          </div>
        ))}
        {invites.map((i) => (
          <div key={i.id} className="flex items-center gap-3 px-4 py-2.5 text-sm text-ink-soft">
            <span className="flex-1 truncate">{i.email}</span><Badge>invited</Badge>
            {admin && <button type="button" aria-label={`Cancel invite to ${i.email}`} onClick={() => remove({ inviteId: i.id })} className="hover:text-red-600"><Trash2 size={14} /></button>}
          </div>
        ))}
      </Card>
      {admin && (
        <Card>
          <form onSubmit={invite} className="flex flex-wrap items-end gap-2">
            <label className="min-w-[220px] flex-1 text-sm">Invite by email<input aria-label="Invite email" type="email" required className="mt-1 w-full rounded-lg border border-paper-line px-3 py-2 text-sm" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@firm.com" /></label>
            <select aria-label="Invite role" className="rounded-lg border border-paper-line px-2 py-2 text-sm" value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")}><option value="member">Member</option><option value="admin">Admin</option></select>
            <Button variant="primary" type="submit">Invite</Button>
          </form>
          <p className="mt-2 text-xs text-ink-soft">They sign in with that email address and land in this firm. Members do the work; admins can also change settings and invite people. Only the owner handles billing.</p>
        </Card>
      )}
    </>
  );
}
