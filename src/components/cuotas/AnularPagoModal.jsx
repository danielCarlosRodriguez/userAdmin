import { useState } from "react";
import { Undo2 } from "lucide-react";
import Button from "../ui/Button.jsx";
import Modal from "../ui/Modal.jsx";
import { useToast } from "../ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { formatFecha, formatMonto, formatPeriodo } from "../../lib/format.js";

/** Confirmación para deshacer un pago cargado por error. pago: { id, periodo, monto, fechaPago } */
export default function AnularPagoModal({ pago, nombre, onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function anular() {
    setSaving(true);
    try {
      await api(`/payments?id=${encodeURIComponent(pago.id)}`, { method: "DELETE" });
      toast.success(`Pago de ${formatPeriodo(pago.periodo).toLowerCase()} anulado`);
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title="¿Anular este pago?"
      description={nombre}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button variant="danger" icon={Undo2} loading={saving} onClick={anular}>Anular pago</Button>
        </>
      }
    >
      <p>
        Se borra el pago de <strong>{formatPeriodo(pago.periodo).toLowerCase()}</strong> por{" "}
        <strong className="num">{formatMonto(pago.monto)}</strong> (registrado el <span className="num">{formatFecha(pago.fechaPago)}</span>). El mes vuelve a quedar sin pagar.
      </p>
    </Modal>
  );
}
