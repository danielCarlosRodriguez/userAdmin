import { useState } from "react";
import { Banknote } from "lucide-react";
import Button from "../ui/Button.jsx";
import Field, { Input, Select, Textarea } from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { cuotaDelMes } from "../../lib/cuotas.js";
import { formatMonto, formatPeriodo, hoy, parseMonto } from "../../lib/format.js";

/**
 * Ventana para registrar el pago de un mes.
 * usuario: { id, nombre, apellido, cuotaMensual, promos } · periodo: mes propuesto ("YYYY-MM")
 * El monto propuesto es la cuota de ese mes (con promo, si corresponde) y se actualiza al cambiar el mes.
 * Se monta solo cuando está abierta (key por usuario+mes), así los campos arrancan limpios.
 */
export default function RegistrarPagoModal({ usuario, periodo, onClose, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState({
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
      // Si cambia el mes y el monto era la cuota del mes anterior (no lo tocó), se propone la del mes nuevo.
      if (k === "periodo" && value && parseMonto(v.monto) === cuotaDelMes(usuario, v.periodo)) {
        return { ...v, periodo: value, monto: String(cuotaDelMes(usuario, value) ?? "") };
      }
      return { ...v, [k]: value };
    });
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
      await api("/payments", {
        method: "POST",
        body: { memberId: usuario.id, periodo: values.periodo, monto, fechaPago: values.fechaPago, medio: values.medio, nota: values.nota.trim() },
      });
      toast.success(`Pago de ${formatPeriodo(values.periodo).toLowerCase()} registrado: ${usuario.nombre} ${usuario.apellido}`);
      onSaved?.();
      onClose();
    } catch (err) {
      if (err.details) setErrors(err.details);
      else setGeneral(err.message);
    } finally {
      setSaving(false);
    }
  }

  const montoNum = parseMonto(values.monto);
  const cuota = cuotaDelMes(usuario, values.periodo || periodo);
  const distinto = montoNum !== null && montoNum !== cuota;

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title="Registrar pago"
      description={`${usuario.nombre} ${usuario.apellido} · cuota ${formatMonto(cuota)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-pago" icon={Banknote} loading={saving}>Confirmar pago</Button>
        </>
      }
    >
      <form id="form-pago" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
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
