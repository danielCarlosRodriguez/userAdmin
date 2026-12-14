import { useRef, useState } from "react";
import { Banknote, TriangleAlert } from "lucide-react";
import Button from "../ui/Button.jsx";
import Field, { Input, Select, Textarea } from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { cuotaDelMes } from "../../lib/cuotas.js";
import { formatMonto, formatPeriodo, hoy, parseMonto } from "../../lib/format.js";
import { esPromo, formatDuracion } from "../../lib/planes.js";
import { useApi } from "../../lib/useApi.js";

/**
 * Ventana para registrar el pago de un mes.
 * usuario: { id, nombre, apellido, planId, cuotaMensual, promos } · periodo: mes propuesto ("YYYY-MM")
 * El monto propuesto es la cuota de ese mes (con promo, si corresponde) y se actualiza al cambiar el mes.
 * Desde acá también se le puede cambiar el plan al usuario: al confirmar, primero se cambia el plan
 * (igual que al editarlo: rige desde este mes) y después se registra el pago.
 * Se monta solo cuando está abierta (key por usuario+mes), así los campos arrancan limpios.
 */
export default function RegistrarPagoModal({ usuario, periodo, onClose, onSaved }) {
  const toast = useToast();
  const planActual = usuario.planId ?? "";
  // Plan que ya quedó guardado en el usuario (por si el plan se cambió pero el pago falló y se reintenta).
  const planGuardado = useRef(planActual);
  const { data: planesData } = useApi("/plans");
  const planes = planesData?.items ?? null;
  // Se ofrecen los planes activos, más el actual si está archivado.
  const planesElegibles = planes?.filter((p) => p.activo || p.id === planActual) ?? [];

  /** Monto a proponer: la cuota de ese mes, o el precio del plan nuevo si se lo está cambiando. */
  const sugerido = (planId, mes) => {
    if (planId === planActual) return cuotaDelMes(usuario, mes);
    return planes?.find((p) => p.id === planId)?.precio ?? null;
  };

  const [values, setValues] = useState({
    planId: planActual,
    periodo,
    monto: String(cuotaDelMes(usuario, periodo) ?? ""),
    fechaPago: hoy(),
    medio: "efectivo",
    nota: "",
  });
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    const value = e.target.value;
    setValues((v) => {
      // Si cambia el mes o el plan y el monto era el propuesto (no lo tocó), se propone el nuevo.
      if ((k === "periodo" || k === "planId") && value && parseMonto(v.monto) === sugerido(v.planId, v.periodo)) {
        const nuevo = { ...v, [k]: value };
        return { ...nuevo, monto: String(sugerido(nuevo.planId, nuevo.periodo) ?? "") };
      }
      return { ...v, [k]: value };
    });
    setErrors(({ [k]: _omit, ...rest }) => rest);
    setGeneral("");
  };

  const nombre = `${usuario.nombre} ${usuario.apellido}`;
  const planNuevo = values.planId !== planActual ? planes?.find((p) => p.id === values.planId) : null;
  const siguiente = planNuevo && esPromo(planNuevo) ? planes?.find((p) => p.id === planNuevo.planSiguienteId) : null;

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    const monto = parseMonto(values.monto);
    if (!values.planId) errs.planId = "Elegí un plan";
    if (!values.periodo) errs.periodo = "Elegí el mes que paga";
    if (monto === null || monto <= 0) errs.monto = "Ingresá un monto mayor a 0";
    if (!values.fechaPago) errs.fechaPago = "Indicá la fecha de pago";
    else if (values.fechaPago > hoy()) errs.fechaPago = "No puede ser una fecha futura";
    if (Object.keys(errs).length) return setErrors(errs);

    setSaving(true);
    let planCambiado = false;
    try {
      if (values.planId !== planGuardado.current) {
        await api(`/members/${usuario.id}`, { method: "PATCH", body: { planId: values.planId } });
        planGuardado.current = values.planId;
        planCambiado = true;
      }
      await api("/payments", {
        method: "POST",
        body: { memberId: usuario.id, periodo: values.periodo, monto, fechaPago: values.fechaPago, medio: values.medio, nota: values.nota.trim() },
      });
      toast.success(
        `Pago de ${formatPeriodo(values.periodo).toLowerCase()} registrado: ${nombre}` +
          (planNuevo ? `. Ahora tiene el plan ${planNuevo.nombre}.` : ""),
      );
      onSaved?.();
      onClose();
    } catch (err) {
      if (planCambiado) onSaved?.(); // el plan sí cambió: refrescar la pantalla de atrás
      const prefijo = planGuardado.current !== planActual ? `El plan ya se cambió a ${planNuevo?.nombre ?? "el nuevo"}, pero el pago no se registró: ` : "";
      if (err.details) setErrors(err.details);
      setGeneral(err.details && !prefijo ? "" : prefijo + err.message);
    } finally {
      setSaving(false);
    }
  }

  const montoNum = parseMonto(values.monto);
  const cuota = sugerido(values.planId, values.periodo || periodo);
  const distinto = montoNum !== null && cuota !== null && montoNum !== cuota;

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title="Registrar pago"
      description={`${nombre} · cuota ${formatMonto(cuota)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-pago" icon={Banknote} loading={saving}>Confirmar pago</Button>
        </>
      }
    >
      <form id="form-pago" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan" error={errors.planId} className="sm:col-span-2">
          {(p) => (
            <Select {...p} value={values.planId} onChange={set("planId")} disabled={!planes}>
              {!planes && <option value={planActual}>Cargando planes…</option>}
              {planes && !planActual && <option value="">Elegí un plan…</option>}
              {planesElegibles.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.nombre} ({formatMonto(pl.precio)}){pl.id === planActual ? " · plan actual" : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {planNuevo && (
          <p className="flex gap-2 rounded-lg bg-warn-bg px-3 py-2.5 text-sm text-warn sm:col-span-2" role="status">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Al confirmar, {usuario.nombre} pasa al plan <strong>{planNuevo.nombre}</strong> desde este mes
              {siguiente
                ? `: ${formatMonto(planNuevo.precio)} durante ${formatDuracion(planNuevo.duracionMeses)} y después ${siguiente.nombre} (${formatMonto(siguiente.precio)})`
                : ` (${formatMonto(planNuevo.precio)} por mes)`}
              . Los pagos ya registrados no cambian.
            </span>
          </p>
        )}
        <Field label="Mes que paga" error={errors.periodo} required>
          {(p) => <Input {...p} type="month" value={values.periodo} onChange={set("periodo")} />}
        </Field>
        <Field label="Monto ($)" error={errors.monto} hint={distinto ? `Distinto a la cuota (${formatMonto(cuota)})` : undefined} required>
          {(p) => <Input {...p} inputMode="decimal" className="num" value={values.monto} onChange={set("monto")} />}
        </Field>
        <Field label="Fecha de pago" error={errors.fechaPago} required>
          {(p) => <Input {...p} type="date" max={hoy()} value={values.fechaPago} onChange={set("fechaPago")} />}
        </Field>
        <Field label="Medio de pago" error={errors.medio}>
          {(p) => (
            <Select {...p} value={values.medio} onChange={set("medio")}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="otro">Otro</option>
            </Select>
          )}
        </Field>
        <Field label="Nota" error={errors.nota} hint="Opcional" className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={2} className="min-h-16" placeholder="Ej.: pagó con recargo" value={values.nota} onChange={set("nota")} />}
        </Field>
        {general && (
          <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad sm:col-span-2">
            {general}
          </p>
        )}
      </form>
    </Modal>
  );
}
