import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleAlert, X } from "lucide-react";
import { cn } from "../../lib/cn.js";

const ToastContext = createContext(null);

/** Avisos breves: toast.success("Pago registrado"), toast.error("…") */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (type, message) => {
      const id = ++seq.current;
      setItems((list) => [...list.slice(-2), { id, type, message }]);
      setTimeout(() => dismiss(id), type === "error" ? 6000 : 3500);
    },
    [dismiss],
  );

  const toast = useMemo(() => ({ success: (m) => push("success", m), error: (m) => push("error", m) }), [push]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Celular: arriba centrado (no tapa el botón flotante). Escritorio: abajo a la derecha. */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]
                   sm:inset-x-auto sm:top-auto sm:bottom-0 sm:right-0 sm:items-end sm:p-5"
        aria-live="polite"
      >
        {items.map((t) => {
          const Icon = t.type === "error" ? CircleAlert : CircleCheck;
          return (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-pop"
            >
              <Icon className={cn("mt-0.5 size-5 shrink-0", t.type === "error" ? "text-bad" : "text-ok")} aria-hidden="true" />
              <p className="flex-1 text-sm">{t.message}</p>
              <button type="button" onClick={() => dismiss(t.id)} className="-m-1 p-1 text-muted hover:text-ink" aria-label="Cerrar aviso">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast debe usarse dentro de <ToastProvider>");
  return ctx;
}
