import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";

export const dynamic = "force-dynamic";

function obtenerHoyParaguay(): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  return {
    year: Number(parts.find((p) => p.type === "year")?.value),
    month: Number(parts.find((p) => p.type === "month")?.value) - 1, // 0-11
    day: Number(parts.find((p) => p.type === "day")?.value),
  };
}

function calcularDiasHastaCumple(
  fechaNacimiento: Date,
  hoy: { year: number; month: number; day: number }
): { diasFaltantes: number; edadQueCumple: number; fechaProximo: string } {
  // Se lee en UTC porque se guarda como YYYY-MM-DDT00:00:00.000Z
  const mesNac = fechaNacimiento.getUTCMonth();
  const diaNac = fechaNacimiento.getUTCDate();
  const anioNac = fechaNacimiento.getUTCFullYear();

  const hoyUtc = Date.UTC(hoy.year, hoy.month, hoy.day);
  let proximoAnio = hoy.year;
  let cumpleUtc = Date.UTC(proximoAnio, mesNac, diaNac);

  if (cumpleUtc < hoyUtc) {
    proximoAnio += 1;
    cumpleUtc = Date.UTC(proximoAnio, mesNac, diaNac);
  }

  const diasFaltantes = Math.round((cumpleUtc - hoyUtc) / (1000 * 60 * 60 * 24));
  const edadQueCumple = proximoAnio - anioNac;

  const d = new Date(cumpleUtc);
  const fechaProximo = `${String(d.getUTCDate()).padStart(2, "0")}/${String(
    d.getUTCMonth() + 1
  ).padStart(2, "0")}`;

  return { diasFaltantes, edadQueCumple, fechaProximo };
}

export async function GET() {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const hoy = obtenerHoyParaguay();
    const DIAS_ANTICIPACION = 3;

    const clientes = await prisma.cliente.findMany({
      where: {
        activo: true,
        fechaNacimiento: { not: null },
      },
      select: {
        id: true,
        nombre: true,
        telefono: true,
        fechaNacimiento: true,
      },
    });

    const proximos: Array<{
      id: number;
      nombre: string;
      telefono: string | null;
      diasFaltantes: number;
      edadQueCumple: number;
      fechaProximo: string;
    }> = [];

    for (const c of clientes) {
      if (!c.fechaNacimiento) continue;
      const info = calcularDiasHastaCumple(c.fechaNacimiento, hoy);
      if (info.diasFaltantes <= DIAS_ANTICIPACION) {
        proximos.push({
          id: c.id,
          nombre: c.nombre,
          telefono: c.telefono,
          ...info,
        });
      }
    }

    proximos.sort((a, b) => a.diasFaltantes - b.diasFaltantes);

    return NextResponse.json({ cumpleanos: proximos });
  } catch (error) {
    console.error("Error obteniendo cumpleaños:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los cumpleaños." },
      { status: 500 }
    );
  }
}