import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/**
 * Ventana modal sobre <dialog> nativo: trampa de foco, Escape y capa oscura incluidos.
 * En celular se abre como hoja desde abajo; en escritorio, centrada.
 */
export default function Modal({ open, onClose, title, description, children, footer }) {
  const ref = useRef(null);
  const titleId = useId();
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Escape: dejamos que el padre decida cerrar
        onClose?.();
      }}
      // Clic en la capa oscura: solo si el clic empezó Y terminó ahí. Si empezó adentro (por ejemplo,
      // seleccionando el texto de un campo) y se soltó afuera, el navegador igual lo reporta como un
      // clic en el <dialog>, y no hay que cerrar.
      onMouseDown={(e) => (pressedOnBackdrop.current = e.target === ref.current)}
      onClick={(e) => {
        if (e.target === ref.current && pressedOnBackdrop.current) onClose?.();
        pressedOnBackdrop.current = false;
      }}
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-surface p-0 text-ink shadow-pop
                 sm:m-auto sm:max-w-lg sm:rounded-card"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-balance">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
            aria-label="Cerrar"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
