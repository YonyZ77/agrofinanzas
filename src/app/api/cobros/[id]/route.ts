import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { registrarCobroSchema } from "@/lib/validations/cobranza.schema";
import { hoyIsoParaguay, parseFechaMediodiaUtc } from "@/lib/formatters";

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
    const parsed = registrarCobroSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos del cobro invalidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { monto, cargoExtra: cargoExtraInput, fechaCobro: fechaCobroRaw } =
      parsed.data;
    const tieneCargoExtra = body?.cargoExtra !== undefined;
    const tieneCobrador = body?.cobrador !== undefined;
    const tieneObservacion = body?.observacion !== undefined;

    const resultado = await prisma.$transaction(async (tx) => {
      const actual = await tx.cobro.findUnique({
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
        throw new Error("COBRO_NO_ENCONTRADO");
      }

      const cargoExtra = tieneCargoExtra ? cargoExtraInput : actual.cargoExtra;
      const fechaCobro =
        parseFechaMediodiaUtc(fechaCobroRaw) ?? actual.fechaCobro;
      const cobrador = tieneCobrador ? parsed.data.cobrador : actual.cobrador;
      const observacion = tieneObservacion
        ? parsed.data.observacion
        : actual.observacion;

      const otrosCobrosTotal = actual.cobranza.cobros
        .filter((c) => c.id !== cobroId)
        .reduce((acc, c) => acc + c.monto, 0);
      const maxPermitido = Math.max(
        0,
        actual.cobranza.precio - otrosCobrosTotal
      );

      if (monto > maxPermitido) {
        const err = new Error("SOBREPAGO") as Error & { maxPermitido?: number };
        err.maxPermitido = maxPermitido;
        throw err;
      }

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
      const fechaAntIso = hoyIsoParaguay(actual.fechaCobro);
      const fechaNuevaIso = hoyIsoParaguay(fechaCobro);
      if (fechaAntIso !== fechaNuevaIso) {
        cambios.push(`Fecha: ${fechaAntIso} -> ${fechaNuevaIso}`);
      }
      if ((actual.cobrador ?? null) !== (cobrador ?? null)) {
        cambios.push(
          `Cobrador: ${actual.cobrador || "(vacío)"} -> ${cobrador || "(vacío)"}`
        );
      }
      if ((actual.observacion ?? null) !== (observacion ?? null)) {
        cambios.push("Observacion actualizada");
      }

      if (cambios.length === 0) {
        return { cobro: actual, sinCambios: true };
      }

      const nuevoTotalPagado = otrosCobrosTotal + monto;
      const nuevoSaldoRestante = Math.max(
        0,
        actual.cobranza.precio - nuevoTotalPagado
      );
      const nuevoEstadoCobranza =
        nuevoTotalPagado >= actual.cobranza.precio ? "PAGADO" : "ACTIVO";

      const updatedCobro = await tx.cobro.update({
        where: { id: cobroId },
        data: {
          monto,
          cargoExtra,
          fechaCobro,
          cobrador,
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
            cobrador: actual.cobrador,
            observacion: actual.observacion,
          },
          despues: {
            monto,
            cargoExtra,
            fechaCobro: fechaNuevaIso,
            cobrador,
            observacion,
          },
          nuevoSaldoRestante,
        },
        req,
        tx,
      });

      return { cobro: updatedCobro, sinCambios: false };
    });

    return NextResponse.json(resultado);
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "COBRO_NO_ENCONTRADO") {
        return NextResponse.json(
          { error: "El cobro especificado no existe." },
          { status: 404 }
        );
      }
      if (error.message === "SOBREPAGO") {
        const maxPermitido =
          (error as Error & { maxPermitido?: number }).maxPermitido ?? 0;
        return NextResponse.json(
          {
            error: `El monto supera el máximo permitido para esta deuda (Gs. ${maxPermitido.toLocaleString("es-PY")}).`,
          },
          { status: 409 }
        );
      }
    }
    console.error("Error editando cobro:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el cobro." },
      { status: 500 }
    );
  }
}