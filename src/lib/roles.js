// Roles del equipo (los mismos que acepta la API: api/_lib/staff.js → ROLES).
export const ROLES = [
  {
    id: "admin",
    label: "Administrador",
    descripcion: "Puede hacer todo: usuarios, cuotas, planes y el equipo.",
  },
  {
    id: "operador",
    label: "Operador",
    descripcion: "Inscribe y edita usuarios y registra pagos. No ve planes ni el equipo.",
  },
];

export const rolLabel = (id) => ROLES.find((r) => r.id === id)?.label ?? id;

export const esAdmin = (user) => user?.rol === "admin";
