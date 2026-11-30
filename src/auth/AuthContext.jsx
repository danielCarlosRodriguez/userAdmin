import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);

/** status: "loading" (verificando la cookie) | "in" | "out" */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let alive = true;
    api("/auth/me")
      .then((r) => alive && setStatus(r.authenticated ? "in" : "out"))
      .catch(() => alive && setStatus("out"));
    // Si la sesión vence mientras se usa la app, cualquier 401 devuelve al login.
    const onUnauthorized = () => setStatus("out");
    window.addEventListener("ua:unauthorized", onUnauthorized);
    return () => {
      alive = false;
      window.removeEventListener("ua:unauthorized", onUnauthorized);
    };
  }, []);

  const login = useCallback(async (password) => {
    await api("/auth/login", { method: "POST", body: { password } });
    setStatus("in");
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setStatus("out");
    }
  }, []);

  return <AuthContext.Provider value={{ status, login, logout }}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
