import { useState } from "react";
import { Link } from "react-router";
import { Archive, ArchiveRestore, CalendarClock, Layers, Pencil, Plus, Trash2, Users } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import Modal from "../components/ui/Modal.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import PlanModal from "../components/planes/PlanModal.jsx";
import { api } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { formatMonto } from "../lib/format.js";
import { dotPlan, esPromo, formatDuracion } from "../lib/planes.js";
import { useApi } from "../lib/useApi.js";

function PlanCard({ plan, planes, onEditar, onArchivar, onEliminar }) {
  const archivado = !plan.activo;
  const siguiente = esPromo(plan) ? planes.find((p) => p.id === plan.planSiguienteId) : null;
  return (
    <Card className={cn("flex flex-col gap-4 p-4 sm:p-5", archivado && "bg-hover/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("size-3 shrink-0 rounded-full", dotPlan(plan.color))} aria-hidden="true" />
          <h3 className="truncate text-lg font-semibold">{plan.nombre}</h3>
        </div>
        {archivado && <span className="shrink-0 rounded-full bg-hover px-2.5 py-0.5 text-xs font-semibold text-muted">Archivado</span>}
      </div>

      <p>
        <span className="num text-[1.75rem] font-semibold leading-none">{formatMonto(plan.precio)}</span>
        <span className="text-muted"> / mes</span>
      </p>

      <p className="flex items-center gap-1.5 text-sm text-muted">
        <CalendarClock className="size-4" aria-hidden="true" />
        {siguiente ? (
          <span>
            <span className="font-medium text-ink">{formatDuracion(plan.duracionMeses)}</span>, después pasa a{" "}
            <span className="font-medium text-ink">{siguiente.nombre}</span> (<span className="num">{formatMonto(siguiente.precio)}</span>)
          </span>
        ) : (
          formatDuracion(null)
        )}
      </p>

      {plan.descripcion && <p className="text-sm text-muted">{plan.descripcion}</p>}

      <Link
        to={`/usuarios?plan=${plan.id}`}
        className="inline-flex min-h-10 items-center gap-1.5 self-start text-sm font-medium text-accent-text hover:underline"
      >
        <Users className="size-4" aria-hidden="true" />
        {plan.usuarios} {plan.usuarios === 1 ? "usuario activo" : "usuarios activos"}
      </Link>

      <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => onEditar(plan)}>Editar</Button>
        <Button variant="secondary" size="sm" icon={archivado ? ArchiveRestore : Archive} onClick={() => onArchivar(plan)}>
          {archivado ? "Reactivar" : "Archivar"}
        </Button>
        {plan.usuarios === 0 && (
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => onEliminar(plan)} className="text-bad hover:bg-bad-bg">
            Eliminar
          </Button>
        )}
      </div>
    </Card>
  );
}

/** Tipos de plan (Normal, Promo, VIP…): precio, descripción y color. Se asignan a cada usuario. */
export default function Planes() {
  const toast = useToast();
  const { data, error, reload } = useApi("/plans");
  const lista = { data: data?.items ?? null, error };
  const [editar, setEditar] = useState(undefined); // undefined: cerrado · null: nuevo · plan: editar
  const [eliminar, setEliminar] = useState(null);
  const [borrando, setBorrando] = useState(false);

  async function archivar(plan) {
    try {
      await api(`/plans/${plan.id}`, { method: "PATCH", body: { activo: !plan.activo } });
      toast.success(plan.activo ? `"${plan.nombre}" archivado: ya no se puede asignar a nuevos usuarios` : `"${plan.nombre}" reactivado`);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function confirmarEliminar() {
    setBorrando(true);
    try {
      await api(`/plans/${eliminar.id}`, { method: "DELETE" });
      toast.success(`Plan "${eliminar.nombre}" eliminado`);
      setEliminar(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBorrando(false);
    }
  }

  const header = (
    <PageHeader
      title="Planes"
      description="Cada usuario tiene un plan y paga su precio como cuota mensual."
      actions={<Button icon={Plus} onClick={() => setEditar(null)}>Nuevo plan</Button>}
    />
  );

  const activos = lista.data?.filter((p) => p.activo) ?? [];
  const archivados = lista.data?.filter((p) => !p.activo) ?? [];
  const cardProps = { planes: lista.data ?? [], onEditar: setEditar, onArchivar: archivar, onEliminar: setEliminar };

  return (
    <>
      {header}

      {lista.error ? (
        <ErrorBlock error={lista.error} onRetry={reload} />
      ) : !lista.data ? (
        <LoadingBlock />
      ) : lista.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={Layers}
            title="Todavía no hay planes"
            description="Creá al menos uno (por ejemplo, Normal) para poder inscribir usuarios."
            action={<Button icon={Plus} onClick={() => setEditar(null)}>Crear el primer plan</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {activos.map((p) => <PlanCard key={p.id} plan={p} {...cardProps} />)}
          </div>
          {archivados.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Archivados · no se pueden asignar a nuevos usuarios
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {archivados.map((p) => <PlanCard key={p.id} plan={p} {...cardProps} />)}
              </div>
            </section>
          )}
        </>
      )}

      {editar !== undefined && <PlanModal key={editar?.id ?? "nuevo"} plan={editar} planes={lista.data ?? []} onClose={() => setEditar(undefined)} onSaved={reload} />}

      {eliminar && (
        <Modal
          open
          onClose={() => !borrando && setEliminar(null)}
          title={`¿Eliminar el plan ${eliminar.nombre}?`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEliminar(null)} disabled={borrando}>Cancelar</Button>
              <Button variant="danger" icon={Trash2} loading={borrando} onClick={confirmarEliminar}>Eliminar</Button>
            </>
          }
        >
          <p>Se borra definitivamente. Si algún usuario dado de baja lo tenía, no se va a poder eliminar: en ese caso archivalo.</p>
        </Modal>
      )}
    </>
  );
}
