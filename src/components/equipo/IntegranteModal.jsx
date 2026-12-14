import { useState } from "react";
import { Save } from "lucide-react";
import Field, { Input } from "../ui/Field.jsx";
import Button from "../ui/Button.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { ROLES, rolLabel } from "../../lib/roles.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Agregar (integrante = null) o editar a alguien del equipo.
 * `rolBloqueado`: es el dueño o uno mismo, así que solo se puede cambiar el nombre.
 */
export default function IntegranteModal({ integrante, rolBloqueado, onClose, onSaved }) {
  const toast = useToast();
  const editando = Boolean(integrante);
  const [values, setValues] = useState({
    email: integrante?.email ?? "",
    nombre: integrante?.nombre ?? "",
    rol: integrante?.rol ?? "operador",
  });
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setErrors(({ [k]: _omit, ...rest }) => rest);
    setGeneral("");
  };

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (!editando) {
      if (!values.email.trim()) errs.email = "Indicá el email de su cuenta de Google";
      else if (!EMAIL_RE.test(values.email.trim())) errs.email = "Email inválido";
    }
    if (values.nombre.length > 80) errs.nombre = "Máximo 80 caracteres";
    if (Object.keys(errs).length) return setErrors(errs);

    const body = editando
      ? { nombre: values.nombre.trim(), ...(!rolBloqueado && { rol: values.rol }) }
      : { email: values.email.trim(), nombre: values.nombre.trim(), rol: values.rol };
    setSaving(true);
    try {
      const r = await api(editando ? `/staff/${integrante.id}` : "/staff", { method: editando ? "PATCH" : "POST", body });
      toast.success(editando ? "Cambios guardados" : `${r.email} ya puede entrar con Google como ${rolLabel(r.rol).toLowerCase()}`);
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
      title={editando ? `Editar a ${integrante.nombre || integrante.email}` : "Agregar al equipo"}
      description={editando ? undefined : "Va a poder entrar al panel con esa cuenta de Google."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="form-integrante" icon={Save} loading={saving}>{editando ? "Guardar cambios" : "Agregar"}</Button>
        </>
      }
    >
      <form id="form-integrante" onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Email de Google" error={errors.email} required={!editando} hint={editando ? "El email no se cambia. Para otra cuenta, agregala aparte." : "Ej.: nombre@gmail.com"}>
          {(p) => (
            <Input
              {...p}
              type="email"
              inputMode="email"
              autoComplete="off"
              value={values.email}
              onChange={set("email")}
              disabled={editando}
              autoFocus={!editando}
              maxLength={120}
            />
          )}
        </Field>
        <Field label="Nombre" error={errors.nombre} hint="Opcional. Si lo dejás vacío, se usa el de su cuenta de Google.">
          {(p) => <Input {...p} value={values.nombre} onChange={set("nombre")} maxLength={80} />}
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Rol</legend>
          {rolBloqueado ? (
            <p className="rounded-lg bg-hover px-3 py-2.5 text-sm text-muted">
              {integrante.dueno
                ? "Es el dueño de la cuenta: siempre es administrador."
                : "No podés cambiar tu propio rol. Pedíselo a otro administrador."}
            </p>
          ) : (
            ROLES.map((r) => {
              const activo = values.rol === r.id;
              return (
                <label
                  key={r.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors",
                    activo ? "border-accent bg-accent-soft" : "border-line hover:bg-hover",
                  )}
                >
                  <input
                    type="radio"
                    name="rol"
                    value={r.id}
                    checked={activo}
                    onChange={set("rol")}
                    className="mt-1 size-4 accent-[var(--color-accent)]"
                  />
                  <span className="flex flex-col">
                    <span className="font-semibold">{r.label}</span>
                    <span className="text-sm text-muted">{r.descripcion}</span>
                  </span>
                </label>
              );
            })
          )}
          {errors.rol && <p className="text-xs font-medium text-bad" role="alert">{errors.rol}</p>}
        </fieldset>

        {general && (
          <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm font-medium text-bad">
            {general}
          </p>
        )}
      </form>
    </Modal>
  );
}
