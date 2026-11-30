import { Link } from "react-router";
import { cn } from "../../lib/cn.js";

/** Marca: monograma "uA" + nombre. */
export default function Logo({ compact = false, className }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5 rounded-lg", className)} aria-label="userAdmin, ir al resumen">
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-sm font-bold text-white" aria-hidden="true">
        uA
      </span>
      <span className={cn("font-bold tracking-tight", compact ? "text-lg" : "text-xl")}>userAdmin</span>
    </Link>
  );
}
