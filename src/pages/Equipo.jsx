import { useState } from "react";
import { Pencil, Plus, ShieldCheck, Trash2, UserCheck, UserX } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import DataTable from "../components/ui/DataTable.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import Modal from "../components/ui/Modal.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import IntegranteModal from "../components/equipo/IntegranteModal.jsx";
import { api } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { formatFechaHora } from "../lib/format.js";
import { rolLabel } from "../lib/roles.js";
import { useApi } from "../lib/useApi.js";

const chip = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap";

function RolBadge({ rol }) {
  return <span className={cn(chip, rol === "admin" ? "bg-accent-soft text-accent-strong" : "bg-hover text-ink")}>{rolLabel(rol)}</span>;
}

function AccesoBadge({ activo }) {
  return <span className={cn(chip, activo ? "bg-ok-bg text-ok" : "bg-hover text-muted")}>{activo ? "Con acceso" : "Sin acceso"}</span>;
}

/** Personas que pueden entrar al panel (con su cuenta de Google) y su rol. Solo administradores. */
export default function Equipo() {
  const toast = useToast();
  const { user } = useAuth();
  const { data, error, reload } = useApi("/staff");
  const [editar, setEditar] = useState(undefined); // undefined: cerrado · null: agregar · integrante: editar
  const [eliminar, setEliminar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  // El dueño (ADMIN_EMAIL) y uno mismo no se pueden desactivar, eliminar ni cambiar de rol.
  const bloqueado = (p) => p.dueno || p.id === user?.id;

  async function cambiarAcceso(p) {
    try {
      await api(`/staff/${p.id}`, { method: "PATCH", body: { activo: !p.activo } });
      toast.success(p.activo ? `${p.nombre || p.email} ya no puede entrar` : `${p.nombre || p.email} puede volver a entrar`);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function confirmarEliminar() {
    setBorrando(true);
    try {
      await api(`/staff/${eliminar.id}`, { method: "DELETE" });
      toast.success(`${eliminar.nombre || eliminar.email} fue quitado del equipo`);
      setEliminar(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBorrando(false);
    }
  }

  const columns = [
    {
      key: "persona",
      header: "Persona",
      mobile: "title",
      render: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar nombre={p.nombre || p.email} foto={p.foto} />
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {p.nombre || "Sin nombre todavía"}
              {p.id === user?.id && <span className="font-normal text-muted"> (vos)</span>}
            </p>
            <p className="truncate text-sm font-normal text-muted">{p.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "rol",
      header: "Rol",
      mobile: "aside",
      asideOrder: 1,
      render: (p) => (
        <span className="inline-flex flex-wrap justify-end gap-1.5">
          <RolBadge rol={p.rol} />
          {p.dueno && (
            <span className={cn(chip, "bg-warn-bg text-warn")} title="Solo vos ves esta cuenta: para el resto del equipo está oculta">
              Dueño · oculto
            </span>
          )}
        </span>
      ),
    },
    { key: "activo", header: "Acceso", mobile: "aside", asideOrder: 2, render: (p) => <AccesoBadge activo={p.activo} /> },
    {
      key: "ultimoAcceso",
      header: "Último ingreso",
      mobile: "meta",
      className: "num",
      render: (p) => (p.ultimoAcceso ? formatFechaHora(p.ultimoAcceso) : <span className="text-muted">Todavía no entró</span>),
    },
    {
      key: "acciones",
      header: <span className="sr-only">Acciones</span>,
      mobile: "action",
      align: "right",
      render: (p) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditar(p)}>Editar</Button>
          {!bloqueado(p) && (
            <>
              <Button variant="secondary" size="sm" icon={p.activo ? UserX : UserCheck} onClick={() => cambiarAcceso(p)}>
                {p.activo ? "Quitar acceso" : "Devolver acceso"}
              </Button>
              <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setEliminar(p)} className="text-bad hover:bg-bad-bg" aria-label={`Eliminar a ${p.nombre || p.email}`}>
                <span className="md:sr-only">Eliminar</span>
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Equipo"
        description="Quiénes pueden entrar al panel con su cuenta de Google, y qué pueden hacer."
        actions={<Button icon={Plus} onClick={() => setEditar(null)}>Agregar persona</Button>}
      />

      {error ? (
        <ErrorBlock error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock />
      ) : data.items.length === 0 ? (
        <Card>
          <EmptyState icon={ShieldCheck} title="Todavía no hay nadie en el equipo" />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <DataTable columns={columns} rows={data.items} caption="Equipo" rowClassName={(p) => !p.activo && "opacity-70"} />
        </Card>
      )}

      {editar !== undefined && (
        <IntegranteModal
          key={editar?.id ?? "nuevo"}
          integrante={editar}
          rolBloqueado={Boolean(editar) && bloqueado(editar)}
          onClose={() => setEditar(undefined)}
          onSaved={reload}
        />
      )}

      {eliminar && (
        <Modal
          open
          onClose={() => !borrando && setEliminar(null)}
          title={`¿Quitar a ${eliminar.nombre || eliminar.email} del equipo?`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEliminar(null)} disabled={borrando}>Cancelar</Button>
              <Button variant="danger" icon={Trash2} loading={borrando} onClick={confirmarEliminar}>Quitar del equipo</Button>
            </>
          }
        >
          <p>Deja de poder entrar al panel en el momento. Si más adelante vuelve, hay que agregarlo de nuevo.</p>
        </Modal>
      )}
    </>
  );
}
