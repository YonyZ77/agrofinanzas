import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const sesion = await exigirSesion();
  if (sesion instanceof NextResponse) return sesion;

  const { id } = await context.params;
  const cobranzaId = Number(id);
  if (!Number.isInteger(cobranzaId) || cobranzaId <= 0) {
    return NextResponse.json(
      { error: "ID de cobranza inválido" },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const modalidadPagoId = Number(body?.modalidadPagoId);
  const motivo =
    typeof body?.motivo === "string" && body.motivo.trim()
      ? body.motivo.trim()
      : "Cambio de plan desde ficha de cliente";

  if (!Number.isInteger(modalidadPagoId) || modalidadPagoId <= 0) {
    return NextResponse.json(
      { error: "Modalidad de pago inválida" },
      { status: 400 }
    );
  }

  const usuarioNombre =
    (sesion as { usuario?: string; nombre?: string; email?: string })?.usuario ||
    (sesion as { nombre?: string })?.nombre ||
    (sesion as { email?: string })?.email ||
    "sistema";

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;

  try {
    const resultado = await prisma.$transaction(async (tx) => {
      const actual = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: { modalidadPago: true },
      });

      if (!actual) {
        return { error: "Cobranza no encontrada", status: 404 as const };
      }

      const nuevaModalidad = await tx.modalidadPago.findUnique({
        where: { id: modalidadPagoId },
      });

      if (!nuevaModalidad) {
        return { error: "Modalidad no encontrada", status: 404 as const };
      }

      if (actual.modalidadPagoId === modalidadPagoId) {
        return { data: actual, status: 200 as const };
      }

      await tx.historialModalidad.create({
        data: {
          cobranzaId: actual.id,
          modalidadAnteriorId: actual.modalidadPagoId,
          modalidadNuevaId: nuevaModalidad.id,
          motivo,
        },
      });

      const actualizada = await tx.cobranza.update({
        where: { id: actual.id },
        data: { modalidadPagoId: nuevaModalidad.id },
        include: { modalidadPago: true },
      });

      await tx.auditoria.create({
        data: {
          usuario: usuarioNombre,
          accion: "CAMBIO_MODALIDAD",
          entidad: "Cobranza",
          entidadId: actual.id,
          descripcion: `Plan cambiado de ${actual.modalidadPago.nombre} a ${nuevaModalidad.nombre}`,
          detalleJson: {
            modalidadAnteriorId: actual.modalidadPagoId,
            modalidadAnteriorNombre: actual.modalidadPago.nombre,
            modalidadNuevaId: nuevaModalidad.id,
            modalidadNuevaNombre: nuevaModalidad.nombre,
            motivo,
          },
          ip,
        },
      });

      return { data: actualizada, status: 200 as const };
    });

    if ("error" in resultado) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status }
      );
    }

    return NextResponse.json(resultado.data);
  } catch (err) {
    console.error("Error cambiando modalidad:", err);
    return NextResponse.json(
      { error: "No se pudo cambiar el plan de pago" },
      { status: 500 }
    );
  }
}