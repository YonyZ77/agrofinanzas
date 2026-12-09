import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { AUDITORIA_COOKIE_NAME, registrarAuditoria } from "@/lib/auditoria";

export async function GET(req: NextRequest) {
  let sesion: { usuario: string };
  try {
    sesion = await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const desbloqueado = cookieStore.get(AUDITORIA_COOKIE_NAME)?.value === "1";
  if (!desbloqueado) {
    return NextResponse.json(
      { error: "Desbloquea Auditoria con la contraseña de administrador primero." },
      { status: 403 }
    );
  }

  try {
    const [
      modalidadesPago,
      clientes,
      cobranzas,
      cobros,
      historialModalidad,
      auditoria,
    ] = await Promise.all([
      prisma.modalidadPago.findMany({ orderBy: { id: "asc" } }),
      prisma.cliente.findMany({ orderBy: { id: "asc" } }),
      prisma.cobranza.findMany({ orderBy: { id: "asc" } }),
      prisma.cobro.findMany({ orderBy: { id: "asc" } }),
      prisma.historialModalidad.findMany({ orderBy: { id: "asc" } }),
      prisma.auditoria.findMany({ orderBy: { id: "asc" } }),
    ]);

    const ahoraPy = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Asuncion",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .format(new Date())
      .replace(" ", "_")
      .replace(":", "-");

    const payload = {
      sistema: "FinanPy",
      version: "1.0",
      exportadoEn: new Date().toISOString(),
      exportadoPor: sesion.usuario,
      resumen: {
        modalidadesPago: modalidadesPago.length,
        clientes: clientes.length,
        cobranzas: cobranzas.length,
        cobros: cobros.length,
        historialModalidad: historialModalidad.length,
        auditoria: auditoria.length,
      },
      datos: {
        modalidadesPago,
        clientes,
        cobranzas,
        cobros,
        historialModalidad,
        auditoria,
      },
    };

    await registrarAuditoria({
      usuario: sesion.usuario,
      accion: "LOGIN", // O agrega "EXPORTAR_BACKUP" en AccionAuditoria
      entidad: "SISTEMA",
      descripcion: `Respaldo completo descargado (${clientes.length} clientes, ${cobranzas.length} operaciones, ${cobros.length} cobros).`,
      req,
    });

    const jsonString = JSON.stringify(payload, null, 2);

    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="backup-finanpy-${ahoraPy}.json"`,
      },
    });
  } catch (error) {
    console.error("Error generando backup:", error);
    return NextResponse.json(
      { error: "No se pudo generar el archivo de respaldo." },
      { status: 500 }
    );
  }
}