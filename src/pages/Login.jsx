import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import Field, { Input } from "../components/ui/Field.jsx";

export default function Login() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const destino = location.state?.from || "/";
  if (status === "in") return <Navigate to={destino} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (!password) return setError("Ingresá la contraseña");
    setLoading(true);
    setError("");
    try {
      await login(password);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err.message);
      setPassword("");
    } finally {
      setLoading(false);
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

        <Card className="p-5 sm:p-6">
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <Field label="Contraseña del equipo" error={error}>
              {(p) => (
                <div className="relative">
                  <Input
                    {...p}
                    type={visible ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted hover:text-ink"
                    aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-pressed={visible}
                  >
                    {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                  </button>
                </div>
              )}
            </Field>
            <Button type="submit" icon={LogIn} loading={loading} className="w-full">
              Entrar
            </Button>
          </form>
        </Card>
        <p className="text-center text-xs text-muted">La sesión dura 12 horas en este dispositivo.</p>
      </div>
    </main>
  );
}
