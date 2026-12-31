import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { parseFechaMediodiaUtc } from "@/lib/formatters";
import { ampliarCobranzaSchema } from "@/lib/validations/cobranza.schema";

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
    const parsed = ampliarCobranzaSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos de ampliacion invalidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
      productoNuevo,
      precioAdicional,
      costoAdicional,
      entregaAdicional,
      nuevasCuotasRestantes,
      modalidadPagoId,
      fechaInicio: fechaInicioRaw,
      cobrador,
    } = parsed.data;

    const fechaInicioNueva = parseFechaMediodiaUtc(fechaInicioRaw);

    const resultado = await prisma.$transaction(async (tx) => {
      const actual = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: {
          cliente: { select: { id: true, nombre: true } },
          modalidadPago: true,
          cobros: { select: { monto: true } },
        },
      });

      if (!actual) {
        throw new Error("COBRANZA_NO_ENCONTRADA");
      }

      const pagadoPrevio = actual.cobros.reduce((acc, c) => acc + c.monto, 0);
      const saldoPrevio = Math.max(0, actual.precio - pagadoPrevio);

      if (entregaAdicional > saldoPrevio + precioAdicional) {
        throw new Error("ENTREGA_SUPERA_SALDO");
      }

      const nuevoConcepto = `${actual.concepto} + ${productoNuevo}`;
      const nuevoPrecioTotal = actual.precio + precioAdicional;

      // Solo suma costo si el costo anterior ya existía (evita falsos márgenes cuando costo === null)
      const nuevoCostoTotal =
        actual.costo !== null && costoAdicional !== null
          ? actual.costo + costoAdicional
          : actual.costo === null
          ? null
          : actual.costo;

      const totalPagadoFinal = pagadoPrevio + entregaAdicional;
      const nuevoSaldoFinal = Math.max(0, nuevoPrecioTotal - totalPagadoFinal);

      const cuotaNuevaAcordada =
        nuevoSaldoFinal > 0
          ? Math.ceil(nuevoSaldoFinal / nuevasCuotasRestantes)
          : 0;

      // Preserva cuotas acordadas o deja 1 si se saldó por completo con la entrega
      const nuevaCantidadPagos =
        nuevoSaldoFinal > 0 ? nuevasCuotasRestantes : actual.cantidadPagos;

      const modalidadFinalId =
        modalidadPagoId && Number.isInteger(modalidadPagoId)
          ? modalidadPagoId
          : actual.modalidadPagoId;

      const fechaHoy = new Date().toLocaleDateString("es-PY", {
        timeZone: "America/Asuncion",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      const cobradorFinal =
        cobrador && cobrador.trim() ? cobrador.trim() : sesion.usuario;

      const notaAmpliacion = `Ampliacion (${fechaHoy}): +${productoNuevo} (Gs. ${precioAdicional.toLocaleString("es-PY")}) - Vendido por: ${cobradorFinal}. Saldo unificado: Gs. ${nuevoSaldoFinal.toLocaleString("es-PY")} en ${nuevasCuotasRestantes} cuotas de ~Gs. ${cuotaNuevaAcordada.toLocaleString("es-PY")}`;

      const nuevaObservacion = actual.observacion
        ? `${actual.observacion} | ${notaAmpliacion}`
        : notaAmpliacion;

      const nuevoEstado = nuevoSaldoFinal === 0 ? "PAGADO" : "ACTIVO";

      let cobroEntregaId: number | null = null;

      if (entregaAdicional > 0) {
        const cobroCreado = await tx.cobro.create({
          data: {
            cobranzaId,
            monto: entregaAdicional,
            cargoExtra: 0,
            fechaCobro: new Date(),
            cobrador: cobradorFinal,
            observacion: `Entrega por ampliacion: ${productoNuevo}`,
          },
        });
        cobroEntregaId = cobroCreado.id;
      }

      if (modalidadFinalId !== actual.modalidadPagoId) {
        await tx.historialModalidad.create({
          data: {
            cobranzaId,
            modalidadAnteriorId: actual.modalidadPagoId,
            modalidadNuevaId: modalidadFinalId,
            motivo: `Refinanciacion por agregado de ${productoNuevo}`,
          },
        });
      }

      const updated = await tx.cobranza.update({
        where: { id: cobranzaId },
        data: {
          concepto: nuevoConcepto,
          precio: nuevoPrecioTotal,
          costo: nuevoCostoTotal,
          cantidadPagos: nuevaCantidadPagos,
          modalidadPagoId: modalidadFinalId,
          fechaInicio: fechaInicioNueva ?? actual.fechaInicio,
          observacion: nuevaObservacion,
          estado: nuevoEstado,
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "AMPLIAR_COBRANZA",
        entidad: "COBRANZA",
        entidadId: cobranzaId,
        descripcion: `Ampliacion de credito para ${actual.cliente.nombre}: se sumo "${productoNuevo}" (+Gs. ${precioAdicional.toLocaleString("es-PY")}) a "${actual.concepto}" por ${cobradorFinal}. Nuevo saldo: Gs. ${nuevoSaldoFinal.toLocaleString("es-PY")} en ${nuevasCuotasRestantes} cuotas.`,
        detalle: {
          clienteId: actual.cliente.id,
          clienteNombre: actual.cliente.nombre,
          conceptoAnterior: actual.concepto,
          productoAgregado: productoNuevo,
          cobrador: cobradorFinal,
          precioAnterior: actual.precio,
          costoAnterior: actual.costo,
          costoAdicional,
          cantidadPagosAnterior: actual.cantidadPagos,
          modalidadAnteriorId: actual.modalidadPagoId,
          fechaInicioAnterior: actual.fechaInicio.toISOString(),
          observacionAnterior: actual.observacion,
          cobroEntregaId,
          revertido: false,
          precioAdicional,
          nuevoPrecioTotal,
          pagadoPrevio,
          entregaAdicional,
          nuevoSaldoFinal,
          nuevasCuotasRestantes,
          cuotaNuevaAcordada,
          fechaInicio: (fechaInicioNueva ?? actual.fechaInicio)
            .toISOString()
            .slice(0, 10),
        },
        req,
        tx,
      });

      return updated;
    });

    return NextResponse.json({ cobranza: resultado });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "COBRANZA_NO_ENCONTRADA") {
        return NextResponse.json(
          { error: "La cobranza no existe." },
          { status: 404 }
        );
      }
      if (error.message === "ENTREGA_SUPERA_SALDO") {
        return NextResponse.json(
          { error: "La entrega no puede superar el nuevo saldo total." },
          { status: 400 }
        );
      }
    }
    console.error("Error ampliando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo sumar el producto a la deuda." },
      { status: 500 }
    );
  }
}