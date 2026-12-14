import { useEffect, useRef, useState } from "react";
import Spinner from "../components/ui/Spinner.jsx";

const GIS_URL = "https://accounts.google.com/gsi/client";
let gisPromise;

/** Carga una sola vez el script de Google Identity Services. */
function cargarGoogle() {
  gisPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_URL;
    script.async = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gisPromise = undefined; // permitir reintentar
      script.remove();
      reject(new Error("No se pudo cargar el inicio de sesión de Google. Revisá tu conexión."));
    };
    document.head.appendChild(script);
  });
  return gisPromise;
}

/**
 * Botón oficial "Acceder con Google". Al elegir la cuenta, llama a onCredential(idToken).
 * El token se verifica en la API (/api/auth/google): el front no decide quién entra.
 */
export default function GoogleButton({ clientId, onCredential, onError }) {
  const ref = useRef(null);
  const handlers = useRef({ onCredential, onError });
  const [listo, setListo] = useState(false);

  useEffect(() => {
    handlers.current = { onCredential, onError };
  });

  useEffect(() => {
    let alive = true;
    cargarGoogle()
      .then((google) => {
        if (!alive || !ref.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (res) => handlers.current.onCredential(res.credential),
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        google.accounts.id.renderButton(ref.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text: "signin_with",
          logo_alignment: "center",
          locale: "es",
          width: Math.min(400, ref.current.offsetWidth || 320),
        });
        setListo(true);
      })
      .catch((err) => alive && handlers.current.onError(err.message));
    return () => {
      alive = false;
    };
  }, [clientId]);

  return (
    <div className="flex min-h-11 flex-col items-stretch">
      {!listo && (
        <p className="flex items-center justify-center gap-2 py-2.5 text-sm text-muted" role="status">
          <Spinner className="size-4" /> Cargando Google…
        </p>
      )}
      {/* Google dibuja su botón dentro de este div */}
      <div ref={ref} className="flex w-full justify-center" />
    </div>
  );
}
