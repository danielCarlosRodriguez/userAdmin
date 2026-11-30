import { useNavigate, useParams } from "react-router";
import PageHeader from "../../components/ui/PageHeader.jsx";
import UsuarioForm from "../../components/usuarios/UsuarioForm.jsx";
import { LoadingBlock } from "../../components/ui/Spinner.jsx";
import ErrorBlock from "../../components/ui/ErrorBlock.jsx";
import VolverA from "../../components/ui/VolverA.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { api } from "../../lib/api.js";
import { useApi } from "../../lib/useApi.js";
import { usuarioAFormulario } from "../../lib/validarUsuario.js";

export default function UsuarioEditar() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: u, error, loading, reload } = useApi(`/members/${id}`);

  async function guardar(datos) {
    await api(`/members/${id}`, { method: "PATCH", body: datos });
    toast.success("Cambios guardados");
    navigate(`/usuarios/${id}`, { replace: true });
  }

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBlock error={error} onRetry={reload} />;

  return (
    <>
      <VolverA to={`/usuarios/${id}`}>{u.nombre} {u.apellido}</VolverA>
      <PageHeader title="Editar datos" description="Si cambiás la cuota mensual, los pagos ya registrados conservan su monto." />
      <UsuarioForm initial={usuarioAFormulario(u)} onSubmit={guardar} onCancel={() => navigate(-1)} submitLabel="Guardar cambios" />
    </>
  );
}
