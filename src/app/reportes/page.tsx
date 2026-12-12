import { obtenerReporteFinanciero } from "@/services/reporte.service";
import { ReportesDashboardClient } from "@/components/reportes/ReportesDashboardClient";
import { hoyIsoParaguay } from "@/lib/formatters";

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const params = await searchParams;
  const hoyIso = hoyIsoParaguay();
  const [year, month] = hoyIso.split("-");
  const primerDiaMesIso = `${year}-${month}-01`;

  const reporte = await obtenerReporteFinanciero({
    desde: params.desde || hoyIso,
    hasta: params.hasta || hoyIso,
  });

  return (
    <ReportesDashboardClient
      reporte={reporte}
      hoyIso={hoyIso}
      primerDiaMesIso={primerDiaMesIso}
    />
  );
}