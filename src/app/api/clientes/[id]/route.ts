import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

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
    const clienteId = Number(id);
    if (!Number.isInteger(clienteId) || clienteId <= 0) {
      return NextResponse.json({ error: "ID de cliente invalido" }, { status: 400 });
    }

    const body = await req.json();
    const nombre = String(body?.nombre ?? "").trim();
    if (!nombre) {
      return NextResponse.json({ error: "El nombre del cliente es obligatorio" }, { status: 400 });
    }

    const ci = body?.ci ? String(body.ci).replace(/[^\d]/g, "").trim() : null;
    const telefono = body?.telefono ? String(body.telefono).trim() : null;
    const direccion = body?.direccion ? String(body.direccion).trim() : null;
    const activo = typeof body?.activo === "boolean" ? body.activo : true;

    const anterior = await prisma.cliente.findUnique({ where: { id: clienteId } });

    const ciFrenteUrl =
      body?.ciFrenteUrl !== undefined
        ? body.ciFrenteUrl
          ? String(body.ciFrenteUrl).trim()
          : null
        : anterior?.ciFrenteUrl ?? null;

    const ciDorsoUrl =
      body?.ciDorsoUrl !== undefined
        ? body.ciDorsoUrl
          ? String(body.ciDorsoUrl).trim()
          : null
        : anterior?.ciDorsoUrl ?? null;

    const casaFotoUrl =
      body?.casaFotoUrl !== undefined
        ? body.casaFotoUrl
          ? String(body.casaFotoUrl).trim()
          : null
        : anterior?.casaFotoUrl ?? null;

    const actualizado = await prisma.cliente.update({
      where: { id: clienteId },
      data: {
        nombre,
        ci: ci || null,
        telefono: telefono || null,
        direccion: direccion || null,
        ciFrenteUrl,
        ciDorsoUrl,
        casaFotoUrl,
        activo,
      },
    });

    await registrarAuditoria({
      usuario: sesion.usuario,
      accion: "EDITAR_CLIENTE",
      entidad: "CLIENTE",
      entidadId: clienteId,
      descripcion: `Ficha de cliente actualizada: ${actualizado.nombre} (ID #${clienteId}).`,
      detalle: { antes: anterior, despues: actualizado },
      req,
    });

    return NextResponse.json(actualizado);
  } catch (error) {
    console.error("Error actualizando cliente:", error);
    return NextResponse.json({ error: "No se pudo actualizar el cliente" }, { status: 500 });
  }
}

export async function DELETE(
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
    const clienteId = Number(id);
    if (!Number.isInteger(clienteId) || clienteId <= 0) {
      return NextResponse.json({ error: "ID de cliente invalido" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const passwordIngresada = String(body?.password ?? "");

    if (!passwordIngresada) {
      return NextResponse.json(
        { error: "Debes ingresar la contraseña del administrador." },
        { status: 400 }
      );
    }

    const validPass = process.env.AUTH_PASSWORD;
    if (!validPass) {
      return NextResponse.json({ error: "Credenciales de servidor no configuradas." }, { status: 500 });
    }

    if (passwordIngresada !== validPass) {
      return NextResponse.json({ error: "Contraseña de administrador incorrecta." }, { status: 401 });
    }

    await prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({
        where: { id: clienteId },
        include: { cobranzas: { select: { id: true, concepto: true, precio: true } } },
      });

      const cobranzaIds = cliente?.cobranzas.map((c) => c.id) ?? [];

      if (cobranzaIds.length > 0) {
        await tx.historialModalidad.deleteMany({ where: { cobranzaId: { in: cobranzaIds } } });
        await tx.cobro.deleteMany({ where: { cobranzaId: { in: cobranzaIds } } });
        await tx.cobranza.deleteMany({ where: { clienteId } });
      }

      await tx.cliente.delete({ where: { id: clienteId } });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "ELIMINAR_CLIENTE",
        entidad: "CLIENTE",
        entidadId: clienteId,
        descripcion: `Cliente eliminado permanentemente: ${cliente?.nombre || `ID #${clienteId}`} (CI: ${cliente?.ci || "Sin CI"}, ${cobranzaIds.length} operaciones borradas).`,
        detalle: {
          clienteEliminado: cliente,
        },
        req,
        tx,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error eliminando cliente:", error);
    return NextResponse.json({ error: "No se pudo eliminar el cliente" }, { status: 500 });
  }
}