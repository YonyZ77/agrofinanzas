import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await exigirSesion();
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
        include: { cobros: { select: { monto: true } } },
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

      const totalPagadoActualizado =
        cobranza.cobros.reduce((acc, p) => acc + p.monto, 0) + monto;

      if (totalPagadoActualizado >= cobranza.precio && cobranza.estado !== "PAGADO") {
        await tx.cobranza.update({
          where: { id: cobranzaId },
          data: { estado: "PAGADO" },
        });
      }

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