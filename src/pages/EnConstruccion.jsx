import { Hammer } from "lucide-react";
import Card from "../components/ui/Card.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";

/** Lugar reservado para las pantallas de los próximos bloques. */
export default function EnConstruccion({ title, description, bloque }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState icon={Hammer} title="Pantalla en construcción" description={`Se construye en el ${bloque}.`} />
      </Card>
    </>
  );
}
