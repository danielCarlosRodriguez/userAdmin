import { useState } from "react";
import { Save } from "lucide-react";
import Button from "../ui/Button.jsx";
import Field, { Input, Select, Textarea } from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { formatMonto, formatPeriodo, hoy, parseMonto } from "../../lib/format.js";

/**
 * Ventana para corregir un pago ya registrado: mes, monto, fecha, medio y nota.
 * pago: { id, periodo, monto, fechaPago, medio, nota, plan } · nombre: nombre y apellido del usuario.
 * El plan con que se pagó no se edita acá: si cambia el mes, la API lo recalcula.
 */
export default function EditarPagoModal({ pago, nombre, onClose, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState({
    periodo: pago.periodo,
    monto: String(pago.monto ?? ""),
    fechaPago: pago.fechaPago,
    medio: pago.medio ?? "efectivo",
    nota: pago.nota ?? "",
  });
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [k]: value }));
    setErrors(({ [k]: _omit, ...rest }) => rest);
    setGeneral("");
  };

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    const monto = parseMonto(values.monto);
    if (!values.periodo) errs.periodo = "Elegí el mes que paga";
    if (monto === null || monto <= 0) errs.monto = "Ingresá un monto mayor a 0";
    if (!values.fechaPago) errs.fechaPago = "Indicá la fecha de pago";
    else if (values.fechaPago > hoy()) errs.fechaPago = "No puede ser una fecha futura";
    if (Object.keys(errs).length) return setErrors(errs);

    setSaving(true);
    try {
      await api(`/payments?id=${encodeURIComponent(pago.id)}`, {
        method: "PATCH",
        body: { periodo: values.periodo, monto, fechaPago: values.fechaPago, medio: values.medio, nota: values.nota.trim() },
      });
      toast.success(`Pago de ${formatPeriodo(values.periodo).toLowerCase()} actualizado: ${nombre}`);
      onSaved?.();
      onClose();
    } catch (err) {
      if (err.details) setErrors(err.details);
      else setGeneral(err.message);
    } finally {
      setSaving(false);
    }
  }

  const original = Number(pago.monto);
  const montoNum = parseMonto(values.monto);
  const distinto = montoNum !== null && montoNum !== original;

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title="Editar pago"
      description={`${nombre} · ${formatPeriodo(pago.periodo)}${pago.plan?.nombre ? ` · plan ${pago.plan.nombre}` : ""}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-editar-pago" icon={Save} loading={saving}>Guardar cambios</Button>
        </>
      }
    >
      <form id="form-editar-pago" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Mes que paga" error={errors.periodo} required>
          {(p) => <Input {...p} type="month" value={values.periodo} onChange={set("periodo")} />}
        </Field>
        <Field label="Monto ($)" error={errors.monto} hint={distinto ? `Antes: ${formatMonto(original)}` : undefined} required>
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
