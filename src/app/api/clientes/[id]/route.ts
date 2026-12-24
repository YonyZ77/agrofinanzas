import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

function optStr(
  body: Record<string, unknown>,
  key: string,
  fallback: string | null | undefined
): string | null {
  if (body?.[key] === undefined) return fallback ?? null;
  if (body[key] === null) return null;
  const trimmed = String(body[key]).trim();
  return trimmed ? trimmed : null;
}

interface GaranteInput {
  nombre: string;
  ci: string | null;
  telefono: string | null;
}

function normalizarGarantes(raw: unknown): GaranteInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g) => ({
      nombre: String((g as Record<string, unknown>)?.nombre ?? "").trim(),
      ci: (g as Record<string, unknown>)?.ci
        ? String((g as Record<string, unknown>).ci).replace(/[^\d]/g, "").trim() || null
        : null,
      telefono:
        (g as Record<string, unknown>)?.telefono != null
          ? String((g as Record<string, unknown>).telefono).trim() || null
          : null,
    }))
    .filter((g) => g.nombre.length > 0);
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
    const clienteId = Number(id);
    if (!Number.isInteger(clienteId) || clienteId <= 0) {
      return NextResponse.json({ error: "ID de cliente invalido" }, { status: 400 });
    }

    const body = await req.json();
    const nombre = String(body?.nombre ?? "").trim();
    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio" },
        { status: 400 }
      );
    }

    const anterior = await prisma.cliente.findUnique({
      where: { id: clienteId },
      include: { garantes: { orderBy: { id: "asc" } } },
    });
    if (!anterior) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    const ci =
      body?.ci !== undefined
        ? body.ci
          ? String(body.ci).replace(/[^\d]/g, "").trim() || null
          : null
        : anterior.ci;

    const enviaArrayGarantes = Array.isArray(body?.garantes);
    const garantesNuevos = enviaArrayGarantes ? normalizarGarantes(body.garantes) : [];

    const garanteNombreLegacy = enviaArrayGarantes
      ? garantesNuevos[0]?.nombre ?? null
      : optStr(body, "garanteNombre", anterior.garanteNombre);
    const garanteCiLegacy = enviaArrayGarantes
      ? garantesNuevos[0]?.ci ?? null
      : body?.garanteCi !== undefined
      ? body.garanteCi
        ? String(body.garanteCi).replace(/[^\d]/g, "").trim() || null
        : null
      : anterior.garanteCi;
    const garanteTelefonoLegacy = enviaArrayGarantes
      ? garantesNuevos[0]?.telefono ?? null
      : optStr(body, "garanteTelefono", anterior.garanteTelefono);

    const actualizado = await prisma.$transaction(async (tx) => {
      if (enviaArrayGarantes) {
        await tx.garante.deleteMany({ where: { clienteId } });
        if (garantesNuevos.length > 0) {
          await tx.garante.createMany({
            data: garantesNuevos.map((g) => ({
              clienteId,
              nombre: g.nombre,
              ci: g.ci,
              telefono: g.telefono,
            })),
          });
        }
      }

      return tx.cliente.update({
        where: { id: clienteId },
        data: {
          nombre,
          ci,
          codigoFacturacion: optStr(body, "codigoFacturacion", anterior.codigoFacturacion),
          telefono: optStr(body, "telefono", anterior.telefono),
          email: optStr(body, "email", anterior.email),
          departamento: optStr(body, "departamento", anterior.departamento),
          ciudad: optStr(body, "ciudad", anterior.ciudad),
          barrio: optStr(body, "barrio", anterior.barrio),
          direccion: optStr(body, "direccion", anterior.direccion),
          mapsUrl: optStr(body, "mapsUrl", anterior.mapsUrl),
          lugarTrabajo: optStr(body, "lugarTrabajo", anterior.lugarTrabajo),
          referencias: optStr(body, "referencias", anterior.referencias),
          garanteNombre: garanteNombreLegacy,
          garanteCi: garanteCiLegacy,
          garanteTelefono: garanteTelefonoLegacy,
          ciFrenteUrl: optStr(body, "ciFrenteUrl", anterior.ciFrenteUrl),
          ciDorsoUrl: optStr(body, "ciDorsoUrl", anterior.ciDorsoUrl),
          casaFotoUrl: optStr(body, "casaFotoUrl", anterior.casaFotoUrl),
          enInforconf:
            typeof body?.enInforconf === "boolean" ? body.enInforconf : anterior.enInforconf,
          activo: typeof body?.activo === "boolean" ? body.activo : anterior.activo,
        },
        include: { garantes: { orderBy: { id: "asc" } } },
      });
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
      return NextResponse.json(
        { error: "Credenciales de servidor no configuradas." },
        { status: 500 }
      );
    }

    if (passwordIngresada !== validPass) {
      return NextResponse.json(
        { error: "Contraseña de administrador incorrecta." },
        { status: 401 }
      );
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