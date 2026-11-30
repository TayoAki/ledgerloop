"use client";

// Sign-up's "what does your business do?": as they type, the closest template is picked for them
// and they can see why. Choosing a template by hand stops the automatic pick.
import { useState } from "react";
import { PACKS } from "@/lib/packs";
import { matchPack } from "@/lib/packs/match";
import { inputCls } from "@/components/AuthCard";
import { cn } from "@/lib/cn";

export default function PackPicker({ defaultAbout = "" }: { defaultAbout?: string }) {
  const [about, setAbout] = useState(defaultAbout);
  const [manual, setManual] = useState<string | null>(null);
  const m = matchPack(about);
  const picked = manual ?? (about.trim() ? m.pack : "bookkeeping");
  const name = (id: string) => PACKS[id]?.name ?? id;
  return (
    <div className="space-y-2 text-sm">
      <label className="block">What does your business do?
        <textarea name="about" aria-label="What does your business do" maxLength={500} rows={3} value={about} onChange={(e) => setAbout(e.target.value)}
          className={inputCls} placeholder="e.g. We manage 40 rental units for small landlords, or: a two-person bookkeeping practice for restaurants" />
      </label>
      {about.trim().length > 3 && !manual && (
        <p role="status" className="text-xs text-ink-soft">
          {m.words.length
            ? <>Closest template: <b>{name(m.pack)}</b> (you mentioned {m.words.slice(0, 3).map((w) => `“${w}”`).join(", ")}).{!m.sure && " It's a close call, so check the choice below."}</>
            : <>No template fits that yet, so you&apos;ll <b>start from scratch</b> and describe your own workflows. Pick a template below if one is close.</>}
        </p>
      )}
      <fieldset className="space-y-1"><legend className="mb-1">Template</legend>
        {/* One line per template; only the chosen one shows its description, so 20 templates stay scannable. */}
        <div className={cn("space-y-1", Object.keys(PACKS).length > 5 && "max-h-72 overflow-y-auto pr-1")}>
          {/* The picked template comes first, so it's always in view. */}
          {Object.values(PACKS).sort((a, b) => Number(b.id === picked) - Number(a.id === picked)).map((p) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-paper-line px-2.5 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40">
              <input type="radio" name="pack" value={p.id} checked={picked === p.id} onChange={() => setManual(p.id)} aria-label={p.name} className="mt-0.5" />
              <span><b>{p.name}</b>{picked === p.id && <span className="block text-xs text-ink-soft">{p.blurb}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
