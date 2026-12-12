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
    const cobranzaId = Number(id);
    if (!Number.isInteger(cobranzaId) || cobranzaId <= 0) {
      return NextResponse.json(
        { error: "ID de cobranza invalido." },
        { status: 400 }
      );
    }

    const body = await req.json();

    const actual = await prisma.cobranza.findUnique({
      where: { id: cobranzaId },
      include: {
        cliente: { select: { id: true, nombre: true } },
        cobros: { select: { monto: true } },
      },
    });

    if (!actual) {
      return NextResponse.json(
        { error: "La venta o credito no existe." },
        { status: 404 }
      );
    }

    const concepto = String(body?.concepto ?? actual.concepto).trim();
    if (!concepto) {
      return NextResponse.json(
        { error: "El concepto o producto es obligatorio." },
        { status: 400 }
      );
    }

    const precio = Math.round(Number(body?.precio ?? 0));
    if (!Number.isFinite(precio) || precio <= 0) {
      return NextResponse.json(
        { error: "El precio debe ser mayor a Gs. 0." },
        { status: 400 }
      );
    }

    const totalPagado = actual.cobros.reduce((acc, c) => acc + c.monto, 0);
    if (precio < totalPagado) {
      return NextResponse.json(
        {
          error: `El precio (Gs. ${precio.toLocaleString("es-PY")}) no puede ser menor al total ya pagado (Gs. ${totalPagado.toLocaleString("es-PY")}).`,
        },
        { status: 400 }
      );
    }

    let costo: number | null = null;
    if (
      body?.costo !== null &&
      body?.costo !== undefined &&
      String(body.costo).trim() !== ""
    ) {
      const costoNum = Math.round(Number(body.costo));
      if (!Number.isFinite(costoNum) || costoNum < 0) {
        return NextResponse.json(
          { error: "El costo ingresado es invalido." },
          { status: 400 }
        );
      }
      costo = costoNum;
    }

    const cantidadPagos = Math.max(
      1,
      Math.round(Number(body?.cantidadPagos) || actual.cantidadPagos)
    );
    const fechaCompra =
      parseFechaMediodiaUtc(body?.fechaCompra) ?? actual.fechaCompra;
    const observacion =
      body?.observacion !== undefined
        ? String(body.observacion).trim() || null
        : actual.observacion;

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
            ? `Gs. ${actual.costo.toLocaleString("es-PY")}` : "Sin costo" } -> ${ costo !== null ? `Gs. ${costo.toLocaleString("es-PY")}` : "Sin costo"
        }`
      );
    }
    if (actual.cantidadPagos !== cantidadPagos) {
      cambios.push(`Cuotas: ${actual.cantidadPagos} -> ${cantidadPagos}`);
    }
    const fechaAntIso = actual.fechaCompra.toISOString().slice(0, 10);
    const fechaNuevaIso = fechaCompra.toISOString().slice(0, 10);
    if (fechaAntIso !== fechaNuevaIso) {
      cambios.push(`Fecha compra: ${fechaAntIso} -> ${fechaNuevaIso}`);
    }
    if ((actual.observacion ?? null) !== observacion) {
      cambios.push("Observacion actualizada");
    }

    if (cambios.length === 0) {
      return NextResponse.json({ cobranza: actual, sinCambios: true });
    }

    const actualizada = await prisma.$transaction(async (tx) => {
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

      return updated;
    });

    return NextResponse.json({ cobranza: actualizada });
  } catch (error) {
    console.error("Error editando cobranza:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la venta o credito." },
      { status: 500 }
    );
  }
}