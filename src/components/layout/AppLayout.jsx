import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { LayoutDashboard, Users, Wallet, Inbox, Layers, ShieldCheck, UserPlus, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../../auth/AuthContext.jsx";
import { cn } from "../../lib/cn.js";
import { useApi } from "../../lib/useApi.js";
import { rolLabel } from "../../lib/roles.js";
import Avatar from "../ui/Avatar.jsx";
import Logo from "./Logo.jsx";

const NAV = [
  { to: "/", label: "Resumen", icon: LayoutDashboard, end: true },
  { to: "/usuarios", label: "Usuarios", icon: Users, end: true },
  { to: "/cuotas", label: "Cuotas", icon: Wallet },
  { to: "/solicitudes", label: "Solicitudes", icon: Inbox, contador: "solicitudes" },
  { to: "/planes", label: "Planes", icon: Layers, roles: ["admin"] },
  { to: "/equipo", label: "Equipo", icon: ShieldCheck, roles: ["admin"] },
];

function NavItems({ onNavigate }) {
  const { user } = useAuth();
  const location = useLocation();
  const items = NAV.filter((i) => !i.roles || i.roles.includes(user?.rol));
  // Solicitudes pendientes del formulario web: se vuelve a consultar al cambiar de pantalla.
  const { data } = useApi(`/solicitudes?conteo=1&en=${encodeURIComponent(location.pathname)}`);
  const contadores = { solicitudes: data?.pendientes ?? 0 };
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon, end, contador }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors lg:min-h-10",
              isActive ? "bg-accent-soft font-semibold text-accent-strong" : "text-muted hover:bg-hover hover:text-ink",
            )
          }
        >
          <Icon className="size-[1.125rem] shrink-0" aria-hidden="true" />
          {label}
          {contador && contadores[contador] > 0 && (
            <span className="num ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${contadores[contador]} pendientes`}>
              {contadores[contador]}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Logo />
      <NavLink
        to="/usuarios/nuevo"
        onClick={onNavigate}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 font-semibold text-white transition-colors hover:bg-accent-hover lg:min-h-10"
      >
        <UserPlus className="size-4" aria-hidden="true" />
        Nueva inscripción
      </NavLink>
      <NavItems onNavigate={onNavigate} />
      {user && (
        <div className="mt-auto flex items-center gap-3 border-t border-line px-1 pt-4">
          <Avatar nombre={user.nombre || user.email} foto={user.foto} />
          <div className="min-w-0 text-sm">
            <p className="truncate font-semibold">{user.nombre || user.email}</p>
            <p className="truncate text-muted">{rolLabel(user.rol)}</p>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={logout}
        className="-mt-4 flex min-h-11 items-center gap-3 rounded-lg px-3 text-muted transition-colors hover:bg-hover hover:text-ink lg:min-h-10"
      >
        <LogOut className="size-[1.125rem]" aria-hidden="true" />
        Cerrar sesión
      </button>
    </div>
  );
}

/**
 * Escritorio (≥1024px): barra lateral fija.
 * Celular/tablet: barra superior con menú desplegable + botón flotante "Inscribir".
 */
export default function AppLayout() {
  const location = useLocation();
  // El menú se abre "para" la ruta actual: al navegar a otra, queda cerrado solo.
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === location.pathname;
  const setMenuOpen = (open) => setMenuPath(open ? location.pathname : null);

  // Mientras el menú está abierto: bloquear el scroll del fondo y cerrar con Escape.
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuPath(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const enInscripcion = location.pathname === "/usuarios/nuevo";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        Saltar al contenido
      </a>

      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      {/* Barra superior (celular/tablet) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
        <div className="flex h-14 items-center">
          <Logo compact />
        </div>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="-mr-2 grid size-11 place-items-center rounded-lg text-ink hover:bg-hover"
          aria-label="Abrir menú"
          aria-expanded={menuOpen}
          aria-controls="menu-movil"
        >
          <Menu className="size-6" aria-hidden="true" />
        </button>
      </header>

      {/* Menú desplegable (celular/tablet) */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" id="menu-movil" role="dialog" aria-modal="true" aria-label="Menú">
          <button type="button" className="absolute inset-0 bg-ink/45" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-pop">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-2 top-[calc(env(safe-area-inset-top)+0.5rem)] grid size-11 place-items-center rounded-lg text-muted hover:bg-hover"
              aria-label="Cerrar menú"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <main id="contenido" className="min-w-0 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Outlet />
        </div>
      </main>

      {/* Botón flotante (celular/tablet) */}
      {!enInscripcion && (
        <NavLink
          to="/usuarios/nuevo"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-20 flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-white shadow-pop hover:bg-accent-hover lg:hidden"
        >
          <UserPlus className="size-5" aria-hidden="true" />
          Inscribir
        </NavLink>
      )}
    </div>
  );
}
