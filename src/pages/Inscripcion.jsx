import { useRef, useState } from "react";
import { Check, CircleCheck, Send } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import ErrorBlock from "../components/ui/ErrorBlock.jsx";
import Field, { Input, Textarea } from "../components/ui/Field.jsx";
import { LoadingBlock } from "../components/ui/Spinner.jsx";
import { api } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { formatMonto, hoy } from "../lib/format.js";
import { dotPlan, formatDuracion } from "../lib/planes.js";
import { useApi } from "../lib/useApi.js";
import { validarUsuario } from "../lib/validarUsuario.js";

const VACIO = { nombre: "", apellido: "", documento: "", fechaNacimiento: "", telefono: "", email: "", planId: "", comentario: "", sitio: "" };

/** Mismas reglas que el alta del panel (validarUsuario), con el teléfono obligatorio. */
function validar(v) {
  const { errores, datos } = validarUsuario({ ...v, fechaAlta: hoy(), notas: "" });
  delete errores.fechaAlta;
  if (!v.telefono.trim()) errores.telefono = "Dejanos un teléfono para poder contactarte";
  if (v.comentario.length > 300) errores.comentario = "Máximo 300 caracteres";
  const { fechaAlta: _f, notas: _n, ...resto } = datos;
  return { errores, datos: { ...resto, comentario: v.comentario.trim(), sitio: v.sitio } };
}

function Seccion({ numero, title, children }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 flex items-center gap-2.5 text-lg font-semibold">
        <span className="grid size-7 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent-strong" aria-hidden="true">
          {numero}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function PlanOpcion({ plan, elegido, onElegir }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border-2 bg-surface p-4 transition-colors",
        elegido ? "border-accent bg-accent-soft/50" : "border-line hover:border-accent/40",
      )}
    >
      <input type="radio" name="planId" value={plan.id} checked={elegido} onChange={onElegir} className="sr-only" />
      <span
        className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", elegido ? "border-accent bg-accent text-white" : "border-line")}
        aria-hidden="true"
      >
        {elegido && <Check className="size-3" strokeWidth={3} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 font-semibold">
            <span className={cn("size-2.5 shrink-0 rounded-full", dotPlan(plan.color))} aria-hidden="true" />
            <span className="truncate">{plan.nombre}</span>
          </span>
          <span className="num shrink-0 font-semibold">
            {formatMonto(plan.precio)}
            <span className="text-sm font-normal text-muted"> /mes</span>
          </span>
        </span>
        {plan.siguiente && (
          <span className="text-sm text-accent-text">
            Durante {formatDuracion(plan.duracionMeses)}, después {formatMonto(plan.siguiente.precio)} /mes ({plan.siguiente.nombre})
          </span>
        )}
        {plan.descripcion && <span className="text-sm text-muted">{plan.descripcion}</span>}
      </span>
    </label>
  );
}

/**
 * Formulario público de inscripción, pensado primero para celular. Sin login: se comparte el enlace
 * (WhatsApp, redes, un QR). Deja una solicitud pendiente que el equipo aprueba en "Solicitudes".
 */
