import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirAdmin } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let sesion: { usuario: string };
  try {
    const res = await exigirAdmin();
    if (res instanceof NextResponse) return res;
    sesion = res as { usuario: string };
  } catch {
    return NextResponse.json(
      { error: "Acceso denegado. Se requiere rol ADMIN." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const auditoriaId = Number(id);
    if (!Number.isInteger(auditoriaId) || auditoriaId <= 0) {
      return NextResponse.json(
        { error: "ID de auditoría inválido." },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const registro = await tx.auditoria.findUnique({
        where: { id: auditoriaId },
      });

      if (
        !registro ||
        registro.accion !== "AMPLIAR_COBRANZA" ||
        !registro.entidadId
      ) {
        return {
          error: "El registro no corresponde a una ampliación válida.",
          status: 404 as const,
        };
      }

      const detalle =
        registro.detalleJson && typeof registro.detalleJson === "object"
          ? (registro.detalleJson as Record<string, any>)
          : {};

      if (detalle.revertido === true) {
        return {
          error: "Esta ampliación ya fue revertida anteriormente.",
          status: 400 as const,
        };
      }

      const cobranzaId = registro.entidadId;
      const cobranza = await tx.cobranza.findUnique({
        where: { id: cobranzaId },
        include: { cobros: true },
      });

      if (!cobranza) {
        return {
          error: "La cobranza asociada ya no existe.",
          status: 404 as const,
        };
      }

      // Reconstrucción compatible con ampliaciones nuevas y antiguas
      const productoAgregado = String(detalle.productoAgregado ?? "").trim();
      const precioAdicional = Number(detalle.precioAdicional ?? 0);

      const precioAnterior =
        typeof detalle.precioAnterior === "number" && detalle.precioAnterior > 0
          ? detalle.precioAnterior
          : Math.max(0, cobranza.precio - precioAdicional);

      let conceptoAnterior = String(detalle.conceptoAnterior ?? "").trim();
      if (!conceptoAnterior && productoAgregado) {
        const sufijo = ` + ${productoAgregado}`;
        conceptoAnterior = cobranza.concepto.endsWith(sufijo)
          ? cobranza.concepto.slice(0, -sufijo.length)
          : cobranza.concepto;
      }
      if (!conceptoAnterior) {
        conceptoAnterior = cobranza.concepto;
      }

      // Buscar el cobro de entrega inicial (por ID nuevo o por observación en ampliaciones antiguas)
      let cobroEntregaId: number | null =
        typeof detalle.cobroEntregaId === "number"
          ? detalle.cobroEntregaId
          : null;

      if (
        !cobroEntregaId &&
        Number(detalle.entregaAdicional ?? 0) > 0 &&
        productoAgregado
      ) {
        const cobroAntiguo = cobranza.cobros.find(
          (c) =>
            c.observacion === `Entrega por ampliacion: ${productoAgregado}` &&
            c.monto === Number(detalle.entregaAdicional)
        );
        if (cobroAntiguo) {
          cobroEntregaId = cobroAntiguo.id;
        }
      }

      const pagadoSinEntrega = cobranza.cobros
        .filter((c) => c.id !== cobroEntregaId)
        .reduce((acc, c) => acc + c.monto, 0);

      if (pagadoSinEntrega > precioAnterior) {
        return {
          error: `No se puede revertir porque existen cobros posteriores (Gs. ${pagadoSinEntrega.toLocaleString("es-PY")}) que superan el precio original (Gs. ${precioAnterior.toLocaleString("es-PY")}). Revierte primero esos cobros.`,
          status: 400 as const,
        };
      }

      // Limpiar la nota "| Ampliacion (...)" si no existe observacionAnterior guardada
      let observacionRestaurada: string | null =
        detalle.observacionAnterior !== undefined
          ? (detalle.observacionAnterior as string | null)
          : cobranza.observacion;

      if (detalle.observacionAnterior === undefined && observacionRestaurada) {
        const idx = observacionRestaurada.lastIndexOf(" | Ampliacion (");
        if (idx !== -1) {
          observacionRestaurada =
            observacionRestaurada.slice(0, idx).trim() || null;
        } else if (observacionRestaurada.startsWith("Ampliacion (")) {
          observacionRestaurada = null;
        }
      }

      // Si había un HistorialModalidad por esta ampliación antigua, restaurar modalidad anterior
      let modalidadRestauradaId =
        typeof detalle.modalidadAnteriorId === "number"
          ? detalle.modalidadAnteriorId
          : cobranza.modalidadPagoId;

      if (detalle.modalidadAnteriorId === undefined && productoAgregado) {
        const histMod = await tx.historialModalidad.findFirst({
          where: {
            cobranzaId,
            motivo: `Refinanciacion por agregado de ${productoAgregado}`,
          },
          orderBy: { id: "desc" },
        });
        if (histMod) {
          modalidadRestauradaId = histMod.modalidadAnteriorId;
        }
      }

      const nuevoEstado =
        pagadoSinEntrega >= precioAnterior ? "PAGADO" : "ACTIVO";

      if (cobroEntregaId) {
        await tx.cobro.deleteMany({
          where: { id: cobroEntregaId, cobranzaId },
        });
      }

      await tx.cobranza.update({
        where: { id: cobranzaId },
        data: {
          concepto: conceptoAnterior,
          precio: precioAnterior,
          costo:
            detalle.costoAnterior !== undefined
              ? (detalle.costoAnterior as number | null)
              : cobranza.costo,
          cantidadPagos: Number(
            detalle.cantidadPagosAnterior ?? cobranza.cantidadPagos
          ),
          modalidadPagoId: modalidadRestauradaId,
          fechaInicio: detalle.fechaInicioAnterior
            ? new Date(String(detalle.fechaInicioAnterior))
            : cobranza.fechaInicio,
          observacion: observacionRestaurada,
          estado: nuevoEstado,
        },
      });

      await tx.auditoria.update({
        where: { id: auditoriaId },
        data: {
          detalleJson: {
            ...detalle,
            revertido: true,
            fechaReversion: new Date().toISOString(),
            revertidoPor: sesion.usuario,
          },
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "REVERTIR_AMPLIACION",
        entidad: "COBRANZA",
        entidadId: cobranzaId,
        descripcion: `Se revirtió la ampliación "${productoAgregado}" y se restauró "${conceptoAnterior}" (Gs. ${precioAnterior.toLocaleString("es-PY")}).`,
        detalle: {
          auditoriaOrigenId: auditoriaId,
          cobranzaId,
          conceptoRestaurado: conceptoAnterior,
          precioRestaurado: precioAnterior,
        },
        req,
        tx,
      });

      return { ok: true as const };
    });

    if ("error" in resultado) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error revirtiendo ampliacion:", error);
    return NextResponse.json(
      { error: "No se pudo revertir la ampliación." },
      { status: 500 }
    );
  }
}