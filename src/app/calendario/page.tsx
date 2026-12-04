import { obtenerCalendarioCobranzas } from "@/services/calendario.service";
import { CalendarioCobranzaClient } from "@/components/calendario/CalendarioCobranzaClient";

export default async function CalendarioPage() {
  const resumen = await obtenerCalendarioCobranzas();

  return <CalendarioCobranzaClient resumen={resumen} />;
}