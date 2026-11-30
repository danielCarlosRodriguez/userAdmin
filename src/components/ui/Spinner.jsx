import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/cn.js";

export default function Spinner({ className, label }) {
  return (
    <>
      <LoaderCircle className={cn("animate-spin", className)} aria-hidden="true" />
      {label && <span className="sr-only">{label}</span>}
    </>
  );
}

/** Estado de carga de una sección completa */
export function LoadingBlock({ label = "Cargando…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-muted" role="status">
      <Spinner className="size-5" />
      <span>{label}</span>
    </div>
  );
}
