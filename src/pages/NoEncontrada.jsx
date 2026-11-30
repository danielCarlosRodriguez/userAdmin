import { SearchX } from "lucide-react";
import Button from "../components/ui/Button.jsx";
import Card from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

export default function NoEncontrada() {
  return (
    <Card>
      <EmptyState
        icon={SearchX}
        title="Esta página no existe"
        description="Revisá la dirección o volvé al resumen."
        action={<Button to="/">Ir al resumen</Button>}
      />
    </Card>
  );
}
