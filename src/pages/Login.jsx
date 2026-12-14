import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext.jsx";
import GoogleButton from "../auth/GoogleButton.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import Spinner from "../components/ui/Spinner.jsx";

export default function Login() {
  const { status, googleClientId, sinConexion, loginGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [entrando, setEntrando] = useState(false);

  const destino = location.state?.from || "/";
  if (status === "in") return <Navigate to={destino} replace />;

  async function onCredential(credential) {
    setEntrando(true);
    setError("");
    try {
      await loginGoogle(credential);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEntrando(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-accent text-lg font-bold text-white" aria-hidden="true">
            uA
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">userAdmin</h1>
            <p className="text-muted">Inscripciones y cuotas</p>
          </div>
        </div>

        <Card className="flex flex-col gap-4 p-5 sm:p-6">
          <p className="text-center text-sm text-muted">Entrá con la cuenta de Google que te agregaron al equipo.</p>

          {status === "loading" ? (
            <p className="flex items-center justify-center gap-2 py-2.5 text-sm text-muted" role="status">
              <Spinner className="size-4" /> Verificando sesión…
            </p>
          ) : sinConexion ? (
            <div role="alert" className="flex flex-col gap-3 rounded-lg bg-bad-bg px-3 py-2.5 text-sm font-medium text-bad">
              No se pudo conectar con el servidor. Revisá tu conexión.
              <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
                Reintentar
              </Button>
            </div>
          ) : !googleClientId ? (
            <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad">
              El inicio de sesión con Google no está configurado (falta GOOGLE_CLIENT_ID en el servidor).
            </p>
          ) : entrando ? (
            <p className="flex items-center justify-center gap-2 py-2.5 text-sm text-muted" role="status">
              <Spinner className="size-4" /> Entrando…
            </p>
          ) : (
            <GoogleButton clientId={googleClientId} onCredential={onCredential} onError={setError} />
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad">
              {error}
            </p>
          )}
        </Card>
        <p className="text-center text-xs text-muted">La sesión dura 12 horas en este dispositivo.</p>
      </div>
    </main>
  );
}
