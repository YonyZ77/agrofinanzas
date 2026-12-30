import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

const cambiarModalidadSchema = z.object({
  modalidadPagoId: z.coerce
    .number()
    .int()
    .positive("Modalidad de pago inválida"),
  motivo: z
    .string()
    .trim()
    .max(200, "El motivo es demasiado largo")
    .optional()
    .nullable()
    .transform((v) =>
      v && v.length > 0 ? v : "Cambio de plan desde ficha de cliente"
    ),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let sesion: { usuario?: string; nombre?: string; email?: string };
  try {
    const res = await exigirSesion();
    if (res instanceof NextResponse) return res;
    sesion = res as { usuario?: string; nombre?: string; email?: string };
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const cobranzaId = Number(id);
  if (!Number.isInteger(cobranzaId) || cobranzaId <= 0) {
    return NextResponse.json(
      { error: "ID de cobranza inválido" },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = cambiarModalidadSchema.safeParse(body);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message || "Modalidad de pago inválida";
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  const { modalidadPagoId, motivo } = parsed.data;
  const usuarioNombre =
    sesion?.usuario || sesion?.nombre || sesion?.email || "sistema";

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

      await registrarAuditoria({
        usuario: usuarioNombre,
        accion: "CAMBIAR_MODALIDAD",
        entidad: "COBRANZA",
        entidadId: actual.id,
        descripcion: `Plan cambiado de ${actual.modalidadPago.nombre} a ${nuevaModalidad.nombre}`,
        detalle: {
          modalidadAnteriorId: actual.modalidadPagoId,
          modalidadAnteriorNombre: actual.modalidadPago.nombre,
          modalidadNuevaId: nuevaModalidad.id,
          modalidadNuevaNombre: nuevaModalidad.nombre,
          motivo,
        },
        req,
        tx,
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