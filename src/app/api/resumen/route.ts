import { NextResponse } from "next/server";
import { obtenerResumenFinanciero } from "@/services/resumen.service";


export async function GET() {
  try {
    const data = await obtenerResumenFinanciero();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error en GET /api/resumen:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el resumen financiero" },
      { status: 500 }
    );
  }
}