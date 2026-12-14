import { useState } from "react";
import { cn } from "../../lib/cn.js";

const inicialesDe = (texto = "") =>
  texto
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

/** Foto de perfil (la de Google) o, si no hay, iniciales sobre el color de acento. */
export default function Avatar({ nombre, foto, className }) {
  const [rota, setRota] = useState(false);
  const base = cn("size-9 shrink-0 rounded-full", className);
  if (foto && !rota) {
    // no-referrer: las fotos de Google a veces se niegan a cargar si se envía el sitio de origen
    return <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setRota(true)} className={cn(base, "object-cover")} />;
  }
  return (
    <span className={cn(base, "grid place-items-center bg-accent-soft text-xs font-semibold text-accent-strong")} aria-hidden="true">
      {inicialesDe(nombre) || "?"}
    </span>
  );
}
