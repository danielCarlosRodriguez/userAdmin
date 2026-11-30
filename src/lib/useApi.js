import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

/**
 * GET a la API con estados de carga/error. Se repite cuando cambia `path`.
 * Mientras carga una página nueva conserva los datos anteriores (evita parpadeos en filtros).
 * `reload()` vuelve a pedir los datos. Con path = null no pide nada.
 */
export function useApi(path) {
  const [nonce, setNonce] = useState(0);
  const key = path ? `${path}#${nonce}` : null;
  const [res, setRes] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    api(path, { signal: ctrl.signal })
      .then((data) => setRes({ key, data, error: null }))
      .catch((error) => {
        if (error.name !== "AbortError") setRes((r) => ({ key, data: r.data, error }));
      });
    return () => ctrl.abort();
  }, [key, path]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return {
    data: res.data,
    error: res.key === key ? res.error : null,
    loading: key !== null && res.key !== key,
    reload,
  };
}
