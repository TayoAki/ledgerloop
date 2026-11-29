import { cn } from "@/lib/cn";
import type { ReactNode, ButtonHTMLAttributes } from "react";

type Tone = "neutral" | "brand" | "amber" | "rose" | "sky" | "violet";

const toneClass: Record<Tone, string> = {
  neutral: "bg-paper-sunk text-ink-soft",
  brand: "bg-brand-soft text-brand-deep",
  amber: "bg-amber-soft text-amber",
  rose: "bg-rose-soft text-rose",
  sky: "bg-sky-soft text-sky",
  violet: "bg-violet-soft text-violet",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4", toneClass[tone], className)}>
      {children}
    </span>
  );
}

export function Card({ children, className, onClick, active }: { children: ReactNode; className?: string; onClick?: () => void; active?: boolean }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-xl border bg-paper-card p-4 shadow-[0_1px_0_rgba(0,0,0,0.02)]",
        active ? "border-brand ring-2 ring-brand/15" : "border-paper-line",
        onClick && "cursor-pointer transition hover:border-ink-faint/50",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = "secondary", size = "md", className, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-brand text-white hover:bg-brand-deep",
        variant === "secondary" && "border border-paper-line bg-paper-card text-ink hover:bg-paper-sunk",
        variant === "ghost" && "text-ink-soft hover:bg-paper-sunk hover:text-ink",
        variant === "danger" && "border border-rose/30 bg-rose-soft text-rose hover:bg-rose/10",
        className,
      )}
    />
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{children}</h3>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-paper-line bg-paper-card p-4">
      <div className="text-xs text-ink-soft">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

export function Meter({ value, tone = "brand" }: { value: number; tone?: "brand" | "amber" | "rose" }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-sunk">
      <div
        className={cn("h-full rounded-full", tone === "brand" ? "bg-brand" : tone === "amber" ? "bg-amber" : "bg-rose")}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly T[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex border-b border-paper-line bg-paper-card px-4">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={cn(
            "-mb-px border-b-2 px-4 py-3 text-sm font-medium transition",
            value === t ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink",
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center p-10 text-center">
      <div className="text-sm font-medium">{title}</div>
      <div className="mt-1 max-w-xs text-sm text-ink-soft">{body}</div>
    </div>
  );
}
