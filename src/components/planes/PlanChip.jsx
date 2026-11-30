import { cn } from "../../lib/cn.js";
import { dotPlan } from "../../lib/planes.js";

/** Etiqueta de plan: punto de color + nombre. Sin plan → "Sin plan". */
export default function PlanChip({ plan, className }) {
  if (!plan) return <span className={cn("text-sm text-muted", className)}>Sin plan</span>;
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", dotPlan(plan.color))} aria-hidden="true" />
      <span className="truncate">{plan.nombre}</span>
    </span>
  );
}
