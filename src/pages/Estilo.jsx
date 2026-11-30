import { useState } from "react";
import { Banknote, Download, Plus, Users } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card, { StatCard } from "../components/ui/Card.jsx";
import DataTable from "../components/ui/DataTable.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import EstadoBadge from "../components/ui/EstadoBadge.jsx";
import Field, { Input, Select, Textarea } from "../components/ui/Field.jsx";
import Modal from "../components/ui/Modal.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { formatFecha, formatMonto, hoy } from "../lib/format.js";

// Datos de ejemplo: solo para esta página de muestra (no existe en producción).
const EJEMPLO = [
  { id: "1", nombre: "Lucía", apellido: "Fernández", documento: "45123341", cuotaMensual: 1500, estado: "al_dia", meses: 0, pago: "2026-11-04" },
  { id: "2", nombre: "Martín", apellido: "Silva", documento: "50231187", cuotaMensual: 1500, estado: "pendiente", meses: 1, pago: null },
  { id: "3", nombre: "Valentina", apellido: "Pereira", documento: "39984520", cuotaMensual: 1200, estado: "moroso", meses: 2, pago: null },
  { id: "4", nombre: "Diego", apellido: "Rodríguez", documento: "47719053", cuotaMensual: 1500, estado: "al_dia", meses: 0, pago: "2026-11-10" },
];

const doc = (d) => d.replace(/^(\d)(\d{3})(\d{3})(\d)$/, "$1.$2.$3-$4");

function Seccion({ title, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  );
}

export default function Estilo() {
  const toast = useToast();
  const [modal, setModal] = useState(false);

  const columns = [
    { key: "nombre", header: "Nombre", mobile: "title", render: (r) => <span className="font-medium">{r.nombre} {r.apellido}</span> },
    { key: "documento", header: "Documento", mobile: "subtitle", className: "num", render: (r) => <span className="num">{doc(r.documento)}</span> },
    { key: "cuota", header: "Cuota", mobile: "meta", align: "right", className: "num", render: (r) => formatMonto(r.cuotaMensual) },
    { key: "pago", header: "Pagó", mobile: "meta", className: "num", render: (r) => (r.pago ? formatFecha(r.pago) : "—") },
    { key: "estado", header: "Estado", mobile: "aside", render: (r) => <EstadoBadge estado={r.estado} meses={r.meses} /> },
    {
      key: "accion",
      header: <span className="sr-only">Acciones</span>,
      mobile: "action",
      align: "right",
      render: (r) =>
        r.estado === "al_dia" ? (
          <Button variant="ghost" size="sm" to="/estilo">Ver</Button>
        ) : (
          <Button variant="secondary" size="sm" icon={Banknote} onClick={() => setModal(true)}>Registrar pago</Button>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Bloque A · solo en desarrollo"
        title="Sistema de diseño"
        description="Muestra de los componentes con datos de ejemplo. Revisá cómo se ven en escritorio y en celular."
        actions={
          <>
            <Button variant="secondary" icon={Download}>Secundario</Button>
            <Button icon={Plus}>Principal</Button>
          </>
        }
      />

      <Seccion title="Indicadores">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Usuarios activos" value="128" progress={100} />
          <StatCard label="Al día" value="97" tone="ok" progress={76} hint="76 % de los activos" />
          <StatCard label="Pendientes" value="19" tone="warn" progress={15} />
          <StatCard label="Morosos" value="12" tone="bad" progress={9} />
        </div>
      </Seccion>

      <Seccion title="Tabla (en celular pasa a tarjetas)">
        <Card className="overflow-hidden">
          <DataTable caption="Usuarios de ejemplo" columns={columns} rows={EJEMPLO} rowClassName={(r) => r.estado === "moroso" && "bg-bad-row"} />
        </Card>
      </Seccion>

      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion title="Estados de cuota">
          <Card className="flex flex-wrap gap-2 p-4">
            <EstadoBadge estado="al_dia" />
            <EstadoBadge estado="pendiente" />
            <EstadoBadge estado="moroso" meses={2} />
            <EstadoBadge estado="inactivo" />
          </Card>
        </Seccion>

        <Seccion title="Botones">
          <Card className="flex flex-wrap gap-2 p-4">
            <Button>Principal</Button>
            <Button variant="secondary">Secundario</Button>
            <Button variant="ghost">Enlace</Button>
            <Button variant="danger">Dar de baja</Button>
            <Button loading>Guardando</Button>
          </Card>
        </Seccion>
      </div>

      <Seccion title="Formulario">
        <Card className="p-4 sm:p-6">
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
            <Field label="Nombre" required>{(p) => <Input {...p} defaultValue="Lucía" />}</Field>
            <Field label="Documento" required error="Ya existe un usuario con ese documento">
              {(p) => <Input {...p} defaultValue="4.512.334-1" inputMode="numeric" className="num" />}
            </Field>
            <Field label="Email" hint="Opcional">{(p) => <Input {...p} type="email" placeholder="nombre@correo.com" />}</Field>
            <Field label="Medio de pago">
              {(p) => (
                <Select {...p} defaultValue="efectivo">
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="otro">Otro</option>
                </Select>
              )}
            </Field>
            <Field label="Notas" className="sm:col-span-2">{(p) => <Textarea {...p} placeholder="Algo a tener en cuenta" />}</Field>
          </form>
        </Card>
      </Seccion>

      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion title="Estado vacío">
          <Card>
            <EmptyState icon={Users} title="Todavía no hay usuarios inscritos" description="Cuando inscribas al primero, va a aparecer acá." action={<Button icon={Plus}>Inscribir usuario</Button>} />
          </Card>
        </Seccion>
        <Seccion title="Avisos y ventana">
          <Card className="flex flex-wrap gap-2 p-4">
            <Button variant="secondary" onClick={() => toast.success("Pago de noviembre registrado")}>Aviso de éxito</Button>
            <Button variant="secondary" onClick={() => toast.error("Este mes ya está registrado para este usuario")}>Aviso de error</Button>
            <Button variant="secondary" onClick={() => setModal(true)}>Abrir ventana</Button>
          </Card>
        </Seccion>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Registrar pago"
        description="Martín Silva · Noviembre 2026"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button>
            <Button onClick={() => { setModal(false); toast.success("Pago de noviembre registrado"); }}>Confirmar pago</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monto">{(p) => <Input {...p} defaultValue="1500" inputMode="decimal" className="num" />}</Field>
          <Field label="Fecha de pago">{(p) => <Input {...p} type="date" defaultValue={hoy()} />}</Field>
          <Field label="Medio de pago" className="sm:col-span-2">
            {(p) => (
              <Select {...p} defaultValue="efectivo">
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="otro">Otro</option>
              </Select>
            )}
          </Field>
        </div>
      </Modal>
    </>
  );
}
