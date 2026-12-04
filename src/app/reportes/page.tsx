import { obtenerReporteFinanciero } from "@/services/reporte.service";
import { ReportesDashboardClient } from "@/components/reportes/ReportesDashboardClient";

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

  const hoy = new Date();
  const hoyIso = hoy.toISOString().split("T")[0];
  const primerDiaMesIso = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
    .toISOString()
    .split("T")[0];

  return (
    <ReportesDashboardClient
      reporte={reporte}
      hoyIso={hoyIso}
      primerDiaMesIso={primerDiaMesIso}
    />
  );
}