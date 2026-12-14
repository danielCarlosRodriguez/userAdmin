import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import { ToastProvider } from "./components/ui/Toast.jsx";
import { LoadingBlock } from "./components/ui/Spinner.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import Login from "./pages/Login.jsx";
import Resumen from "./pages/Resumen.jsx";
import NoEncontrada from "./pages/NoEncontrada.jsx";
import Cuotas from "./pages/Cuotas.jsx";
import Planes from "./pages/Planes.jsx";
import Equipo from "./pages/Equipo.jsx";
import Inscripcion from "./pages/Inscripcion.jsx";
import Solicitudes from "./pages/Solicitudes.jsx";
import SinPermiso from "./pages/SinPermiso.jsx";
import { esAdmin } from "./lib/roles.js";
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

/** Rutas solo para administradores (Planes, Equipo). La API también lo controla: esto es para no mostrar pantallas que darían 403. */
function SoloAdmin() {
  const { user } = useAuth();
  return esAdmin(user) ? <Outlet /> : <SinPermiso />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            {/* Pública: el formulario que completa el propio cliente desde su celular */}
            <Route path="/inscripcion" element={<Inscripcion />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route index element={<Resumen />} />
                <Route path="usuarios" element={<Usuarios />} />
                <Route path="usuarios/nuevo" element={<UsuarioNuevo />} />
                <Route path="usuarios/:id" element={<UsuarioDetalle />} />
                <Route path="usuarios/:id/editar" element={<UsuarioEditar />} />
                <Route path="cuotas" element={<Cuotas />} />
                <Route path="solicitudes" element={<Solicitudes />} />
                <Route element={<SoloAdmin />}>
                  <Route path="planes" element={<Planes />} />
                  <Route path="equipo" element={<Equipo />} />
                </Route>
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
