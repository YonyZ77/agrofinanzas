import { NextRequest, NextResponse } from "next/server";
import { obtenerReporteFinanciero } from "@/services/reporte.service";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const desde = searchParams.get("desde") ?? undefined;
    const hasta = searchParams.get("hasta") ?? undefined;

    const reporte = await obtenerReporteFinanciero({ desde, hasta });
    return NextResponse.json(reporte);
  } catch (error) {
    console.error("Error en GET /api/reportes:", error);
    return NextResponse.json(
      { error: "No se pudo generar el reporte financiero" },
      { status: 500 }
    );
  }
}