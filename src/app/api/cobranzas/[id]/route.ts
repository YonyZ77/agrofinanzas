import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { hoyIsoParaguay, parseFechaMediodiaUtc } from "@/lib/formatters";

const editarCobranzaSchema = z.object({
  concepto: z
    .string()
    .trim()
    .min(1, "El concepto o producto es obligatorio.")
    .max(180, "El concepto es demasiado largo.")
    .optional(),
  precio: z.coerce
    .number()
    .int()
    .positive("El precio debe ser mayor a Gs. 0."),
  costo: z
    .union([
      z.coerce.number().int().nonnegative("El costo ingresado es invalido."),
      z.literal(""),
      z.null(),
    ])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === "" || val === null || Number.isNaN(val)) return null;
      return Math.round(Number(val));
    }),
  cantidadPagos: z.coerce
    .number()
    .int()
    .min(1, "Minimo 1 cuota.")
    .max(120, "Maximo 120 cuotas.")
    .optional(),
  fechaCompra: z.string().optional().nullable(),
  observacion: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const trimmed = val.trim();
      return trimmed ? trimmed : null;
    }),
});

export async function PATCH(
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
    const parsed = editarCobranzaSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos de la venta invalidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
      concepto: conceptoInput,
      precio,
      costo: costoInput,
      cantidadPagos: cantidadPagosInput,
      fechaCompra: fechaCompraRaw,
      observacion: observacionInput,
    } = parsed.data;

    const resultado = await prisma.$transaction(async (tx) => {
      const actual = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: {
          cliente: { select: { id: true, nombre: true } },
          cobros: { select: { monto: true } },
        },
      });

      if (!actual) {
        return { error: "La venta o credito no existe.", status: 404 as const };
      }

      const concepto = conceptoInput ?? actual.concepto;
      const totalPagado = actual.cobros.reduce((acc, c) => acc + c.monto, 0);

      if (precio < totalPagado) {
        return {
          error: `El precio (Gs. ${precio.toLocaleString("es-PY")}) no puede ser menor al total ya pagado (Gs. ${totalPagado.toLocaleString("es-PY")}).`,
          status: 400 as const,
        };
      }

      const costo = costoInput === undefined ? actual.costo : costoInput;
      const cantidadPagos = cantidadPagosInput ?? actual.cantidadPagos;
      const fechaCompra =
        parseFechaMediodiaUtc(fechaCompraRaw) ?? actual.fechaCompra;
      const observacion =
        observacionInput === undefined ? actual.observacion : observacionInput;

      const nuevoEstado = totalPagado >= precio ? "PAGADO" : "ACTIVO";

      const cambios: string[] = [];
      if (actual.concepto !== concepto) {
        cambios.push(`Producto: "${actual.concepto}" -> "${concepto}"`);
      }
      if (actual.precio !== precio) {
        cambios.push(
          `Precio: Gs. ${actual.precio.toLocaleString("es-PY")} -> Gs. ${precio.toLocaleString("es-PY")}`
        );
      }
      if ((actual.costo ?? null) !== costo) {
        cambios.push(
          `Costo: ${
            actual.costo !== null
              ? `Gs. ${actual.costo.toLocaleString("es-PY")}`
              : "Sin costo"
          } -> ${
            costo !== null
              ? `Gs. ${costo.toLocaleString("es-PY")}`
              : "Sin costo"
          }`
        );
      }
      if (actual.cantidadPagos !== cantidadPagos) {
        cambios.push(`Cuotas: ${actual.cantidadPagos} -> ${cantidadPagos}`);
      }
      const fechaAntIso = hoyIsoParaguay(actual.fechaCompra);
      const fechaNuevaIso = hoyIsoParaguay(fechaCompra);
      if (fechaAntIso !== fechaNuevaIso) {
        cambios.push(`Fecha compra: ${fechaAntIso} -> ${fechaNuevaIso}`);
      }
      if ((actual.observacion ?? null) !== observacion) {
        cambios.push("Observacion actualizada");
      }

      if (cambios.length === 0) {
        return { data: { cobranza: actual, sinCambios: true }, status: 200 as const };
      }

      const updated = await tx.cobranza.update({
        where: { id: cobranzaId },
        data: {
          concepto,
          precio,
          costo,
          cantidadPagos,
          fechaCompra,
          observacion,
          estado: nuevoEstado,
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "EDITAR_COBRANZA",
        entidad: "COBRANZA",
        entidadId: cobranzaId,
        descripcion: `Venta editada de ${actual.cliente.nombre} ("${concepto}"): ${cambios.join(" | ")}.`,
        detalle: {
          clienteId: actual.cliente.id,
          clienteNombre: actual.cliente.nombre,
          antes: {
            concepto: actual.concepto,
            precio: actual.precio,
            costo: actual.costo,
            cantidadPagos: actual.cantidadPagos,
            fechaCompra: fechaAntIso,
            observacion: actual.observacion,
            estado: actual.estado,
          },
          despues: {
            concepto,
            precio,
            costo,
            cantidadPagos,
            fechaCompra: fechaNuevaIso,
            observacion,
            estado: nuevoEstado,
          },
        },
        req,
        tx,
      });

      return { data: { cobranza: updated }, status: 200 as const };
    });

    if ("error" in resultado) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status }
      );
    }

    return NextResponse.json(resultado.data);
  } catch (error) {
    console.error("Error editando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la venta o credito." },
      { status: 500 }
    );
  }
}