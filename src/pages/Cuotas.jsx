import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Banknote, CircleCheck, Pencil, Search, Undo2, Users } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import DataTable from "../components/ui/DataTable.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import EstadoBadge from "../components/ui/EstadoBadge.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import MesSelector from "../components/cuotas/MesSelector.jsx";
import RegistrarPagoModal from "../components/cuotas/RegistrarPagoModal.jsx";
import AnularPagoModal from "../components/cuotas/AnularPagoModal.jsx";
import EditarPagoModal from "../components/cuotas/EditarPagoModal.jsx";
import { cn } from "../lib/cn.js";
import { formatDocumento, formatFecha, formatMonto, periodoActual } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";

const TABS = [
  { id: "todos", label: "Todos" },
  { id: "sin_pagar", label: "Sin pagar" },
  { id: "pagados", label: "Pagados" },
];

const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Cuotas de un mes: quién pagó, quién no, y registrar/anular pagos. */
export default function Cuotas() {
  const [params, setParams] = useSearchParams();
  const periodo = /^\d{4}-\d{2}$/.test(params.get("periodo") ?? "") ? params.get("periodo") : periodoActual();
  const tab = TABS.some((t) => t.id === params.get("ver")) ? params.get("ver") : "todos";
  const [buscar, setBuscar] = useState("");
  const [registrar, setRegistrar] = useState(null); // usuario a cobrar
  const [anular, setAnular] = useState(null); // { pago, nombre }
  const [editar, setEditar] = useState(null); // { pago, nombre }

  const { data, error, loading, reload } = useApi(`/summary?periodo=${periodo}`);

  const setParam = (k, v) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(k, v);
      return next;
    }, { replace: true });

  if (error) return <ErrorBlock error={error} onRetry={reload} />;

  const items = data?.periodo === periodo ? data.items : null;
  const pagados = items?.filter((i) => i.pagoDelMes) ?? [];
  const sinPagar = items?.filter((i) => !i.pagoDelMes) ?? [];
  const recaudado = data?.periodo === periodo ? data.kpis.recaudado : 0;
  const porTab = { todos: items ?? [], pagados, sin_pagar: sinPagar }[tab];
  const q = sinTildes(buscar.trim());
  const filas = q
    ? porTab.filter((i) => sinTildes(`${i.nombre} ${i.apellido} ${i.apellido} ${i.nombre}`).includes(q) || i.documento.includes(q.replace(/[.\-\s]/g, "")))
    : porTab;
  // Los que más deben, primero
  const ordenadas = tab === "pagados" ? filas : [...filas].sort((a, b) => b.mesesAdeudados - a.mesesAdeudados);
  const pct = items?.length ? Math.round((pagados.length / items.length) * 100) : 0;

  const columns = [
    {
      key: "nombre",
      header: "Nombre",
      mobile: "title",
      render: (u) => (
        <Link to={`/usuarios/${u.id}`} className="font-medium hover:text-accent-text">
          {u.nombre} {u.apellido}
        </Link>
      ),
    },
    { key: "documento", header: "Documento", mobile: "subtitle", render: (u) => <span className="num">{formatDocumento(u.documento)}</span> },
    { key: "cuota", header: "Cuota", mobile: "meta", align: "right", render: (u) => <span className="num">{formatMonto(u.cuotaDelMes ?? u.cuotaMensual)}</span> },
    {
      key: "pago",
      header: "Pago del mes",
      mobile: "meta",
      render: (u) =>
        u.pagoDelMes ? (
          <span className="num inline-flex items-center gap-1.5 text-ok">
            <CircleCheck className="size-4" aria-hidden="true" />
            {formatFecha(u.pagoDelMes.fechaPago).slice(0, 5)} · {formatMonto(u.pagoDelMes.monto)}
          </span>
        ) : (
          <span className="text-muted">Sin pagar</span>
        ),
    },
    { key: "estado", header: "Estado", mobile: "aside", render: (u) => <EstadoBadge estado={u.estado} meses={u.mesesAdeudados} /> },
    {
      key: "accion",
      header: <span className="sr-only">Acciones</span>,
      mobile: "action",
      align: "right",
      render: (u) =>
        u.pagoDelMes ? (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditar({ pago: u.pagoDelMes, nombre: `${u.nombre} ${u.apellido}` })}>
              Editar
            </Button>
            <Button variant="ghost" size="sm" icon={Undo2} onClick={() => setAnular({ pago: u.pagoDelMes, nombre: `${u.nombre} ${u.apellido}` })}>
              Anular
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" icon={Banknote} onClick={() => setRegistrar(u)}>
            Registrar pago
          </Button>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Cuotas" description="Registrá los pagos del mes y mirá quién falta." actions={<MesSelector value={periodo} onChange={(p) => setParam("periodo", p)} />} />

      {/* Resumen del mes */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">Pagaron</span>
            <span className="num font-semibold">
              {pagados.length} de {items?.length ?? "—"} <span className="font-normal text-muted">({pct} %)</span>
            </span>
          </div>
          <span className="h-2 overflow-hidden rounded-full bg-hover" aria-hidden="true">
            <span className="block h-full rounded-full bg-ok transition-[width]" style={{ width: `${pct}%` }} />
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3 sm:block sm:border-0 sm:border-l sm:pl-6 sm:pt-0 sm:text-right">
          <span className="text-sm text-muted sm:block">Recaudado</span>
          <span className="num text-xl font-semibold">{formatMonto(recaudado)}</span>
        </div>
      </Card>

      {/* Pestañas + búsqueda */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Filtrar por pago" className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface p-1 sm:inline-grid">
          {TABS.map((t) => {
            const n = { todos: items?.length, pagados: pagados.length, sin_pagar: sinPagar.length }[t.id];
            const activo = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setParam("ver", t.id)}
                className={cn(
                  "flex min-h-10 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors sm:min-h-9",
                  activo ? "bg-accent-soft text-accent-strong" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
                {items && <span className="num text-xs opacity-80">{n}</span>}
              </button>
            );
          })}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar en este mes"
            aria-label="Buscar en este mes"
            className="min-h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 sm:min-h-10"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        {!items ? (
          <LoadingBlock />
        ) : items.length === 0 ? (
          <EmptyState icon={Users} title="No había usuarios activos en este mes" description="Solo aparecen quienes ya estaban inscritos y siguen activos." />
        ) : ordenadas.length === 0 ? (
          q ? (
            <EmptyState icon={Search} title="Nadie coincide con la búsqueda" />
          ) : tab === "sin_pagar" ? (
            <EmptyState icon={CircleCheck} title="¡Todos pagaron este mes!" description="No queda nadie con la cuota pendiente." />
          ) : (
            <EmptyState icon={Banknote} title="Todavía no hay pagos este mes" />
          )
        ) : (
          <div className={loading ? "opacity-60 transition-opacity" : undefined} aria-busy={loading}>
            <DataTable caption="Cuotas del mes" columns={columns} rows={ordenadas} rowClassName={(u) => u.estado === "moroso" && "bg-bad-row"} />
          </div>
        )}
      </Card>

      {registrar && (
        <RegistrarPagoModal key={`${registrar.id}-${periodo}`} usuario={registrar} periodo={periodo} onClose={() => setRegistrar(null)} onSaved={reload} />
      )}
      {anular && <AnularPagoModal pago={anular.pago} nombre={anular.nombre} onClose={() => setAnular(null)} onSaved={reload} />}
      {editar && <EditarPagoModal key={editar.pago.id} pago={editar.pago} nombre={editar.nombre} onClose={() => setEditar(null)} onSaved={reload} />}
    </>
  );
}
