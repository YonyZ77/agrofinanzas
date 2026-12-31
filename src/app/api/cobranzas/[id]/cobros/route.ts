import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { parseFechaMediodiaUtc } from "@/lib/formatters";
import { registrarCobroSchema } from "@/lib/validations/cobranza.schema";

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
        { error: "ID de cobranza invalido" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = registrarCobroSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos de cobro invalidos";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
      monto,
      cargoExtra,
      cobrador: cobradorInput,
      observacion,
      fechaCobro: fechaCobroRaw,
    } = parsed.data;

    const cobrador = cobradorInput ?? sesion.usuario;

    const fechaCobro = fechaCobroRaw
      ? parseFechaMediodiaUtc(fechaCobroRaw)
      : new Date();

    if (!fechaCobro) {
      return NextResponse.json(
        { error: "La fecha de cobro no es valida" },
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

      const totalPagadoAnterior = cobranza.cobros.reduce(
        (acc, p) => acc + p.monto,
        0
      );
      const saldoAnterior = Math.max(0, cobranza.precio - totalPagadoAnterior);

      if (cobranza.estado === "PAGADO" || saldoAnterior <= 0) {
        throw new Error("COBRANZA_YA_PAGADA");
      }

      if (monto > saldoAnterior) {
        const err = new Error("SOBREPAGO") as Error & { saldoDisponible?: number };
        err.saldoDisponible = saldoAnterior;
        throw err;
      }

      const cobro = await tx.cobro.create({
        data: {
          cobranzaId,
          monto,
          cargoExtra,
          fechaCobro,
          cobrador,
          observacion,
        },
      });

      const totalPagadoActualizado = totalPagadoAnterior + monto;
      const saldoRestante = Math.max(
        0,
        cobranza.precio - totalPagadoActualizado
      );

      if (
        totalPagadoActualizado >= cobranza.precio &&
        cobranza.estado !== "PAGADO"
      ) {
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
        descripcion: `Cobro de Gs. ${monto.toLocaleString("es-PY")} registrado a ${cobranza.cliente.nombre} (${cobranza.concepto}) por ${cobrador}. Saldo restante: Gs. ${saldoRestante.toLocaleString("es-PY")}.`,
        detalle: {
          cobranzaId,
          clienteNombre: cobranza.cliente.nombre,
          concepto: cobranza.concepto,
          montoAbonado: monto,
          cargoExtra,
          cobrador,
          observacion,
          saldoRestante,
        },
        req,
        tx,
      });

      return cobro;
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "COBRANZA_NO_ENCONTRADA") {
        return NextResponse.json(
          { error: "La cobranza especificada no existe" },
          { status: 404 }
        );
      }
      if (error.message === "COBRANZA_YA_PAGADA") {
        return NextResponse.json(
          { error: "Esta cobranza ya se encuentra totalmente pagada." },
          { status: 409 }
        );
      }
      if (error.message === "SOBREPAGO") {
        const saldo =
          (error as Error & { saldoDisponible?: number }).saldoDisponible ?? 0;
        return NextResponse.json(
          {
            error: `El monto supera el saldo pendiente (Gs. ${saldo.toLocaleString("es-PY")}).`,
          },
          { status: 409 }
        );
      }
    }
    console.error("Error registrando cobro:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el cobro" },
      { status: 500 }
    );
  }
}