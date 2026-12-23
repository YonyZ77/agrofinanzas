import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

function strOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

export async function GET(req: NextRequest) {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const q = (req.nextUrl.searchParams.get("q") || "").trim();

    const clientes = await prisma.cliente.findMany({
      where: q
        ? {
            OR: [
              { nombre: { contains: q, mode: "insensitive" } },
              { ci: { contains: q, mode: "insensitive" } },
              { codigoFacturacion: { contains: q, mode: "insensitive" } },
              { telefono: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { nombre: "asc" },
      take: 100,
    });

    return NextResponse.json(clientes);
  } catch (error) {
    console.error("Error listando clientes:", error);
    return NextResponse.json(
      { error: "Error al obtener clientes" },
      { status: 500 }
    );
  }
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
    const nombre = String(body?.nombre ?? "").trim();
    const ci = body?.ci ? String(body.ci).replace(/[^\d]/g, "").trim() || null : null;
    const codigoFacturacion = strOrNull(body?.codigoFacturacion) ?? ci;
    const telefono = strOrNull(body?.telefono);
    const email = strOrNull(body?.email);
    const departamento = strOrNull(body?.departamento);
    const ciudad = strOrNull(body?.ciudad);
    const barrio = strOrNull(body?.barrio);
    const direccion = strOrNull(body?.direccion);
    const mapsUrl = strOrNull(body?.mapsUrl);
    const lugarTrabajo = strOrNull(body?.lugarTrabajo);
    const referencias = strOrNull(body?.referencias);
    const garanteNombre = strOrNull(body?.garanteNombre);
    const garanteCi = body?.garanteCi
      ? String(body.garanteCi).replace(/[^\d]/g, "").trim() || null
      : null;
    const garanteTelefono = strOrNull(body?.garanteTelefono);
    const enInforconf = Boolean(body?.enInforconf);
    const ciFrenteUrl = strOrNull(body?.ciFrenteUrl);
    const ciDorsoUrl = strOrNull(body?.ciDorsoUrl);
    const casaFotoUrl = strOrNull(body?.casaFotoUrl);

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio" },
        { status: 400 }
      );
    }

    const cliente = await prisma.$transaction(async (tx) => {
      const nuevoCliente = await tx.cliente.create({
        data: {
          nombre,
          ci,
          codigoFacturacion,
          telefono,
          email,
          departamento,
          ciudad,
          barrio,
          direccion,
          mapsUrl,
          lugarTrabajo,
          referencias,
          garanteNombre,
          garanteCi,
          garanteTelefono,
          enInforconf,
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
          activo: true,
        },
      });

      const tieneDocs = [ciFrenteUrl, ciDorsoUrl, casaFotoUrl].filter(Boolean).length;

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "CREAR_CLIENTE",
        entidad: "CLIENTE",
        entidadId: nuevoCliente.id,
        descripcion: `Cliente registrado: ${nuevoCliente.nombre} (CI: ${nuevoCliente.ci || "Sin CI"}, ${tieneDocs} foto${tieneDocs === 1 ? "" : "s"} adjunta${tieneDocs === 1 ? "" : "s"}).`,
        detalle: {
          clienteCreado: nuevoCliente,
        },
        req,
        tx,
      });

      return nuevoCliente;
    });

    return NextResponse.json(cliente, { status: 201 });
  } catch (error) {
    console.error("Error creando cliente:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el cliente" },
      { status: 500 }
    );
  }
}