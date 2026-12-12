import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

function parseFechaMediodiaUtc(fechaStr?: string | null): Date | null {
  if (!fechaStr) return null;
  const limpia = String(fechaStr).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpia)) return null;
  const parsed = new Date(`${limpia}T12:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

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
    const cobroId = Number(id);
    if (!Number.isInteger(cobroId) || cobroId <= 0) {
      return NextResponse.json(
        { error: "ID de cobro invalido." },
        { status: 400 }
      );
    }

    const body = await req.json();

    const actual = await prisma.cobro.findUnique({
      where: { id: cobroId },
      include: {
        cobranza: {
          include: {
            cliente: { select: { id: true, nombre: true } },
            cobros: { select: { id: true, monto: true } },
          },
        },
      },
    });

    if (!actual) {
      return NextResponse.json(
        { error: "El cobro especificado no existe." },
        { status: 404 }
      );
    }

    const monto = Math.round(Number(body?.monto ?? 0));
    if (!Number.isFinite(monto) || monto <= 0) {
      return NextResponse.json(
        { error: "El monto abonado debe ser mayor a Gs. 0." },
        { status: 400 }
      );
    }

    const cargoExtra = Math.max(
      0,
      Math.round(Number(body?.cargoExtra ?? actual.cargoExtra))
    );
    const fechaCobro =
      parseFechaMediodiaUtc(body?.fechaCobro) ?? actual.fechaCobro;
    const observacion =
      body?.observacion !== undefined
        ? String(body.observacion).trim() || null
        : actual.observacion;

    const cambios: string[] = [];
    if (actual.monto !== monto) {
      cambios.push(
        `Monto: Gs. ${actual.monto.toLocaleString("es-PY")} -> Gs. ${monto.toLocaleString("es-PY")}`
      );
    }
    if (actual.cargoExtra !== cargoExtra) {
      cambios.push(
        `Cargo extra: Gs. ${actual.cargoExtra.toLocaleString("es-PY")} -> Gs. ${cargoExtra.toLocaleString("es-PY")}`
      );
    }
    const fechaAntIso = actual.fechaCobro.toISOString().slice(0, 10);
    const fechaNuevaIso = fechaCobro.toISOString().slice(0, 10);
    if (fechaAntIso !== fechaNuevaIso) {
      cambios.push(`Fecha: ${fechaAntIso} -> ${fechaNuevaIso}`);
    }
    if ((actual.observacion ?? null) !== observacion) {
      cambios.push("Observacion actualizada");
    }

    if (cambios.length === 0) {
      return NextResponse.json({ cobro: actual, sinCambios: true });
    }

    // Recalcular el total pagado de la cobranza con el nuevo monto
    const otrosCobrosTotal = actual.cobranza.cobros
      .filter((c) => c.id !== cobroId)
      .reduce((acc, c) => acc + c.monto, 0);
    const nuevoTotalPagado = otrosCobrosTotal + monto;
    const nuevoSaldoRestante = Math.max(
      0,
      actual.cobranza.precio - nuevoTotalPagado
    );
    const nuevoEstadoCobranza =
      nuevoTotalPagado >= actual.cobranza.precio ? "PAGADO" : "ACTIVO";

    const actualizado = await prisma.$transaction(async (tx) => {
      const updatedCobro = await tx.cobro.update({
        where: { id: cobroId },
        data: {
          monto,
          cargoExtra,
          fechaCobro,
          observacion,
        },
      });

      if (actual.cobranza.estado !== nuevoEstadoCobranza) {
        await tx.cobranza.update({
          where: { id: actual.cobranzaId },
          data: { estado: nuevoEstadoCobranza },
        });
      }

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "EDITAR_COBRO",
        entidad: "COBRO",
        entidadId: cobroId,
        descripcion: `Cobro editado de ${actual.cobranza.cliente.nombre} (${actual.cobranza.concepto}): ${cambios.join(" | ")}. Nuevo saldo: Gs. ${nuevoSaldoRestante.toLocaleString("es-PY")}.`,
        detalle: {
          cobroId,
          cobranzaId: actual.cobranzaId,
          clienteId: actual.cobranza.cliente.id,
          clienteNombre: actual.cobranza.cliente.nombre,
          concepto: actual.cobranza.concepto,
          antes: {
            monto: actual.monto,
            cargoExtra: actual.cargoExtra,
            fechaCobro: fechaAntIso,
            observacion: actual.observacion,
          },
          despues: {
            monto,
            cargoExtra,
            fechaCobro: fechaNuevaIso,
            observacion,
          },
          nuevoSaldoRestante,
        },
        req,
        tx,
      });

      return updatedCobro;
    });

    return NextResponse.json({ cobro: actualizado });
  } catch (error) {
    console.error("Error editando cobro:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el cobro." },
      { status: 500 }
    );
  }
}