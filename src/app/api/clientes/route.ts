import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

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
    const ci = body?.ci ? String(body.ci).replace(/[^\d]/g, "").trim() : null;
    const telefono = body?.telefono ? String(body.telefono).trim() : null;
    const direccion = body?.direccion ? String(body.direccion).trim() : null;
    const ciFrenteUrl = body?.ciFrenteUrl ? String(body.ciFrenteUrl).trim() : null;
    const ciDorsoUrl = body?.ciDorsoUrl ? String(body.ciDorsoUrl).trim() : null;
    const casaFotoUrl = body?.casaFotoUrl ? String(body.casaFotoUrl).trim() : null;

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
          ci: ci || null,
          telefono: telefono || null,
          direccion: direccion || null,
          ciFrenteUrl: ciFrenteUrl || null,
          ciDorsoUrl: ciDorsoUrl || null,
          casaFotoUrl: casaFotoUrl || null,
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