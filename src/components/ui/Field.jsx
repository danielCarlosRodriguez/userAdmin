import { useId } from "react";
import { cn } from "../../lib/cn.js";

const control =
  "w-full rounded-lg border bg-surface px-3 text-[0.9375rem] text-ink placeholder:text-muted/70 " +
  "min-h-11 sm:min-h-10 transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent " +
  "disabled:bg-hover disabled:text-muted";

/**
 * Campo con etiqueta, ayuda y error accesibles.
 * Uso: <Field label="Nombre" error={errors.nombre} required>{(p) => <Input {...p} />}</Field>
 * El render-prop recibe id, aria-invalid y aria-describedby ya conectados.
 */
export default function Field({ label, hint, error, required, className, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5 min-w-0", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="text-bad" aria-hidden="true">
            {" "}*
          </span>
        )}
      </label>
      {children({
        id,
        required,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
      })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(control, props["aria-invalid"] ? "border-bad" : "border-line", className)}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }) {
  return (
    <select
      className={cn(control, "pr-8", props["aria-invalid"] ? "border-bad" : "border-line", className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(control, "py-2.5 min-h-24 resize-y", props["aria-invalid"] ? "border-bad" : "border-line", className)}
      {...props}
    />
  );
}