export default function Inscripcion() {
  const planes = useApi("/inscripcion");
  const [values, setValues] = useState(VACIO);
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(null); // datos de la solicitud enviada (pantalla de éxito)
  const formRef = useRef(null);

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors(({ [k]: _omit, ...rest }) => rest);
    setGeneral("");
  };

  const enfocarError = (errs) => {
    const primero = ["nombre", "apellido", "documento", "fechaNacimiento", "telefono", "email", "planId", "comentario"].find((k) => errs[k]);
    if (primero) formRef.current?.querySelector(`[name="${primero}"]`)?.focus();
  };

  async function enviar(e) {
    e.preventDefault();
    const { errores, datos } = validar(values);
    if (Object.keys(errores).length) {
      setErrors(errores);
      enfocarError(errores);
      return;
    }
    setEnviando(true);
    setGeneral("");
    try {
      await api("/inscripcion", { method: "POST", body: datos });
      setEnviada(datos);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err.details) {
        setErrors(err.details);
        enfocarError(err.details);
      } else setGeneral(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const field = (name, label, props = {}, { required, hint } = {}) => (
    <Field label={label} required={required} hint={hint} error={errors[name]}>
      {(p) => <Input {...p} name={name} value={values[name]} onChange={set(name)} {...props} />}
    </Field>
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:py-10">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-base font-bold text-white" aria-hidden="true">
          uA
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Inscripción</h1>
          {!enviada && <p className="text-sm text-muted">Completá tus datos y elegí tu plan. Te contactamos para confirmar.</p>}
        </div>
      </header>

      {enviada ? (
        <Card className="flex flex-col items-center gap-4 px-5 py-10 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-ok-bg text-ok">
            <CircleCheck className="size-8" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1.5" role="status">
            <h2 className="text-xl font-semibold">¡Listo, {enviada.nombre}!</h2>
            <p className="text-muted">
              Recibimos tu solicitud. Te vamos a contactar al <span className="num font-medium text-ink">{enviada.telefono}</span> para confirmar tu
              inscripción.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setValues(VACIO);
              setErrors({});
              setEnviada(null);
            }}
          >
            Inscribir a otra persona
          </Button>
        </Card>
      ) : (
        <form ref={formRef} onSubmit={enviar} noValidate className="flex flex-col gap-8">
          <Seccion numero="1" title="Tus datos">
            {field("nombre", "Nombre", { autoComplete: "given-name", autoCapitalize: "words" }, { required: true })}
            {field("apellido", "Apellido", { autoComplete: "family-name", autoCapitalize: "words" }, { required: true })}
            {field("documento", "Cédula o documento", { inputMode: "text", autoComplete: "off", className: "num", placeholder: "4.512.334-1" }, { required: true, hint: "Puntos y guiones son opcionales." })}
            {field("fechaNacimiento", "Fecha de nacimiento", { type: "date", max: hoy(), autoComplete: "bday" })}
          </Seccion>

          <Seccion numero="2" title="Contacto">
            {field("telefono", "Teléfono o celular", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "099 123 456" }, { required: true })}
            {field("email", "Email", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "nombre@correo.com" }, { hint: "Opcional" })}
          </Seccion>

          <Seccion numero="3" title="Elegí tu plan">
            {planes.error ? (
              <ErrorBlock error={planes.error} onRetry={planes.reload} />
            ) : !planes.data ? (
              <LoadingBlock label="Cargando planes…" />
            ) : planes.data.items.length === 0 ? (
              <p className="rounded-lg bg-hover px-4 py-3 text-sm text-muted">Por ahora no hay planes disponibles. Escribinos y te contamos.</p>
            ) : (
              <div role="radiogroup" aria-label="Plan" aria-invalid={errors.planId ? true : undefined} className="flex flex-col gap-3">
                {planes.data.items.map((p) => (
                  <PlanOpcion key={p.id} plan={p} elegido={values.planId === p.id} onElegir={set("planId")} />
                ))}
              </div>
            )}
            {errors.planId && (
              <p className="text-sm font-medium text-bad" role="alert">
                {errors.planId}
              </p>
            )}
          </Seccion>

          <Field label="¿Algo que quieras contarnos?" hint="Opcional. Ej.: horario que preferís." error={errors.comentario}>
            {(p) => <Textarea {...p} name="comentario" rows={3} maxLength={300} value={values.comentario} onChange={set("comentario")} />}
          </Field>

          {/* Trampa para robots: oculto para las personas, los bots lo completan */}
          <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
            <label>
              Sitio web
              <input type="text" name="sitio" tabIndex={-1} autoComplete="off" value={values.sitio} onChange={set("sitio")} />
            </label>
          </div>

          {general && (
            <p role="alert" className="rounded-lg bg-bad-bg px-4 py-3 text-sm font-medium text-bad">
              {general}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Button type="submit" icon={Send} loading={enviando} className="min-h-12 w-full text-base">
              Enviar inscripción
            </Button>
            <p className="text-center text-xs text-muted">Tus datos solo se usan para gestionar tu inscripción.</p>
          </div>
        </form>
      )}
    </main>
  );
}
