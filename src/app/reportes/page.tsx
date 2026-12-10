import { obtenerReporteFinanciero } from "@/services/reporte.service";
import { ReportesDashboardClient } from "@/components/reportes/ReportesDashboardClient";

function obtenerFechasParaguayIso() {
  const hoyIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [year, month] = hoyIso.split("-");
  const primerDiaMesIso = `${year}-${month}-01`;

  return { hoyIso, primerDiaMesIso };
}

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const params = await searchParams;
  const reporte = await obtenerReporteFinanciero({
    desde: params.desde,
    hasta: params.hasta,
  });

  const { hoyIso, primerDiaMesIso } = obtenerFechasParaguayIso();

  return (
    <ReportesDashboardClient
      reporte={reporte}
      hoyIso={hoyIso}
      primerDiaMesIso={primerDiaMesIso}
    />
  );
}