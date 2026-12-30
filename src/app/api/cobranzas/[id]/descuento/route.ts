import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

const aplicarDescuentoSchema = z.object({
  descuento: z.coerce
    .number()
    .int()
    .positive("El descuento debe ser mayor a Gs. 0."),
  motivo: z
    .string()
    .trim()
    .max(200, "El motivo es demasiado largo.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : "")),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let sesion: { usuario: string };
  try {
    sesion = await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const cobranzaId = Number(id);

    if (!Number.isInteger(cobranzaId) || cobranzaId <= 0) {
      return NextResponse.json(
        { error: "ID de cobranza invalido." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = aplicarDescuentoSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos de descuento invalidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { descuento, motivo } = parsed.data;

    const fechaHoy = new Date().toLocaleDateString("es-PY", {
      timeZone: "America/Asuncion",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    const resultado = await prisma.$transaction(async (tx) => {
      const cobranza = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: {
          cliente: { select: { nombre: true } },
          cobros: { select: { monto: true } },
        },
      });

      if (!cobranza) {
        return { error: "La venta o credito no existe.", status: 404 as const };
      }

      const totalPagado = cobranza.cobros.reduce((acc, c) => acc + c.monto, 0);
      const nuevoPrecio = cobranza.precio - descuento;

      if (nuevoPrecio < totalPagado) {
        const maxDescuento = Math.max(0, cobranza.precio - totalPagado);
        return {
          error: `El descuento supera el saldo pendiente. El descuento maximo permitido es Gs. ${maxDescuento.toLocaleString("es-PY")}.`,
          status: 400 as const,
        };
      }

      const registroNota = `Descuento aplicado (${fechaHoy}): -Gs. ${descuento.toLocaleString("es-PY")} (Total anterior: Gs. ${cobranza.precio.toLocaleString("es-PY")})${motivo ? ` - Motivo: ${motivo}` : ""}`;

      const nuevaObservacion = cobranza.observacion
        ? `${cobranza.observacion} | ${registroNota}`
        : registroNota;

      const nuevoEstado = nuevoPrecio <= totalPagado ? "PAGADO" : "ACTIVO";

      const updated = await tx.cobranza.update({
        where: { id: cobranzaId },
        data: {
          precio: nuevoPrecio,
          estado: nuevoEstado,
          observacion: nuevaObservacion,
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "APLICAR_DESCUENTO",
        entidad: "COBRANZA",
        entidadId: cobranzaId,
        descripcion: `Descuento de -Gs. ${descuento.toLocaleString("es-PY")} aplicado a ${cobranza.cliente.nombre} (${cobranza.concepto}). Total paso de Gs. ${cobranza.precio.toLocaleString("es-PY")} a Gs. ${nuevoPrecio.toLocaleString("es-PY")}.`,
        detalle: {
          clienteNombre: cobranza.cliente.nombre,
          concepto: cobranza.concepto,
          precioAnterior: cobranza.precio,
          descuentoAplicado: descuento,
          precioNuevo: nuevoPrecio,
          motivo: motivo || null,
        },
        req,
        tx,
      });

      return { data: updated, status: 200 as const };
    });

    if ("error" in resultado) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status }
      );
    }

    return NextResponse.json(resultado.data);
  } catch (error) {
    console.error("Error aplicando descuento:", error);
    return NextResponse.json(
      { error: "No se pudo aplicar el descuento." },
      { status: 500 }
    );
  }
}