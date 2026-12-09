import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";
import { AUDITORIA_COOKIE_NAME } from "@/app/api/auditoria/acceso/route";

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

  const cookieStore = await cookies();
  const desbloqueado = cookieStore.get(AUDITORIA_COOKIE_NAME)?.value === "1";
  if (!desbloqueado) {
    return NextResponse.json(
      { error: "Sesion de auditoria bloqueada. Vuelve a ingresar la contraseña." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const auditoriaId = Number(id);

    if (!Number.isInteger(auditoriaId) || auditoriaId <= 0) {
      return NextResponse.json(
        { error: "ID de auditoria invalido." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const motivo = String(body?.motivo ?? "").trim();

    const registro = await prisma.auditoria.findUnique({
      where: { id: auditoriaId },
    });

    if (!registro) {
      return NextResponse.json(
        { error: "Registro de auditoria no encontrado." },
        { status: 404 }
      );
    }

    const detalleActual =
      registro.detalleJson && typeof registro.detalleJson === "object"
        ? (registro.detalleJson as Record<string, any>)
        : {};

    if (detalleActual.revertido) {
      return NextResponse.json(
        { error: "Este movimiento ya fue revertido anteriormente." },
        { status: 400 }
      );
    }

    // CASO 1: REVERTIR UN COBRO REGISTRADO
    if (registro.accion === "REGISTRAR_COBRO") {
      const cobroId = registro.entidadId;
      if (!cobroId) {
        return NextResponse.json(
          { error: "El registro no tiene un ID de cobro asociado." },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        const cobro = await tx.cobro.findUnique({
          where: { id: cobroId },
          include: {
            cobranza: {
              include: {
                cliente: { select: { nombre: true } },
                cobros: { select: { id: true, monto: true } },
              },
            },
          },
        });

        if (!cobro) {
          throw new Error("COBRO_NO_EXISTE");
        }

        await tx.cobro.delete({
          where: { id: cobroId },
        });

        // Recalcular si la cobranza vuelve a tener saldo pendiente
        const pagadoSinEsteCobro = cobro.cobranza.cobros
          .filter((c) => c.id !== cobroId)
          .reduce((acc, c) => acc + c.monto, 0);

        const nuevoSaldo = Math.max(0, cobro.cobranza.precio - pagadoSinEsteCobro);

        if (nuevoSaldo > 0 && cobro.cobranza.estado === "PAGADO") {
          await tx.cobranza.update({
            where: { id: cobro.cobranzaId },
            data: { estado: "ACTIVO" },
          });
        }

        // Marcar registro original como revertido
        await tx.auditoria.update({
          where: { id: auditoriaId },
          data: {
            detalleJson: {
              ...detalleActual,
              revertido: true,
              revertidoEn: new Date().toISOString(),
              revertidoPor: sesion.usuario,
            },
          },
        });

        // Guardar log de la reversion
        await registrarAuditoria({
          usuario: sesion.usuario,
          accion: "REVERTIR_COBRO",
          entidad: "COBRANZA",
          entidadId: cobro.cobranzaId,
          descripcion: `Cobro revertido (Anulado): -Gs. ${cobro.monto.toLocaleString(
            "es-PY"
          )} de ${cobro.cobranza.cliente.nombre} (${
            cobro.cobranza.concepto
          }). Nuevo saldo pendiente: Gs. ${nuevoSaldo.toLocaleString("es-PY")}.${
            motivo ? ` Motivo: ${motivo}` : ""
          }`,
          detalle: {
            auditoriaOrigenId: auditoriaId,
            cobroAnuladoId: cobroId,
            montoAnulado: cobro.monto,
            nuevoSaldo,
            motivo: motivo || null,
          },
          req,
          tx,
        });
      });

      return NextResponse.json({
        ok: true,
        mensaje: "Cobro anulado y saldo restaurado correctamente.",
      });
    }

    // CASO 2: REVERTIR UN DESCUENTO APLICADO
    if (registro.accion === "APLICAR_DESCUENTO") {
      const cobranzaId = registro.entidadId;
      const descuentoAplicado = Number(detalleActual.descuentoAplicado ?? 0);

      if (!cobranzaId || descuentoAplicado <= 0) {
        return NextResponse.json(
          { error: "Datos insuficientes en el registro para revertir el descuento." },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        const cobranza = await tx.cobranza.findUnique({
          where: { id: cobranzaId },
          include: {
            cliente: { select: { nombre: true } },
            cobros: { select: { monto: true } },
          },
        });

        if (!cobranza) {
          throw new Error("COBRANZA_NO_EXISTE");
        }

        const totalPagado = cobranza.cobros.reduce((acc, c) => acc + c.monto, 0);
        const precioRestaurado = cobranza.precio + descuentoAplicado;
        const nuevoEstado = precioRestaurado <= totalPagado ? "PAGADO" : "ACTIVO";

        const fechaHoy = new Date().toLocaleDateString("es-PY", {
          timeZone: "America/Asuncion",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });

        const notaReversion = `Descuento revertido (${fechaHoy}): +Gs. ${descuentoAplicado.toLocaleString(
          "es-PY"
        )}${motivo ? ` (${motivo})` : ""}`;

        await tx.cobranza.update({
          where: { id: cobranzaId },
          data: {
            precio: precioRestaurado,
            estado: nuevoEstado,
            observacion: cobranza.observacion
              ? `${cobranza.observacion} | ${notaReversion}`
              : notaReversion,
          },
        });

        await tx.auditoria.update({
          where: { id: auditoriaId },
          data: {
            detalleJson: {
              ...detalleActual,
              revertido: true,
              revertidoEn: new Date().toISOString(),
              revertidoPor: sesion.usuario,
            },
          },
        });

        await registrarAuditoria({
          usuario: sesion.usuario,
          accion: "REVERTIR_DESCUENTO",
          entidad: "COBRANZA",
          entidadId: cobranzaId,
          descripcion: `Descuento revertido a ${cobranza.cliente.nombre} (${
            cobranza.concepto
          }): se devolvieron +Gs. ${descuentoAplicado.toLocaleString(
            "es-PY"
          )} al total (paso de Gs. ${cobranza.precio.toLocaleString(
            "es-PY"
          )} a Gs. ${precioRestaurado.toLocaleString("es-PY")}).${
            motivo ? ` Motivo: ${motivo}` : ""
          }`,
          detalle: {
            auditoriaOrigenId: auditoriaId,
            precioAnterior: cobranza.precio,
            precioRestaurado,
            descuentoRevertido: descuentoAplicado,
            motivo: motivo || null,
          },
          req,
          tx,
        });
      });

      return NextResponse.json({
        ok: true,
        mensaje: "Descuento revertido y total de la deuda restaurado.",
      });
    }

    return NextResponse.json(
      { error: "Este tipo de movimiento no admite reversion automatica." },
      { status: 400 }
    );
  } catch (error: any) {
    if (error?.message === "COBRO_NO_EXISTE") {
      return NextResponse.json(
        { error: "El cobro ya no existe o fue eliminado previamente." },
        { status: 404 }
      );
    }
    if (error?.message === "COBRANZA_NO_EXISTE") {
      return NextResponse.json(
        { error: "La venta o credito asociado ya no existe." },
        { status: 404 }
      );
    }
    console.error("Error revirtiendo movimiento:", error);
    return NextResponse.json(
      { error: "No se pudo revertir el movimiento." },
      { status: 500 }
    );
  }
}