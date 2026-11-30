import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";

/** Enlace de regreso arriba del título. */
export default function VolverA({ to, children }) {
  return (
    <Link to={to} className="-mb-3 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted hover:text-ink sm:min-h-0">
      <ArrowLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}
