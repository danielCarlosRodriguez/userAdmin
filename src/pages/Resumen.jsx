import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, Banknote, CircleCheck, UserPlus } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card, { StatCard } from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import EstadoBadge from "../components/ui/EstadoBadge.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import MesSelector from "../components/cuotas/MesSelector.jsx";
import RegistrarPagoModal from "../components/cuotas/RegistrarPagoModal.jsx";
import { formatFecha, formatMonto, formatPeriodo, periodoActual } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";

const MEDIOS = { efectivo: "Efectivo", transferencia: "Transferencia", otro: "Otro" };
const LIMITE_LISTA = 6;

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/** Panel del mes: cómo viene la cobranza, a quién hay que cobrarle y los últimos pagos. */
export default function Resumen() {
  const [params, setParams] = useSearchParams();
  const periodo = /^\d{4}-\d{2}$/.test(params.get("periodo") ?? "") ? params.get("periodo") : periodoActual();
  const [registrar, setRegistrar] = useState(null);

  const resumen = useApi(`/summary?periodo=${periodo}`);
  const pagosMes = useApi(`/payments?periodo=${periodo}`);
  const reload = () => {
    resumen.reload();
    pagosMes.reload();
  };

  const cambiarMes = (p) => setParams(p === periodoActual() ? {} : { periodo: p }, { replace: true });
  const header = <PageHeader title="Resumen" description="Cómo viene la cobranza del mes." actions={<MesSelector value={periodo} onChange={cambiarMes} />} />;

  if (resumen.error) return <>{header}<ErrorBlock error={resumen.error} onRetry={reload} /></>;
  if (!resumen.data || resumen.data.periodo !== periodo) return <>{header}<LoadingBlock /></>;

  const { kpis, items } = resumen.data;
  if (items.length === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={UserPlus}
            title={`No había usuarios activos en ${formatPeriodo(periodo).toLowerCase()}`}
            description="Cuando inscribas usuarios, acá vas a ver cómo viene la cobranza."
            action={<Button to="/usuarios/nuevo" icon={UserPlus}>Inscribir usuario</Button>}
          />
        </Card>
      </>
    );
  }

  const esperado = items.reduce((s, i) => s + (i.cuotaDelMes ?? i.cuotaMensual), 0);
  const deudaMorosos = items.filter((i) => i.estado === "moroso").reduce((s, i) => s + (i.deudaEstimada || 0), 0);
  const paraCobrar = items
    .filter((i) => i.estado === "moroso" || i.estado === "pendiente")
    .sort((a, b) => b.mesesAdeudados - a.mesesAdeudados || `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, "es"));

  // Pagos del mes con el nombre de cada usuario y desglose por medio (para cuadrar la caja).
  const nombres = new Map(items.map((i) => [i.id, `${i.nombre} ${i.apellido}`]));
  const pagos = (pagosMes.data?.items ?? []).slice().sort((a, b) => (b.fechaPago + b.createdAt).localeCompare(a.fechaPago + a.createdAt));
  const porMedio = pagos.reduce((acc, p) => ({ ...acc, [p.medio]: (acc[p.medio] || 0) + p.monto }), {});

  return (
    <>
      {header}

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Usuarios activos" value={kpis.activos} hint={`${kpis.pagaronEsteMes} ya pagaron este mes`} progress={pct(kpis.pagaronEsteMes, kpis.activos)} />
        <StatCard label="Al día" value={kpis.alDia} tone="ok" progress={pct(kpis.alDia, kpis.activos)} hint={`${pct(kpis.alDia, kpis.activos)} % de los activos`} />
        <StatCard label="Pendientes" value={kpis.pendientes} tone="warn" progress={pct(kpis.pendientes, kpis.activos)} hint="Todavía en plazo" />
        <StatCard label="Morosos" value={kpis.morosos} tone="bad" progress={pct(kpis.morosos, kpis.activos)} hint={deudaMorosos ? `Deben ${formatMonto(deudaMorosos)} en total` : "Nadie debe meses vencidos"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        {/* Para cobrar */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <h2 className="font-semibold">
              Para cobrar <span className="num font-normal text-muted">({paraCobrar.length})</span>
            </h2>
            {paraCobrar.length > 0 && (
              <Link to={`/cuotas?ver=sin_pagar${periodo !== periodoActual() ? `&periodo=${periodo}` : ""}`} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent-text hover:underline">
                Ver todos <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </div>
          {paraCobrar.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Nadie tiene cuotas pendientes" description="Todos los usuarios activos están al día." />
          ) : (
            <ul className="divide-y divide-line">
              {paraCobrar.slice(0, LIMITE_LISTA).map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5">
                  <div className="min-w-0 flex-1">
                    <Link to={`/usuarios/${u.id}`} className="block truncate font-medium hover:text-accent-text">
                      {u.nombre} {u.apellido}
                    </Link>
                    <span className="num text-sm text-muted">
                      {u.mesesAdeudados > 0 ? `Debe ${formatMonto(u.deudaEstimada)}` : formatMonto(u.cuotaDelMes ?? u.cuotaMensual)}
                      {u.telefono && ` · ${u.telefono}`}
                    </span>
                  </div>
                  <EstadoBadge estado={u.estado} meses={u.mesesAdeudados} />
                  <Button variant="secondary" size="sm" icon={Banknote} onClick={() => setRegistrar(u)} className="w-full sm:w-auto" aria-label={`Registrar pago de ${u.nombre} ${u.apellido}`}>
                    Registrar pago
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {paraCobrar.length > LIMITE_LISTA && (
            <p className="border-t border-line px-4 py-3 text-sm text-muted sm:px-5">
              Y {paraCobrar.length - LIMITE_LISTA} más en <Link to="/cuotas" className="font-semibold text-accent-text hover:underline">Cuotas</Link>.
            </p>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          {/* Recaudación */}
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">Recaudado</h2>
                <p className="text-sm text-muted">{formatPeriodo(periodo)}</p>
              </div>
              <span className="num text-2xl font-semibold">{formatMonto(kpis.recaudado)}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="h-2 overflow-hidden rounded-full bg-hover" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, pct(kpis.recaudado, esperado))}%` }} />
              </span>
              <span className="num text-sm text-muted">
                {pct(kpis.recaudado, esperado)} % de lo esperado ({formatMonto(esperado)})
              </span>
            </div>
            {pagos.length > 0 && (
              <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
                {Object.entries(MEDIOS).filter(([k]) => porMedio[k]).map(([k, label]) => (
                  <div key={k}>
                    <dt className="text-muted">{label}</dt>
                    <dd className="num font-semibold">{formatMonto(porMedio[k])}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>

          {/* Últimos pagos */}
          <Card className="overflow-hidden">
            <h2 className="border-b border-line px-4 py-3 font-semibold sm:px-5">Últimos pagos</h2>
            {pagosMes.error ? (
              <p className="px-4 py-4 text-sm text-bad sm:px-5">{pagosMes.error.message}</p>
            ) : !pagosMes.data ? (
              <LoadingBlock />
            ) : pagos.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted sm:px-5">Todavía no hay pagos en {formatPeriodo(periodo).toLowerCase()}.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pagos.slice(0, LIMITE_LISTA).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <div className="min-w-0">
                      <Link to={`/usuarios/${p.memberId}`} className="block truncate text-sm font-medium hover:text-accent-text">
                        {nombres.get(p.memberId) ?? "Usuario dado de baja"}
                      </Link>
                      <span className="num text-xs text-muted">
                        {formatFecha(p.fechaPago)} · {MEDIOS[p.medio] ?? p.medio}
                      </span>
                    </div>
                    <span className="num shrink-0 text-sm font-semibold">{formatMonto(p.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {registrar && (
        <RegistrarPagoModal key={`${registrar.id}-${periodo}`} usuario={registrar} periodo={periodo} onClose={() => setRegistrar(null)} onSaved={reload} />
      )}
    </>
  );
}
