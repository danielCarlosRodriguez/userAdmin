import { useNavigate } from "react-router";
import PageHeader from "../../components/ui/PageHeader.jsx";
import UsuarioForm from "../../components/usuarios/UsuarioForm.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { USUARIO_VACIO } from "../../lib/validarUsuario.js";
import VolverA from "../../components/ui/VolverA.jsx";

export default function UsuarioNuevo() {
  const navigate = useNavigate();
  const toast = useToast();

  async function crear(datos) {
    const u = await api("/members", { method: "POST", body: datos });
    toast.success(`Inscripción guardada: ${u.nombre} ${u.apellido}`);
    navigate(`/usuarios/${u.id}`, { replace: true });
  }

  return (
    <>
      <VolverA to="/usuarios">Usuarios</VolverA>
      <PageHeader title="Nueva inscripción" description="Cargá los datos de la persona y su cuota mensual. Los campos con * son obligatorios." />
      <UsuarioForm initial={USUARIO_VACIO} onSubmit={crear} onCancel={() => navigate(-1)} submitLabel="Guardar inscripción" />
    </>
  );
}
