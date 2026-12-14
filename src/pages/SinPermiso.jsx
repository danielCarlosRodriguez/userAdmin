import { Lock } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

export default function SinPermiso() {
  return (
    <Card>
      <EmptyState
        icon={Lock}
        title="No tenés acceso a esta sección"
        description="Solo los administradores pueden entrar. Si lo necesitás, pedíselo a un administrador."
        action={<Button to="/">Ir al resumen</Button>}
      />
    </Card>
  );
}
