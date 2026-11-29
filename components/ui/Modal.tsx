"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export default function Modal({ open, onClose, title, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-4 pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-label={title} className={`w-full ${width} overflow-hidden rounded-xl border border-paper-line bg-paper-card shadow-xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-paper-line px-4 py-3">
          <div className="text-sm font-semibold">{title}</div>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
