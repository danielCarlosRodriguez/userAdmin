import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, Search, UserPlus, Users, X } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import DataTable from "../../components/ui/DataTable.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorBlock from "../../components/ui/ErrorBlock.jsx";
import EstadoBadge from "../../components/ui/EstadoBadge.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../../components/ui/Spinner.jsx";
import { Select } from "../../components/ui/Field.jsx";
import { promoEnCurso } from "../../lib/cuotas.js";
import { useApi } from "../../lib/useApi.js";
import { formatDocumento, formatMonto, formatPeriodo } from "../../lib/format.js";
import PlanChip from "../../components/planes/PlanChip.jsx";

const LIMIT = 20;

/** Lista de usuarios. Búsqueda, filtros y página viven en la URL (se pueden compartir y sobreviven al "atrás"). */
export default function Usuarios() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const estado = params.get("estado") ?? "activo"; // por defecto, solo activos
  const cuota = params.get("cuota") ?? "";
  const plan = params.get("plan") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  // La búsqueda se aplica 300 ms después de dejar de escribir.
  const [texto, setTexto] = useState(q);
  useEffect(() => {
    if (texto.trim() === q) return;
    const t = setTimeout(() => update({ q: texto.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);

  function update(changes) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (!("page" in changes)) next.delete("page"); // cualquier filtro nuevo vuelve a la página 1
        return next;
      },
      { replace: true },
    );
  }

  const query = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
  if (q) query.set("q", q);
  if (estado !== "todos") query.set("estado", estado);
  if (cuota) query.set("cuota", cuota);
  if (plan) query.set("plan", plan);
  const { data, error, loading, reload } = useApi(`/members?${query}`);
  const { data: planesData } = useApi("/plans");
  const planes = planesData?.items ?? [];

  const hayFiltros = Boolean(q || cuota || plan || estado !== "activo");
  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  const columns = [
    {
      key: "nombre",
      header: "Nombre",
      mobile: "title",
      render: (u) => (
        <Link to={`/usuarios/${u.id}`} className="font-medium hover:text-accent-text" onClick={(e) => e.stopPropagation()}>
          {u.apellido}, {u.nombre}
        </Link>
      ),
    },
    { key: "documento", header: "Documento", mobile: "subtitle", render: (u) => <span className="num">{formatDocumento(u.documento)}</span> },
    { key: "telefono", header: "Teléfono", mobile: "meta", render: (u) => <span className="num">{u.telefono || "—"}</span> },
    {
      key: "plan",
      header: "Plan",
      // En celular, arriba a la derecha debajo del estado de pago (alineado a la derecha)
      mobile: "aside",
      asideOrder: 2,
      render: (u) => (
        <span className="flex flex-col items-end md:items-start">
          <PlanChip plan={u.plan} plain />
          <span className="num text-xs text-muted">{formatMonto(u.cuotaMensual)} / mes</span>
          {promoEnCurso(u) && (
            <span className="text-xs text-accent-text">Promo hasta {formatPeriodo(promoEnCurso(u).hasta).toLowerCase()}</span>
          )}
        </span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      mobile: "meta",
      render: (u) =>
        u.estado === "activo" ? (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <span className="size-2 rounded-full bg-ok" aria-hidden="true" />
            Activo
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted">
            <span className="size-2 rounded-full bg-muted/50" aria-hidden="true" />
            Dado de baja
          </span>
        ),
    },
    {
      key: "cuota",
      header: "Estado de pago",
      mobile: "aside",
      asideOrder: 1,
      // Considera todos los meses impagos desde el alta (no solo el actual).
      // A los dados de baja no se les cobra: no tiene sentido mostrar el estado de pago.
      render: (u) =>
        u.estado === "activo" ? (
          <EstadoBadge estado={u.cuota.estado} meses={u.cuota.mesesAdeudados} />
        ) : (
          <span className="text-muted" aria-label="No corresponde">—</span>
        ),
    },
    {
      key: "ir",
      header: <span className="sr-only">Abrir</span>,
      mobile: "hidden",
      align: "right",
      render: () => <ChevronRight className="ml-auto size-4 text-muted" aria-hidden="true" />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Usuarios"
        description={data ? `${data.total} ${data.total === 1 ? "usuario" : "usuarios"}${hayFiltros ? " con estos filtros" : " activos"}` : "Buscá, filtrá y entrá al detalle de cada usuario."}
        // En celular/tablet ya está el botón flotante "Inscribir"
        actions={<Button to="/usuarios/nuevo" icon={UserPlus}>Nueva inscripción</Button>}
        actionsClassName="hidden shrink-0 lg:flex"
      />

      {/* Búsqueda y filtros: en celular, búsqueda arriba y filtros en dos columnas */}
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem_10rem_10rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por nombre, documento o email"
            aria-label="Buscar usuarios"
            className="min-h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 sm:min-h-10"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:contents">
          <Select aria-label="Filtrar por estado" value={estado} onChange={(e) => update({ estado: e.target.value === "activo" ? null : e.target.value })}>
            <option value="activo">Activos</option>
            <option value="inactivo">Dados de baja</option>
            <option value="todos">Todos</option>
          </Select>
          <Select aria-label="Filtrar por estado de pago" value={cuota} onChange={(e) => update({ cuota: e.target.value || null })}>
            <option value="">Pago: todos</option>
            <option value="al_dia">Al día</option>
            <option value="pendiente">Pendientes</option>
            <option value="moroso">Morosos</option>
          </Select>
          <Select aria-label="Filtrar por plan" value={plan} onChange={(e) => update({ plan: e.target.value || null })} className="col-span-2 sm:col-span-1">
            <option value="">Plan: todos</option>
            {planes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}{p.activo ? "" : " (archivado)"}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={reload} />
      ) : (
        <Card className="overflow-hidden">
          {loading && !data ? (
            <LoadingBlock />
          ) : data.items.length === 0 ? (
            hayFiltros ? (
              <EmptyState
                icon={Search}
                title="Ningún usuario coincide"
                description="Probá con otra búsqueda o quitá los filtros."
                action={<Button variant="secondary" icon={X} onClick={() => { setTexto(""); setParams({}, { replace: true }); }}>Quitar filtros</Button>}
              />
            ) : (
              <EmptyState
                icon={Users}
                title="Todavía no hay usuarios inscritos"
                description="Cuando inscribas al primero, va a aparecer acá."
                action={<Button to="/usuarios/nuevo" icon={UserPlus}>Inscribir usuario</Button>}
              />
            )
          ) : (
            <div className={loading ? "opacity-60 transition-opacity" : undefined} aria-busy={loading}>
              <DataTable
                caption="Usuarios"
                columns={columns}
                rows={data.items}
                onRowClick={(u) => navigate(`/usuarios/${u.id}`)}
                rowClassName={(u) => u.cuota.estado === "moroso" && "bg-bad-row"}
                metaLeft
              />
            </div>
          )}

          {data && data.total > LIMIT && (
            <nav aria-label="Paginación" className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
              <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                Anterior
              </Button>
              <span className="num text-sm text-muted">
                Página {page} de {totalPaginas}
              </span>
              <Button variant="secondary" size="sm" disabled={page >= totalPaginas} onClick={() => update({ page: String(page + 1) })}>
                Siguiente
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </Card>
      )}
    </>
  );
}
