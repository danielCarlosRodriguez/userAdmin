import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);

/**
 * status: "loading" (verificando la cookie) | "in" | "out"
 * user: integrante del equipo logueado { id, email, nombre, foto, rol, dueno } (null sin sesión)
 * googleClientId: lo da la API (/auth/me) para dibujar el botón de Google; null si falta configurarlo
 * sinConexion: no se pudo consultar /auth/me (sin internet o servidor caído)
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [googleClientId, setGoogleClientId] = useState(null);
  const [sinConexion, setSinConexion] = useState(false);

  useEffect(() => {
    let alive = true;
    api("/auth/me")
      .then((r) => {
        if (!alive) return;
        setGoogleClientId(r.googleClientId);
        setUser(r.user);
        setStatus(r.authenticated ? "in" : "out");
      })
      .catch(() => {
        if (!alive) return;
        setSinConexion(true);
        setStatus("out");
      });
    // Si la sesión vence o le quitan el acceso mientras usa la app, cualquier 401 devuelve al login.
    const onUnauthorized = () => {
      setUser(null);
      setStatus("out");
    };
    window.addEventListener("ua:unauthorized", onUnauthorized);
    return () => {
      alive = false;
      window.removeEventListener("ua:unauthorized", onUnauthorized);
    };
  }, []);

  /** `credential`: el ID token que devuelve el botón de Google. */
  const loginGoogle = useCallback(async (credential) => {
    const r = await api("/auth/google", { method: "POST", body: { credential } });
    setUser(r.user);
    setStatus("in");
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setStatus("out");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ status, user, googleClientId, sinConexion, loginGoogle, logout }}>{children}</AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
