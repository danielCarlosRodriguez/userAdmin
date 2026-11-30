import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import { ToastProvider } from "./components/ui/Toast.jsx";
import { LoadingBlock } from "./components/ui/Spinner.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import Login from "./pages/Login.jsx";
import EnConstruccion from "./pages/EnConstruccion.jsx";
import NoEncontrada from "./pages/NoEncontrada.jsx";
import Usuarios from "./pages/usuarios/Usuarios.jsx";
import UsuarioNuevo from "./pages/usuarios/UsuarioNuevo.jsx";
import UsuarioDetalle from "./pages/usuarios/UsuarioDetalle.jsx";
import UsuarioEditar from "./pages/usuarios/UsuarioEditar.jsx";

// La muestra de componentes solo existe en desarrollo: no entra en el build de producción.
const Estilo = import.meta.env.DEV ? lazy(() => import("./pages/Estilo.jsx")) : null;

/** Rutas privadas: sin sesión, al login (recordando a dónde quería ir). */
function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <LoadingBlock label="Verificando sesión…" />;
  if (status === "out") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route index element={<EnConstruccion title="Resumen" description="Cómo viene el mes: pagos, pendientes y morosos." bloque="Bloque E" />} />
                <Route path="usuarios" element={<Usuarios />} />
                <Route path="usuarios/nuevo" element={<UsuarioNuevo />} />
                <Route path="usuarios/:id" element={<UsuarioDetalle />} />
                <Route path="usuarios/:id/editar" element={<UsuarioEditar />} />
                <Route path="cuotas" element={<EnConstruccion title="Cuotas" description="Registrá los pagos del mes y mirá quién debe." bloque="Bloque D" />} />
                {Estilo && (
                  <Route
                    path="estilo"
                    element={
                      <Suspense fallback={<LoadingBlock />}>
                        <Estilo />
                      </Suspense>
                    }
                  />
                )}
                <Route path="*" element={<NoEncontrada />} />
              </Route>
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
