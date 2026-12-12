import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { parseFechaMediodiaUtc } from "@/lib/formatters";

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

    const productoNuevo = String(body?.productoNuevo ?? "").trim();
    const precioAdicional = Math.round(Number(body?.precioAdicional ?? 0));
    const costoAdicional =
      body?.costoAdicional !== null &&
      body?.costoAdicional !== undefined &&
      String(body.costoAdicional).trim() !== ""
        ? Math.round(Number(body.costoAdicional))
        : null;
    const entregaAdicional = Math.max(
      0,
      Math.round(Number(body?.entregaAdicional ?? 0))
    );
    const nuevasCuotasRestantes = Math.max(
      1,
      Math.round(Number(body?.nuevasCuotasRestantes ?? 1))
    );
    const modalidadPagoId =
      body?.modalidadPagoId !== undefined && body?.modalidadPagoId !== ""
        ? Number(body.modalidadPagoId)
        : null;
    const fechaInicioNueva = parseFechaMediodiaUtc(body?.fechaInicio);

    if (!productoNuevo) {
      return NextResponse.json(
        { error: "Debes ingresar el nombre del nuevo producto a sumar." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(precioAdicional) || precioAdicional <= 0) {
      return NextResponse.json(
        { error: "El precio del producto adicional debe ser mayor a Gs. 0." },
        { status: 400 }
      );
    }

    if (
      costoAdicional !== null &&
      (!Number.isFinite(costoAdicional) || costoAdicional < 0)
    ) {
      return NextResponse.json(
        { error: "El costo adicional es invalido." },
        { status: 400 }
      );
    }

    const actual = await prisma.cobranza.findUnique({
      where: { id: cobranzaId },
      include: {
        cliente: { select: { id: true, nombre: true } },
        modalidadPago: true,
        cobros: { select: { monto: true } },
      },
    });

    if (!actual) {
      return NextResponse.json(
        { error: "La cobranza no existe." },
        { status: 404 }
      );
    }

    const pagadoPrevio = actual.cobros.reduce((acc, c) => acc + c.monto, 0);
    const saldoPrevio = Math.max(0, actual.precio - pagadoPrevio);

    if (entregaAdicional > saldoPrevio + precioAdicional) {
      return NextResponse.json(
        { error: "La entrega no puede superar el nuevo saldo total." },
        { status: 400 }
      );
    }

    const nuevoConcepto = `${actual.concepto} + ${productoNuevo}`;
    const nuevoPrecioTotal = actual.precio + precioAdicional;

    let nuevoCostoTotal = actual.costo;
    if (costoAdicional !== null) {
      nuevoCostoTotal = (actual.costo ?? 0) + costoAdicional;
    }

    const totalPagadoFinal = pagadoPrevio + entregaAdicional;
    const nuevoSaldoFinal = Math.max(0, nuevoPrecioTotal - totalPagadoFinal);

    const cuotaNuevaAcordada =
      nuevoSaldoFinal > 0
        ? Math.ceil(nuevoSaldoFinal / nuevasCuotasRestantes)
        : 0;

    // Guardar exactamente las cuotas restantes acordadas para saldar la deuda
    const nuevaCantidadPagos =
      nuevoSaldoFinal > 0 ? nuevasCuotasRestantes : 1;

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

    const notaAmpliacion = `Ampliacion (${fechaHoy}): +${productoNuevo} (Gs. ${precioAdicional.toLocaleString("es-PY")}). Saldo unificado: Gs. ${nuevoSaldoFinal.toLocaleString("es-PY")} en ${nuevasCuotasRestantes} cuotas de ~Gs. ${cuotaNuevaAcordada.toLocaleString("es-PY")}`;

    const nuevaObservacion = actual.observacion
      ? `${actual.observacion} | ${notaAmpliacion}`
      : notaAmpliacion;

    const nuevoEstado = nuevoSaldoFinal === 0 ? "PAGADO" : "ACTIVO";

    const resultado = await prisma.$transaction(async (tx) => {
      let cobroEntregaId: number | null = null;

      if (entregaAdicional > 0) {
        const cobroCreado = await tx.cobro.create({
          data: {
            cobranzaId,
            monto: entregaAdicional,
            cargoExtra: 0,
            fechaCobro: new Date(),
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
        descripcion: `Ampliacion de credito para ${actual.cliente.nombre}: se sumo "${productoNuevo}" (+Gs. ${precioAdicional.toLocaleString("es-PY")}) a "${actual.concepto}". Nuevo saldo: Gs. ${nuevoSaldoFinal.toLocaleString("es-PY")} en ${nuevasCuotasRestantes} cuotas.`,
        detalle: {
          clienteId: actual.cliente.id,
          clienteNombre: actual.cliente.nombre,
          conceptoAnterior: actual.concepto,
          productoAgregado: productoNuevo,
          precioAnterior: actual.precio,
          costoAnterior: actual.costo,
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
  } catch (error) {
    console.error("Error ampliando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo sumar el producto a la deuda." },
      { status: 500 }
    );
  }
}