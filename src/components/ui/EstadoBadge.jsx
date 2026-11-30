import { CircleCheck, Clock, TriangleAlert, CircleMinus, CircleDashed } from "lucide-react";
import { cn } from "../../lib/cn.js";

// Estados que devuelve la API (api/_lib/cuotas.js). El color nunca va solo: siempre ícono + texto.
const ESTADOS = {
  al_dia: { label: "Al día", icon: CircleCheck, className: "bg-ok-bg text-ok" },
  pendiente: { label: "Pendiente", icon: Clock, className: "bg-warn-bg text-warn" },
  moroso: { label: "Moroso", icon: TriangleAlert, className: "bg-bad-bg text-bad" },
  inactivo: { label: "Inactivo", icon: CircleMinus, className: "bg-hover text-muted" },
  no_aplica: { label: "Sin alta aún", icon: CircleDashed, className: "bg-hover text-muted" },
};

/** Etiqueta del estado de cuota. `meses` agrega "· 2 meses" a los morosos. */
export default function EstadoBadge({ estado, meses, className }) {
  const cfg = ESTADOS[estado] ?? ESTADOS.no_aplica;
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        cfg.className,
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
      {estado === "moroso" && meses > 0 && (
        <span className="font-medium">
          · {meses} {meses === 1 ? "mes" : "meses"}
        </span>
      )}
    </span>
  );
}
