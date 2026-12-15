import { useState } from "react";
import { useParams } from "react-router";
import { Banknote, ChevronLeft, ChevronRight, Pencil, RotateCcw, Undo2, UserX } from "lucide-react";
import RegistrarPagoModal from "../../components/cuotas/RegistrarPagoModal.jsx";
import AnularPagoModal from "../../components/cuotas/AnularPagoModal.jsx";
import EditarPagoModal from "../../components/cuotas/EditarPagoModal.jsx";
import PlanChip from "../../components/planes/PlanChip.jsx";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import DataTable from "../../components/ui/DataTable.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorBlock from "../../components/ui/ErrorBlock.jsx";
import EstadoBadge from "../../components/ui/EstadoBadge.jsx";
import Modal from "../../components/ui/Modal.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../../components/ui/Spinner.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import VolverA from "../../components/ui/VolverA.jsx";
import { api } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { formatDocumento, formatFecha, formatMonto, formatPeriodo, periodoActual } from "../../lib/format.js";
import { promoEnCurso } from "../../lib/cuotas.js";
import { useApi } from "../../lib/useApi.js";

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MEDIOS = { efectivo: "Efectivo", transferencia: "Transferencia", otro: "Otro" };
const sumarMes = (p, n) => {
  const [y, m] = p.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

function Dato({ label, children, className }) {
  return (
    <div className={cn("flex flex-col gap-0.5 min-w-0", className)}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="wrap-break-word">{children || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

/** Grilla de 12 meses: pagado / sin pagar / antes del alta / futuro. */
function HistorialAnual({ usuario, pagos }) {
  const actual = periodoActual();
  const anioAlta = Number(usuario.fechaAlta.slice(0, 4));
  const anioActual = Number(actual.slice(0, 4));
  const [anio, setAnio] = useState(anioActual);
  const porPeriodo = new Map(pagos.map((p) => [p.periodo, p]));
  const alta = usuario.fechaAlta.slice(0, 7);
  const ultimoAnio = Math.max(anioActual, ...pagos.map((p) => Number(p.periodo.slice(0, 4))));

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Cuotas por mes</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAnio((a) => a - 1)}
            disabled={anio <= anioAlta}
            className="grid size-10 place-items-center rounded-lg text-muted hover:bg-hover disabled:opacity-40"
            aria-label="Año anterior"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <span className="num w-12 text-center font-semibold" aria-live="polite">{anio}</span>
          <button
            type="button"
            onClick={() => setAnio((a) => a + 1)}
            disabled={anio >= ultimoAnio}
            className="grid size-10 place-items-center rounded-lg text-muted hover:bg-hover disabled:opacity-40"
            aria-label="Año siguiente"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {MESES_CORTOS.map((mes, i) => {
          const periodo = `${anio}-${String(i + 1).padStart(2, "0")}`;
          const pago = porPeriodo.get(periodo);
          let tipo = "futuro";
          if (pago) tipo = "pagado";
          else if (periodo < alta) tipo = "antes";
          else if (periodo < actual) tipo = "impago";
          else if (periodo === actual) tipo = usuario.estado === "activo" ? "pendiente" : "antes";
          if (usuario.estado !== "activo" && !pago && tipo !== "antes") tipo = "baja";

          const estilos = {
            pagado: "border-ok/25 bg-ok-bg text-ok",
            impago: "border-bad/25 bg-bad-bg text-bad",
            pendiente: "border-warn/25 bg-warn-bg text-warn",
            antes: "border-line bg-hover/60 text-muted",
            baja: "border-line bg-hover/60 text-muted",
            futuro: "border-dashed border-line text-muted",
          }[tipo];
          const texto = {
            pagado: `Pagó ${formatFecha(pago?.fechaPago).slice(0, 5)}`,
            impago: "Impaga",
            pendiente: "Sin pagar",
            antes: "—",
            baja: "—",
            futuro: " ", // espacio para mantener la altura de la tarjeta
          }[tipo];

          return (
            <li key={periodo} className={cn("flex flex-col gap-0.5 rounded-lg border px-3 py-2", estilos)}>
              <span className="text-xs font-semibold">{mes}</span>
              <span className="num text-xs">{texto}</span>
              <span className="sr-only">{formatPeriodo(periodo)}: {{ pagado: "pagada", impago: "impaga", pendiente: "sin pagar", antes: "antes del alta", baja: "dado de baja", futuro: "mes futuro" }[tipo]}</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export default function UsuarioDetalle() {
  const { id } = useParams();
  const toast = useToast();
  const { data: u, error, loading, reload } = useApi(`/members/${id}`);
  const [confirmarBaja, setConfirmarBaja] = useState(false);
  const [registrar, setRegistrar] = useState(false);
  const [anular, setAnular] = useState(null);
  const [editar, setEditar] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function cambiarEstado(estado) {
    setGuardando(true);
    try {
      await api(`/members/${id}`, { method: "PATCH", body: { estado } });
      toast.success(estado === "inactivo" ? "Usuario dado de baja" : "Usuario reactivado");
      setConfirmarBaja(false);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  }

  if (loading && u?.id !== id) return <LoadingBlock />; // no mostrar al usuario anterior mientras carga otro
  if (error) return <ErrorBlock error={error} onRetry={reload} />;

  const activo = u.estado === "activo";
  const { cuota } = u;

  const columnasPagos = [
    { key: "periodo", header: "Mes", mobile: "title", render: (p) => formatPeriodo(p.periodo) },
    { key: "monto", header: "Monto", mobile: "aside", align: "right", render: (p) => <span className="num font-semibold">{formatMonto(p.monto)}</span> },
    { key: "plan", header: "Plan", mobile: "meta", render: (p) => <PlanChip plan={p.plan} plain /> },
    { key: "fechaPago", header: "Fecha de pago", mobile: "meta", render: (p) => <span className="num">{formatFecha(p.fechaPago)}</span> },
    { key: "medio", header: "Medio", mobile: "meta", render: (p) => MEDIOS[p.medio] ?? p.medio },
    { key: "nota", header: "Nota", mobile: "subtitle", className: "text-muted", render: (p) => p.nota || "" },
    {
      key: "anular",
      header: <span className="sr-only">Acciones</span>,
      mobile: "action",
      align: "right",
      render: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditar(p)} aria-label={`Editar pago de ${formatPeriodo(p.periodo)}`}>
            Editar
          </Button>
          <Button variant="ghost" size="sm" icon={Undo2} onClick={() => setAnular(p)} aria-label={`Anular pago de ${formatPeriodo(p.periodo)}`}>
            Anular
          </Button>
        </div>
      ),
    },
  ];

  // Mes que se propone cobrar: el impago más viejo; si está todo pago, el mes siguiente al último pagado.
  const pagados = new Set(u.pagos.map((p) => p.periodo));
  const deAltaAHoy = [];
  for (let p = u.fechaAlta.slice(0, 7); p <= periodoActual(); p = sumarMes(p, 1)) deAltaAHoy.push(p);
  const mesPropuesto = deAltaAHoy.find((p) => !pagados.has(p)) ?? sumarMes([...pagados].sort().at(-1) ?? periodoActual(), 1);

  return (
    <>
      <VolverA to="/usuarios">Usuarios</VolverA>
      <PageHeader
        title={`${u.nombre} ${u.apellido}`}
        description={<span className="num">Documento {formatDocumento(u.documento)}</span>}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} to={`/usuarios/${id}/editar`}>Editar</Button>
            {activo ? (
              <Button variant="secondary" icon={UserX} onClick={() => setConfirmarBaja(true)}>Dar de baja</Button>
            ) : (
              <Button icon={RotateCcw} loading={guardando} onClick={() => cambiarEstado("activo")}>Reactivar</Button>
            )}
          </>
        }
      />

      {!activo && (
        <p className="rounded-lg border border-line bg-hover px-4 py-3 text-sm">
          <strong>Dado de baja.</strong> No aparece en las cuotas del mes y no acumula deuda. Su historial se conserva.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* Resumen de la cuota: en celular va primero, es lo que más se consulta */}
        <Card className="flex flex-col gap-4 p-4 sm:p-5 lg:order-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Cuota de {formatPeriodo(cuota.periodo).toLowerCase()}</h2>
            <EstadoBadge estado={cuota.estado} meses={cuota.mesesAdeudados} />
          </div>
          <dl className="grid grid-cols-2 gap-4">
            <Dato label="Plan" className="col-span-2">
              <span className="flex flex-wrap items-center gap-2">
                <PlanChip plan={u.plan} />
                <span className="num text-lg font-semibold">{formatMonto(u.cuotaMensual)}</span>
                <span className="text-sm text-muted">/ mes</span>
              </span>
              {promoEnCurso(u) && (
                <p className="mt-1.5 text-sm text-accent-text">
                  Promo hasta {formatPeriodo(promoEnCurso(u).hasta).toLowerCase()}. Después pasa a{" "}
                  <strong>{promoEnCurso(u).planSiguiente.nombre ?? "otro plan"}</strong>
                  {promoEnCurso(u).planSiguiente.precio != null && <> (<span className="num">{formatMonto(promoEnCurso(u).planSiguiente.precio)}</span>)</>}.
                </p>
              )}
            </Dato>
            <Dato label="Pago del mes">
              {cuota.pagoDelMes ? <span className="num">{formatFecha(cuota.pagoDelMes.fechaPago)}</span> : activo ? "Sin pagar" : null}
            </Dato>
            {cuota.mesesAdeudados > 0 && (
              <>
                <Dato label="Meses adeudados"><span className="num font-semibold text-bad">{cuota.mesesAdeudados}</span></Dato>
                <Dato label="Deuda estimada"><span className="num font-semibold text-bad">{formatMonto(cuota.deudaEstimada)}</span></Dato>
              </>
            )}
          </dl>
          {activo && (
            <Button icon={Banknote} onClick={() => setRegistrar(true)} className="w-full">
              Registrar pago de {formatPeriodo(mesPropuesto).toLowerCase()}
            </Button>
          )}
        </Card>

        <Card className="p-4 sm:p-5 lg:order-1">
          <h2 className="mb-4 font-semibold">Datos</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato label="Teléfono">{u.telefono && <span className="num">{u.telefono}</span>}</Dato>
            <Dato label="Email">{u.email}</Dato>
            <Dato label="Fecha de nacimiento">{u.fechaNacimiento && <span className="num">{formatFecha(u.fechaNacimiento)}</span>}</Dato>
            <Dato label="Fecha de alta"><span className="num">{formatFecha(u.fechaAlta)}</span></Dato>
            <Dato label="Notas" className="sm:col-span-2">{u.notas && <span className="whitespace-pre-line">{u.notas}</span>}</Dato>
          </dl>
        </Card>
      </div>

      <HistorialAnual usuario={u} pagos={u.pagos} />

      <Card className="overflow-hidden">
        <h2 className="border-b border-line px-4 py-3 font-semibold sm:px-5">Pagos registrados</h2>
        {u.pagos.length ? (
          <DataTable caption="Pagos registrados" columns={columnasPagos} rows={u.pagos} />
        ) : (
          <EmptyState title="Todavía no tiene pagos registrados" description={activo ? "Usá «Registrar pago» cuando pague su primera cuota." : undefined} />
        )}
      </Card>

      {registrar && (
        <RegistrarPagoModal usuario={u} periodo={mesPropuesto} onClose={() => setRegistrar(false)} onSaved={reload} />
      )}
      {anular && <AnularPagoModal pago={anular} nombre={`${u.nombre} ${u.apellido}`} onClose={() => setAnular(null)} onSaved={reload} />}
      {editar && <EditarPagoModal key={editar.id} pago={editar} nombre={`${u.nombre} ${u.apellido}`} onClose={() => setEditar(null)} onSaved={reload} />}

      <Modal
        open={confirmarBaja}
        onClose={() => !guardando && setConfirmarBaja(false)}
        title={`¿Dar de baja a ${u.nombre} ${u.apellido}?`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmarBaja(false)} disabled={guardando}>Cancelar</Button>
            <Button variant="danger" icon={UserX} loading={guardando} onClick={() => cambiarEstado("inactivo")}>Dar de baja</Button>
          </>
        }
      >
        <p>Deja de aparecer en las cuotas del mes y no acumula deuda. Su historial de pagos se conserva y podés reactivarlo cuando quieras.</p>
      </Modal>
    </>
  );
}
