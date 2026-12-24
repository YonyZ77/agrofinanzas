import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/session-server";
import { obtenerAlertasInforconf } from "@/services/inforconf.service";
import { ListaInforconfClient } from "@/components/inforconf/ListaInforconfClient";

export const dynamic = "force-dynamic";

export default async function InforconfPage() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");

  const resumen = await obtenerAlertasInforconf(90);

  return (
    <main className="max-w-7xl mx-auto p-4 sm:p-6">
      <ListaInforconfClient resumen={resumen} />
    </main>
  );
}