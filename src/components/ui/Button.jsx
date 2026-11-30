import { Link } from "react-router";
import { cn } from "../../lib/cn.js";
import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "bg-surface text-ink border border-line hover:bg-hover",
  ghost: "text-accent-text hover:bg-accent-soft",
  danger: "bg-bad text-white hover:brightness-95",
};

// En celular los botones miden 44px de alto (objetivo táctil); en escritorio, 40px.
const SIZES = {
  sm: "min-h-9 px-3 text-sm gap-1.5",
  md: "min-h-11 sm:min-h-10 px-4 text-[0.9375rem] gap-2",
};

/**
 * Botón del sistema. Con `to` se renderiza como enlace (react-router).
 * `icon` es un componente de lucide-react; `loading` lo deshabilita y muestra un spinner.
 */
export default function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  disabled,
  to,
  className,
  children,
  type = "button",
  ...props
}) {
  const classes = cn(
    "inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap transition-colors",
    "disabled:opacity-60 disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
  const content = (
    <>
      {loading ? <Spinner className="size-4" /> : Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {content}
    </button>
  );
}
