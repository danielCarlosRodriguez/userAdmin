import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatPeriodo, periodoActual } from "../../lib/format.js";

const sumarMes = (p, n) => {
  const [y, m] = p.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

/** Selector de mes: ‹ Noviembre 2026 ›. No deja pasar del mes actual. */
export default function MesSelector({ value, onChange }) {
  const actual = periodoActual();
  return (
    <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
      <button type="button" onClick={() => onChange(sumarMes(value, -1))} className="grid size-10 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink sm:size-9" aria-label="Mes anterior">
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <span className="min-w-36 text-center font-semibold" aria-live="polite">{formatPeriodo(value)}</span>
      <button
        type="button"
        onClick={() => onChange(sumarMes(value, 1))}
        disabled={value >= actual}
        className="grid size-10 place-items-center rounded-md text-muted hover:bg-hover hover:text-ink disabled:opacity-35 sm:size-9"
        aria-label="Mes siguiente"
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
