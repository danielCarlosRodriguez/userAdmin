import { useState } from "react";
import { Check, Save, TriangleAlert } from "lucide-react";
import Button from "../ui/Button.jsx";
import Field, { Input, Select, Textarea } from "../ui/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { formatMonto, parseMonto } from "../../lib/format.js";
import { COLORES_PLAN, DURACIONES_PLAN, esPromo, formatDuracion } from "../../lib/planes.js";

/**
 * Crear (plan = null) o editar un plan. Si cambia el precio, avisa a cuántos usuarios afecta.
 * `planes`: todos los planes, para elegir a cuál pasa una promo al terminar.
 */
export default function PlanModal({ plan, planes = [], onClose, onSaved }) {
  const toast = useToast();
  const editando = Boolean(plan);
  const [values, setValues] = useState({
    nombre: plan?.nombre ?? "",
    precio: plan ? String(plan.precio) : "",
    duracionMeses: plan?.duracionMeses ? String(plan.duracionMeses) : "",
    planSiguienteId: plan?.planSiguienteId ?? "",
    descripcion: plan?.descripcion ?? "",
    color: plan?.color ?? "indigo",
  });
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setErrors(({ [k]: _omit, ...rest }) => rest);
    setGeneral("");
  };

  const precio = parseMonto(values.precio);
  const vence = values.duracionMeses !== "";
  // A qué plan puede pasar: otro plan activo que no vence (no se encadenan promos).
  const siguientes = planes.filter((p) => p.id !== plan?.id && p.activo && !esPromo(p));
  const siguiente = planes.find((p) => p.id === values.planSiguienteId);
  const cambiaPrecio = editando && precio !== null && precio !== plan.precio;

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (!values.nombre.trim()) errs.nombre = "Poné un nombre (ej.: Normal, VIP, Promo)";
    else if (values.nombre.trim().length > 40) errs.nombre = "Máximo 40 caracteres";
    if (values.precio.trim() === "") errs.precio = "Indicá el precio mensual";
    else if (precio === null || precio <= 0) errs.precio = "Ingresá un monto mayor a 0 (ej.: 1500)";
    if (values.descripcion.length > 200) errs.descripcion = "Máximo 200 caracteres";
    if (vence && !values.planSiguienteId) errs.planSiguienteId = "Elegí a qué plan pasa al terminar";
    if (Object.keys(errs).length) return setErrors(errs);

    const body = {
      nombre: values.nombre.trim(),
      precio,
      duracionMeses: vence ? Number(values.duracionMeses) : null,
      planSiguienteId: vence ? values.planSiguienteId : null,
      descripcion: values.descripcion.trim(),
      color: values.color,
    };
    setSaving(true);
    try {
      const r = await api(editando ? `/plans/${plan.id}` : "/plans", { method: editando ? "PATCH" : "POST", body });
      toast.success(
        editando
          ? r.usuariosActualizados && r.usuarios
            ? `Plan actualizado. Cambió la cuota de ${r.usuarios} ${r.usuarios === 1 ? "usuario activo" : "usuarios activos"}.`
            : "Plan actualizado"
          : `Plan "${r.nombre}" creado`,
      );
      onSaved?.();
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
      title={editando ? `Editar plan ${plan.nombre}` : "Nuevo plan"}
      description="El precio del plan es la cuota mensual de quienes lo tienen."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-plan" icon={Save} loading={saving}>{editando ? "Guardar cambios" : "Crear plan"}</Button>
        </>
      }
    >
      <form id="form-plan" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" error={errors.nombre} required>
          {(p) => <Input {...p} value={values.nombre} onChange={set("nombre")} placeholder="Ej.: VIP" maxLength={40} autoFocus={!editando} />}
        </Field>
        <Field label="Precio mensual ($)" error={errors.precio} required>
          {(p) => <Input {...p} inputMode="decimal" className="num" value={values.precio} onChange={set("precio")} placeholder="1500" />}
        </Field>
        <Field label="Duración" error={errors.duracionMeses} hint={vence ? "Cuenta desde el mes de alta del usuario." : "Lo paga mientras tenga este plan."}>
          {(p) => (
            <Select {...p} value={values.duracionMeses} onChange={set("duracionMeses")}>
              <option value="">{formatDuracion(null)}</option>
              {DURACIONES_PLAN.map((d) => (
                <option key={d.meses} value={d.meses}>
                  {d.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {vence && (
          <Field label="Al terminar, pasa a" error={errors.planSiguienteId} required hint={siguientes.length ? undefined : "Primero creá un plan sin vencimiento (ej.: Normal)."}>
            {(p) => (
              <Select {...p} value={values.planSiguienteId} onChange={set("planSiguienteId")}>
                <option value="">Elegí un plan…</option>
                {siguientes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre} ({formatMonto(s.precio)})
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {vence && precio > 0 && siguiente && (
          <p className="rounded-lg bg-accent-soft px-3 py-2.5 text-sm text-accent-strong sm:col-span-2" role="status">
            Paga <strong className="num">{formatMonto(precio)}</strong> durante {formatDuracion(Number(values.duracionMeses))} y después pasa a{" "}
            <strong>{siguiente.nombre}</strong> (<span className="num">{formatMonto(siguiente.precio)}</span>).
            {editando && " Si cambiás la duración, aplica a las próximas inscripciones."}
          </p>
        )}
        <Field label="Descripción" error={errors.descripcion} hint="Opcional: qué incluye." className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={2} className="min-h-16" value={values.descripcion} onChange={set("descripcion")} placeholder="Ej.: acceso libre + clases dirigidas" maxLength={200} />}
        </Field>

        <div role="radiogroup" aria-label="Color" className="flex flex-col gap-2 sm:col-span-2">
          <span className="text-sm font-medium">Color</span>
          <div className="flex flex-wrap gap-2">
            {COLORES_PLAN.map((c) => {
              const activo = values.color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  aria-label={c.label}
                  title={c.label}
                  onClick={() => setValues((v) => ({ ...v, color: c.id }))}
                  className={cn(
                    "grid size-11 place-items-center rounded-full border-2 transition-colors sm:size-10",
                    activo ? "border-ink" : "border-transparent hover:border-line",
                  )}
                >
                  <span className={cn("grid size-7 place-items-center rounded-full text-white", c.dot)}>
                    {activo && <Check className="size-4" aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {cambiaPrecio && plan.usuarios > 0 && (
          <p className="flex gap-2 rounded-lg bg-warn-bg px-3 py-2.5 text-sm text-warn sm:col-span-2" role="status">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              La cuota de <strong>{plan.usuarios} {plan.usuarios === 1 ? "usuario activo" : "usuarios activos"}</strong> pasa de{" "}
              <span className="num">{formatMonto(plan.precio)}</span> a <span className="num">{formatMonto(precio)}</span>. Los pagos ya registrados no cambian.
            </span>
          </p>
        )}
        {general && (
          <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad sm:col-span-2">
            {general}
          </p>
        )}
      </form>
    </Modal>
  );
}
