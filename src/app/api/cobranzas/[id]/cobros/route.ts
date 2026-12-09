import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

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
      return NextResponse.json({ error: "ID de cobranza invalido" }, { status: 400 });
    }

    const body = await req.json();
    const monto = Math.round(Number(body?.monto ?? 0));
    const cargoExtra = Math.max(0, Math.round(Number(body?.cargoExtra ?? 0)));
    const observacion = body?.observacion ? String(body.observacion).trim() : null;
    const fechaCobro = body?.fechaCobro
      ? new Date(`${body.fechaCobro}T12:00:00.000Z`)
      : new Date();

    if (!Number.isFinite(monto) || monto <= 0) {
      return NextResponse.json(
        { error: "El monto a cobrar debe ser mayor a Gs. 0" },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const cobranza = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: {
          cliente: { select: { nombre: true } },
          cobros: { select: { monto: true } },
        },
      });

      if (!cobranza) {
        throw new Error("COBRANZA_NO_ENCONTRADA");
      }

      const cobro = await tx.cobro.create({
        data: {
          cobranzaId,
          monto,
          cargoExtra,
          fechaCobro,
          observacion,
        },
      });

      const totalPagadoAnterior = cobranza.cobros.reduce((acc, p) => acc + p.monto, 0);
      const totalPagadoActualizado = totalPagadoAnterior + monto;
      const saldoRestante = Math.max(0, cobranza.precio - totalPagadoActualizado);

      if (totalPagadoActualizado >= cobranza.precio && cobranza.estado !== "PAGADO") {
        await tx.cobranza.update({
          where: { id: cobranzaId },
          data: { estado: "PAGADO" },
        });
      }

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "REGISTRAR_COBRO",
        entidad: "COBRO",
        entidadId: cobro.id,
        descripcion: `Cobro de Gs. ${monto.toLocaleString("es-PY")} registrado a ${cobranza.cliente.nombre} (${cobranza.concepto}). Saldo restante: Gs. ${saldoRestante.toLocaleString("es-PY")}.`,
        detalle: {
          cobranzaId,
          clienteNombre: cobranza.cliente.nombre,
          concepto: cobranza.concepto,
          montoAbonado: monto,
          cargoExtra,
          saldoRestante,
        },
        req,
        tx,
      });

      return cobro;
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error: any) {
    if (error?.message === "COBRANZA_NO_ENCONTRADA") {
      return NextResponse.json(
        { error: "La cobranza especificada no existe" },
        { status: 404 }
      );
    }
    console.error("Error registrando cobro:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el cobro" },
      { status: 500 }
    );
  }
}