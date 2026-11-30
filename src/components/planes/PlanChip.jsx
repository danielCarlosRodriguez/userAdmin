import { cn } from "../../lib/cn.js";
import { dotPlan } from "../../lib/planes.js";

/**
 * Plan: punto de color + nombre.
 * - Por defecto, etiqueta con borde (detalle del usuario).
 * - `plain`: sin borde ni relleno, alineado con el texto de alrededor (tablas y tarjetas).
 */
export default function PlanChip({ plan, plain = false, className }) {
  if (!plan) return <span className={cn("text-sm text-muted", className)}>Sin plan</span>;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5",
        plain ? "text-sm" : "rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold",
        className,
      )}
    >
      <span className={cn("size-2 shrink-0 rounded-full", dotPlan(plan.color))} aria-hidden="true" />
      <span className="truncate">{plan.nombre}</span>
    </span>
  );
}
