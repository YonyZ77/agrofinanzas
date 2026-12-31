import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { parseFechaMediodiaUtc } from "@/lib/formatters";
import { crearCobranzaSchema } from "@/lib/validations/cobranza.schema";

export async function POST(req: NextRequest) {
  let sesion: { usuario: string };
  try {
    sesion = await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = crearCobranzaSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos de venta invalidos";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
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
      ganancia: gananciaInput,
      interesMora,
      cantidadPagos,
      entregaInicial,
      observacion,
      fechaCompra: fechaCompraRaw,
      fechaInicio: fechaInicioRaw,
    } = parsed.data;

    // Extraer productoId de forma segura (opcional)
    const rawProductoId =
      "productoId" in parsed.data
        ? (parsed.data as { productoId?: number | null }).productoId
        : body?.productoId;
    const productoIdParsed =
      rawProductoId !== undefined &&
      rawProductoId !== null &&
      String(rawProductoId).trim() !== ""
        ? Number(rawProductoId)
        : null;
    const productoId =
      productoIdParsed !== null &&
      Number.isInteger(productoIdParsed) &&
      productoIdParsed > 0
        ? productoIdParsed
        : null;

    // Si viene ganancia explícita la guarda; si no, la calcula como precio - costo (instalación y flete son ganancia propia)
    const ganancia =
      gananciaInput !== null
        ? gananciaInput
        : costo !== null
        ? precio - costo
        : null;

    const fechaCompra = fechaCompraRaw
      ? parseFechaMediodiaUtc(fechaCompraRaw)
      : new Date();
    const fechaInicio = fechaInicioRaw
      ? parseFechaMediodiaUtc(fechaInicioRaw)
      : fechaCompra;

    if (!fechaCompra || !fechaInicio) {
      return NextResponse.json(
        { error: "Las fechas ingresadas no son validas" },
        { status: 400 }
      );
    }

    const estadoInicial = entregaInicial >= precio ? "PAGADO" : "ACTIVO";

    const nuevaCobranza = await prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({
        where: { id: clienteId },
        select: { id: true, nombre: true },
      });

      if (!cliente) {
        throw new Error("CLIENTE_NO_ENCONTRADO");
      }

      let stockDescontado = false;
      if (productoId !== null) {
        const producto = await tx.producto.findUnique({
          where: { id: productoId },
          select: { id: true },
        });

        if (!producto) {
          throw new Error("PRODUCTO_NO_ENCONTRADO");
        }

        const descuento = await tx.producto.updateMany({
          where: { id: productoId, stock: { gt: 0 } },
          data: { stock: { decrement: 1 } },
        });
        stockDescontado = descuento.count > 0;
      }

      const cobradorFinal = cobrador && cobrador.trim() ? cobrador.trim() : sesion.usuario;

      const cobranza = await tx.cobranza.create({
        data: {
          clienteId,
          modalidadPagoId,
          productoId,
          categoria,
          concepto,
          proveedor,
          facturaNumero,
          cobrador: cobradorFinal,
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
            cobrador: cobradorFinal,
          },
        });
      }

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "CREAR_VENTA",
        entidad: "COBRANZA",
        entidadId: cobranza.id,
        descripcion: `Venta registrada a ${cliente.nombre}: "${concepto}" por Gs. ${precio.toLocaleString("es-PY")} (${cantidadPagos} cuotas, entrega: Gs. ${entregaInicial.toLocaleString("es-PY")}${stockDescontado ? ", stock -1" : ""}).`,
        detalle: {
          clienteId,
          clienteNombre: cliente.nombre,
          productoId,
          stockDescontado,
          categoria,
          concepto,
          proveedor,
          facturaNumero,
          cobrador: cobradorFinal,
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
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "CLIENTE_NO_ENCONTRADO") {
      return NextResponse.json(
        { error: "El cliente seleccionado no existe" },
        { status: 404 }
      );
    }
    if (error instanceof Error && error.message === "PRODUCTO_NO_ENCONTRADO") {
      return NextResponse.json(
        { error: "El producto seleccionado no existe en el catálogo" },
        { status: 404 }
      );
    }
    console.error("Error creando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo registrar la venta o credito" },
      { status: 500 }
    );
  }
}