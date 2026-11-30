import { CircleAlert, SearchX } from "lucide-react";
import Button from "./Button.jsx";
import Card from "./Card.jsx";
import EmptyState from "./EmptyState.jsx";

/** Error al cargar una sección: 404 con salida a un lugar seguro, el resto con "Reintentar". */
export default function ErrorBlock({ error, onRetry, notFoundTitle = "No encontramos este usuario", backTo = "/usuarios" }) {
  if (error?.status === 404 || error?.status === 400) {
    return (
      <Card>
        <EmptyState
          icon={SearchX}
          title={notFoundTitle}
          description="Puede que el enlace esté mal o que se haya borrado."
          action={<Button to={backTo} variant="secondary">Volver</Button>}
        />
      </Card>
    );
  }
  return (
    <Card>
      <EmptyState
        icon={CircleAlert}
        title="No se pudo cargar la información"
        description={error?.message}
        action={onRetry && <Button variant="secondary" onClick={onRetry}>Reintentar</Button>}
      />
    </Card>
  );
}
