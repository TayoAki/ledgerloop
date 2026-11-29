import Link from "next/link";
export default function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/pricing" className="mb-6 flex items-center gap-2 text-sm font-semibold text-ink"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-white">LL</span> LedgerLoop</Link>
        <div className="rounded-xl border border-paper-line bg-paper-card p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-5 space-y-3">{children}</div>
        </div>
        {footer && <div className="mt-4 text-center text-sm text-ink-soft">{footer}</div>}
      </div>
    </main>
  );
}
export const inputCls = "mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
export const primaryCls = "inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-deep";
export const secondaryCls = "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-paper-line bg-white px-4 text-sm font-medium text-ink hover:bg-paper-sunk";
