import { useId, useRef, useState } from "react";
import { Link } from "react-router";
import { Save } from "lucide-react";
import { useAuth } from "../../auth/AuthContext.jsx";
import Button from "../ui/Button.jsx";
import Card from "../ui/Card.jsx";
import Field, { Input, Select, Textarea } from "../ui/Field.jsx";
import { formatMonto, hoy } from "../../lib/format.js";
import { esAdmin } from "../../lib/roles.js";
import { esPromo, formatDuracion } from "../../lib/planes.js";
import { useApi } from "../../lib/useApi.js";
import { validarUsuario } from "../../lib/validarUsuario.js";

/** Bloque del formulario: título a la izquierda en escritorio, arriba en celular. */
function Seccion({ title, description, children }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-4 border-t border-line pt-5 first:border-0 first:pt-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8">
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/**
 * Formulario de alta/edición. `onSubmit(datos)` puede lanzar ApiError:
 * 422 → marca los campos que vienen en `details`; 409 (documento repetido) → marca "documento".
 */
export default function UsuarioForm({ initial, onSubmit, onCancel, submitLabel = "Guardar" }) {
  const [values, setValues] = useState(() => ({ ...initial, fechaAlta: initial.fechaAlta || hoy() }));
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const { user } = useAuth();

  // Planes: se ofrecen los activos, más el actual del usuario si está archivado (para poder conservarlo).
  const { data: planesData } = useApi("/plans");
  const planes = planesData?.items ?? null;
  const planesElegibles = planes?.filter((p) => p.activo || p.id === initial.planId) ?? [];
  const elegido = planes?.find((p) => p.id === values.planId);
  const siguiente = planes?.find((p) => p.id === elegido?.planSiguienteId);
  // Al editar, si se cambia a una promo, arranca este mes; al inscribir, en el mes de alta.
  const cambiaPlan = Boolean(initial.planId) && values.planId !== initial.planId;
  const planHint = planes && planesElegibles.length === 0 ? (
    esAdmin(user) ? (
      <>Todavía no hay planes. <Link to="/planes" className="font-semibold text-accent-text underline">Creá uno en Planes</Link>.</>
    ) : (
      "Todavía no hay planes. Pedile a un administrador que cree uno."
    )
  ) : elegido && esPromo(elegido) ? (
    <>
      <strong className="num text-ink">{formatMonto(elegido.precio)}</strong> durante {formatDuracion(elegido.duracionMeses)}{" "}
      ({cambiaPlan ? "desde este mes" : "desde el mes de alta"}), después pasa a{" "}
      <strong className="text-ink">{siguiente?.nombre ?? "otro plan"}</strong>
      {siguiente && <> (<span className="num">{formatMonto(siguiente.precio)}</span>)</>}.
    </>
  ) : elegido ? (
    <>Cuota mensual: <strong className="num text-ink">{formatMonto(elegido.precio)}</strong></>
  ) : (
    "La cuota mensual es el precio del plan."
  );

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors(({ [k]: _omit, ...rest }) => rest);
  };

  const focusFirstError = (errs) => {
    const first = Object.keys(errs)[0];
    if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus();
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setGeneral("");
    const { errores, datos } = validarUsuario(values);
    if (Object.keys(errores).length) {
      setErrors(errores);
      focusFirstError(errores);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(datos);
    } catch (err) {
      const errs = err.details ? { ...err.details } : err.status === 409 && /documento/i.test(err.message) ? { documento: err.message } : {};
      setErrors(errs);
      if (Object.keys(errs).length) focusFirstError(errs);
      else setGeneral(err.message);
    } finally {
      setSaving(false);
    }
  }

  const field = (name, label, props = {}, { required, hint, className, as = "input" } = {}) => (
    <Field label={label} required={required} hint={hint} error={errors[name]} className={className}>
      {(p) =>
        as === "textarea" ? (
          <Textarea {...p} name={name} value={values[name]} onChange={set(name)} {...props} />
        ) : (
          <Input {...p} name={name} value={values[name]} onChange={set(name)} {...props} />
        )
      }
    </Field>
  );

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <Card className="flex flex-col gap-5 p-4 sm:p-6">
        <Seccion title="Datos personales">
          {field("nombre", "Nombre", { autoComplete: "given-name", autoFocus: !initial.nombre }, { required: true })}
          {field("apellido", "Apellido", { autoComplete: "family-name" }, { required: true })}
          {field("documento", "Documento", { inputMode: "text", className: "num", placeholder: "4.512.334-1" }, { required: true, hint: "Cédula u otro documento. Puntos y guiones son opcionales." })}
          {field("fechaNacimiento", "Fecha de nacimiento", { type: "date", max: hoy() })}
        </Seccion>

        <Seccion title="Contacto" description="Opcional">
          {field("telefono", "Teléfono", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "099 123 456" })}
          {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "nombre@correo.com" })}
        </Seccion>

        <Seccion title="Membresía" description="Desde cuándo paga y con qué plan">
          {field("fechaAlta", "Fecha de alta", { type: "date" }, { required: true, hint: "Desde este mes se le cobra la cuota." })}
          <Field label="Plan" required error={errors.planId} hint={planHint}>
            {(p) => (
              <Select {...p} name="planId" value={values.planId} onChange={set("planId")} disabled={!planes}>
                <option value="">{planes ? "Elegí un plan…" : "Cargando planes…"}</option>
                {planesElegibles.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.nombre} · {formatMonto(pl.precio)}{pl.activo ? "" : " (archivado)"}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {field("notas", "Notas", { rows: 3, placeholder: "Algo a tener en cuenta (horario, descuento, etc.)" }, { as: "textarea", className: "sm:col-span-2" })}
        </Seccion>
      </Card>

      {general && (
        <p role="alert" className="rounded-lg border border-bad/30 bg-bad-bg px-4 py-3 text-sm font-medium text-bad">
          {general}
        </p>
      )}

      {/* En celular los botones ocupan todo el ancho, con el principal arriba */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" icon={Save} loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
