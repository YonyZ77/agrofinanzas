import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

function strOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

export async function POST(req: NextRequest) {
  let sesion: { usuario: string };
  try {
    sesion = await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();

    const clienteId = Number(body?.clienteId);
    const modalidadPagoId =
      body?.modalidadPagoId !== undefined &&
      body?.modalidadPagoId !== null &&
      body?.modalidadPagoId !== ""
        ? Number(body.modalidadPagoId)
        : 4;
    const categoria = strOrNull(body?.categoria);
    const concepto = String(body?.concepto ?? "").trim();
    const proveedor = strOrNull(body?.proveedor);
    const facturaNumero = strOrNull(body?.facturaNumero);
    const cobrador = strOrNull(body?.cobrador);

    const precio = Math.round(Number(body?.precio ?? 0));
    const costo =
      body?.costo !== null && body?.costo !== undefined && body?.costo !== ""
        ? Math.round(Number(body.costo))
        : null;
    const costoInstalacion = Math.max(0, Math.round(Number(body?.costoInstalacion ?? 0)));
    const costoFlete = Math.max(0, Math.round(Number(body?.costoFlete ?? 0)));
    const interesMora = Math.max(0, Math.round(Number(body?.interesMora ?? 0)));

    // Si viene ganancia explícita la guarda; si no, la calcula cuando existe costo
    const ganancia =
      body?.ganancia !== null && body?.ganancia !== undefined && body?.ganancia !== ""
        ? Math.round(Number(body.ganancia))
        : costo !== null
        ? precio - (costo + costoInstalacion + costoFlete)
        : null;

    const cantidadPagos = Math.max(1, Math.round(Number(body?.cantidadPagos ?? 1)));
    const entregaInicial = Math.max(0, Math.round(Number(body?.entregaInicial ?? 0)));
    const observacion = strOrNull(body?.observacion);

    const fechaCompra = body?.fechaCompra
      ? new Date(`${body.fechaCompra}T12:00:00.000Z`)
      : new Date();
    const fechaInicio = body?.fechaInicio
      ? new Date(`${body.fechaInicio}T12:00:00.000Z`)
      : fechaCompra;

    if (!Number.isInteger(clienteId) || clienteId <= 0) {
      return NextResponse.json({ error: "Cliente invalido" }, { status: 400 });
    }
    if (!Number.isInteger(modalidadPagoId) || modalidadPagoId < 0) {
      return NextResponse.json({ error: "Modalidad de pago invalida" }, { status: 400 });
    }
    if (!concepto) {
      return NextResponse.json(
        { error: "El concepto o producto es obligatorio" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      return NextResponse.json(
        { error: "El precio debe ser mayor a 0" },
        { status: 400 }
      );
    }
    if (entregaInicial > precio) {
      return NextResponse.json(
        { error: "La entrega inicial no puede superar el precio total" },
        { status: 400 }
      );
    }

    const estadoInicial = entregaInicial >= precio ? "PAGADO" : "ACTIVO";

    const nuevaCobranza = await prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({
        where: { id: clienteId },
        select: { nombre: true },
      });

      const cobranza = await tx.cobranza.create({
        data: {
          clienteId,
          modalidadPagoId,
          categoria,
          concepto,
          proveedor,
          facturaNumero,
          cobrador,
          precio,
          costo,
          costoInstalacion,
          costoFlete,
          ganancia,
          interesMora,
          cantidadPagos,
          fechaCompra,
          fechaInicio,
          observacion,
          estado: estadoInicial,
        },
      });

      if (entregaInicial > 0) {
        await tx.cobro.create({
          data: {
            cobranzaId: cobranza.id,
            monto: entregaInicial,
            cargoExtra: 0,
            fechaCobro: fechaCompra,
            observacion: "Entrega inicial",
          },
        });
      }

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "CREAR_VENTA",
        entidad: "COBRANZA",
        entidadId: cobranza.id,
        descripcion: `Venta registrada a ${cliente?.nombre || `Cliente #${clienteId}`}: "${concepto}" por Gs. ${precio.toLocaleString("es-PY")} (${cantidadPagos} cuotas, entrega: Gs. ${entregaInicial.toLocaleString("es-PY")}).`,
        detalle: {
          clienteId,
          clienteNombre: cliente?.nombre,
          categoria,
          concepto,
          proveedor,
          facturaNumero,
          cobrador,
          precio,
          costo,
          costoInstalacion,
          costoFlete,
          ganancia,
          interesMora,
          cantidadPagos,
          entregaInicial,
          estadoInicial,
        },
        req,
        tx,
      });

      return cobranza;
    });

    return NextResponse.json(nuevaCobranza, { status: 201 });
  } catch (error) {
    console.error("Error creando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo registrar la venta o credito" },
      { status: 500 }
    );
  }
}