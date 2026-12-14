import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Check, Copy, ExternalLink, Inbox, MessageCircle, Phone, TriangleAlert, UserCheck, X } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import DataTable from "../components/ui/DataTable.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import Field, { Input, Select } from "../components/ui/Field.jsx";
import Modal from "../components/ui/Modal.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import PlanChip from "../components/planes/PlanChip.jsx";
import { api } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { formatDocumento, formatFechaHora, formatMonto, hoy } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";

const TABS = [
  { id: "pendiente", label: "Pendientes" },
  { id: "aprobada", label: "Aprobadas" },
  { id: "descartada", label: "Descartadas" },
];

/** Link de WhatsApp a partir de un teléfono uruguayo ("099 123 456" → 59899123456). */
function whatsapp(tel) {
  let d = tel.replace(/\D/g, "");
  if (d.startsWith("0")) d = `598${d.slice(1)}`;
  else if (d.length === 8 && d.startsWith("9")) d = `598${d}`;
  return `https://wa.me/${d}`;
}

// Enlaces externos (WhatsApp, llamar) con el aspecto de un botón secundario chico.
const enlaceBoton = "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-semibold transition-colors hover:bg-hover";

function columnas(estado, { onAprobar, onDescartar }) {
  const cols = [
    {
      key: "persona",
      header: "Persona",
      mobile: "title",
      render: (s) => (
        <div className="min-w-0">
          <div className="font-semibold">
            {s.nombre} {s.apellido}
          </div>
          {s.yaExiste && (
            <div className="mt-0.5 flex items-center gap-1 text-xs font-medium text-warn">
              <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              Ya existe un usuario con este documento
            </div>
          )}
          {s.comentario && (
            <div className="mt-0.5 max-w-xs truncate text-xs text-muted" title={s.comentario}>
              “{s.comentario}”
            </div>
          )}
        </div>
      ),
    },
    { key: "documento", header: "Documento", mobile: "subtitle", className: "num whitespace-nowrap", render: (s) => formatDocumento(s.documento) },
    {
      key: "telefono",
      header: "Teléfono",
      mobile: "meta",
      className: "num whitespace-nowrap",
      render: (s) => s.telefono || "—",
    },
    { key: "email", header: "Email", mobile: "meta", className: "max-w-56 truncate", render: (s) => s.email || "—" },
    {
      key: "plan",
      header: "Plan elegido",
      mobile: "aside",
      render: (s) => (s.plan ? <PlanChip plan={s.plan} plain /> : <span className="text-muted">Ya no existe</span>),
    },
    {
      key: "fecha",
      header: "Recibida",
      mobile: "meta",
      className: "num whitespace-nowrap text-muted",
      render: (s) => formatFechaHora(s.createdAt),
    },
  ];

  if (estado !== "pendiente") {
    cols.push({
      key: "resuelta",
      header: estado === "aprobada" ? "Aprobada" : "Descartada",
      mobile: "meta",
      render: (s) => (
        <div className="text-sm">
          <div className="whitespace-nowrap">{s.resueltaPor?.nombre ?? "—"}</div>
          {s.resueltaAt && <div className="num whitespace-nowrap text-xs text-muted">{formatFechaHora(s.resueltaAt)}</div>}
        </div>
      ),
    });
  }

  cols.push({
    key: "acciones",
    header: <span className="sr-only">Acciones</span>,
    mobile: "action",
    align: "right",
    render: (s) => (
      <div className="flex flex-wrap justify-end gap-2">
        {s.telefono && (
          <>
            <a
              href={whatsapp(s.telefono)}
              target="_blank"
              rel="noopener noreferrer"
              className={enlaceBoton}
              title="Escribir por WhatsApp"
            >
              <MessageCircle className="size-4" aria-hidden="true" /> <span className="md:sr-only">WhatsApp</span>
            </a>
            <a href={`tel:${s.telefono.replace(/[^\d+]/g, "")}`} className={enlaceBoton} title="Llamar">
              <Phone className="size-4" aria-hidden="true" /> <span className="md:sr-only">Llamar</span>
            </a>
          </>
        )}
        {s.estado === "pendiente" && (
          <>
            <Button size="sm" icon={UserCheck} onClick={() => onAprobar(s)}>
              Aprobar
            </Button>
            <Button variant="ghost" size="sm" icon={X} onClick={() => onDescartar(s)} className="text-bad hover:bg-bad-bg">
              Descartar
            </Button>
          </>
        )}
        {s.memberId && (
          <Link to={`/usuarios/${s.memberId}`} className={enlaceBoton}>
            Ver usuario
          </Link>
        )}
      </div>
    ),
  });

  return cols;
}

