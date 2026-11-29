"use client";

import { create } from "zustand";
import { Check } from "lucide-react";

export const useToast = create<{ msg: string | null; show: (m: string) => void }>((set) => ({
  msg: null,
  show: (m) => {
    set({ msg: m });
    setTimeout(() => set((s) => (s.msg === m ? { msg: null } : s)), 2400);
  },
}));

export function Toaster() {
  const msg = useToast((s) => s.msg);
  if (!msg) return null;
  return (
    <div role="status" className="fixed bottom-12 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
      <Check size={15} className="text-brand-soft" /> {msg}
    </div>
  );
}
