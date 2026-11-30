import { cn } from "../../lib/cn.js";

export default function Card({ as: Tag = "section", className, children, ...props }) {
  return (
    <Tag className={cn("rounded-card border border-line bg-surface shadow-card", className)} {...props}>
      {children}
    </Tag>
  );
}

/** Tarjeta de indicador (KPI). `tone` colorea el número según el estado. */
export function StatCard({ label, value, hint, tone, progress }) {
  const toneText = { ok: "text-ok", warn: "text-warn", bad: "text-bad" }[tone] ?? "text-ink";
  const toneBar = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" }[tone] ?? "bg-accent";
  return (
    <Card className="flex flex-col gap-2 p-4 min-w-0">
      <span className="text-sm text-muted">{label}</span>
      <span className={cn("num text-2xl sm:text-[1.75rem] font-semibold leading-none", toneText)}>{value}</span>
      {progress !== undefined && (
        <span className="h-1.5 w-full overflow-hidden rounded-full bg-hover" aria-hidden="true">
          <span className={cn("block h-full rounded-full", toneBar)} style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </span>
      )}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </Card>
  );
}