/** Aprobar: crea el usuario con el plan elegido (o el que decida el equipo) y la fecha de alta. */
function AprobarModal({ solicitud, onClose, onSaved }) {
  const toast = useToast();
  const { data } = useApi("/plans");
  const planes = data?.items?.filter((p) => p.activo || p.id === solicitud.planId) ?? null;
  const [planId, setPlanId] = useState(solicitud.plan?.activo === false ? "" : (solicitud.planId ?? ""));
  const [fechaAlta, setFechaAlta] = useState(hoy());
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);

  async function aprobar(e) {
    e.preventDefault();
    const errs = {};
    if (!planId) errs.planId = "Elegí un plan";
    if (!fechaAlta) errs.fechaAlta = "Indicá la fecha de alta";
    if (Object.keys(errs).length) return setErrors(errs);
    setSaving(true);
    try {
      await api(`/solicitudes/${solicitud.id}`, { method: "PATCH", body: { accion: "aprobar", planId, fechaAlta } });
      toast.success(`${solicitud.nombre} ${solicitud.apellido} ya es usuario`);
      onSaved();
      onClose();
    } catch (err) {
      if (err.details) setErrors(err.details);
      else setGeneral(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title={`Aprobar a ${solicitud.nombre} ${solicitud.apellido}`}
      description="Se crea el usuario con estos datos. Desde la fecha de alta se le cobra la cuota."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-aprobar" icon={Check} loading={saving}>Aprobar e inscribir</Button>
        </>
      }
    >
      <form id="form-aprobar" onSubmit={aprobar} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan" required error={errors.planId} hint={solicitud.plan ? `Eligió: ${solicitud.plan.nombre}` : undefined}>
          {(p) => (
            <Select {...p} value={planId} onChange={(e) => setPlanId(e.target.value)} disabled={!planes}>
              <option value="">{planes ? "Elegí un plan…" : "Cargando planes…"}</option>
              {planes?.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.nombre} · {formatMonto(pl.precio)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Fecha de alta" required error={errors.fechaAlta}>
          {(p) => <Input {...p} type="date" value={fechaAlta} onChange={(e) => setFechaAlta(e.target.value)} />}
        </Field>
        {(general || errors.documento) && (
          <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad sm:col-span-2">
            {general || errors.documento}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Inscripciones que llegan desde el formulario público (/inscripcion). */
export default function Solicitudes() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const estado = TABS.some((t) => t.id === params.get("ver")) ? params.get("ver") : "pendiente";
  const { data, error, loading, reload } = useApi(`/solicitudes?estado=${estado}`);
  const [aprobar, setAprobar] = useState(null);
  const [descartar, setDescartar] = useState(null);
  const [descartando, setDescartando] = useState(false);
  const enlace = `${window.location.origin}/inscripcion`;

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace copiado: compartilo por WhatsApp o redes");
    } catch {
      toast.error(`No se pudo copiar. El enlace es ${enlace}`);
    }
  }

  async function confirmarDescartar() {
    setDescartando(true);
    try {
      await api(`/solicitudes/${descartar.id}`, { method: "PATCH", body: { accion: "descartar" } });
      toast.success("Solicitud descartada");
      setDescartar(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDescartando(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Solicitudes"
        description="Inscripciones que llegan desde el formulario web. Al aprobarlas se crea el usuario."
        actions={
          <>
            <Button variant="secondary" icon={Copy} onClick={copiarEnlace}>Copiar enlace</Button>
            <Button variant="secondary" icon={ExternalLink} onClick={() => window.open("/inscripcion", "_blank", "noopener")}>
              Ver formulario
            </Button>
          </>
        }
      />

      <div role="tablist" aria-label="Estado" className="inline-flex self-start rounded-xl border border-line bg-surface p-1">
        {TABS.map((t) => {
          const activo = estado === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activo}
              onClick={() => setParams(t.id === "pendiente" ? {} : { ver: t.id }, { replace: true })}
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:px-4",
                activo ? "bg-accent-soft text-accent-strong" : "text-muted hover:text-ink",
              )}
            >
              {t.label}
              {t.id === "pendiente" && data?.pendientes > 0 && <span className="num text-xs">{data.pendientes}</span>}
            </button>
          );
        })}
      </div>

      {error ? (
        <ErrorBlock error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock />
      ) : data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title={estado === "pendiente" ? "No hay solicitudes pendientes" : estado === "aprobada" ? "Todavía no se aprobó ninguna" : "No hay solicitudes descartadas"}
            description={estado === "pendiente" ? "Compartí el enlace del formulario para que la gente se inscriba desde el celular." : undefined}
            action={estado === "pendiente" && <Button icon={Copy} onClick={copiarEnlace}>Copiar enlace</Button>}
          />
        </Card>
      ) : (
        <Card className={cn("overflow-hidden", loading && "opacity-60 transition-opacity")}>
          <DataTable
            columns={columnas(estado, { onAprobar: setAprobar, onDescartar: setDescartar })}
            rows={data.items}
            caption="Solicitudes de inscripción"
          />
        </Card>
      )}

      {aprobar && <AprobarModal key={aprobar.id} solicitud={aprobar} onClose={() => setAprobar(null)} onSaved={reload} />}

      {descartar && (
        <Modal
          open
          onClose={() => !descartando && setDescartar(null)}
          title={`¿Descartar la solicitud de ${descartar.nombre} ${descartar.apellido}?`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDescartar(null)} disabled={descartando}>Cancelar</Button>
              <Button variant="danger" icon={X} loading={descartando} onClick={confirmarDescartar}>Descartar</Button>
            </>
          }
        >
          <p>No se crea ningún usuario. La solicitud queda en "Descartadas" por si hace falta consultarla.</p>
        </Modal>
      )}
    </>
  );
}
