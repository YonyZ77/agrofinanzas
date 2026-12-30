import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

function strOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

function normalizarTelefonosExtra(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => String(t ?? "").trim())
    .filter((t) => t.length > 0);
}

function fechaOrNull(val: unknown): Date | null {
  if (!val) return null;
  const raw = String(val).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

interface GaranteInput {
  nombre: string;
  ci: string | null;
  fechaNacimiento: Date | null;
  telefono: string | null;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
}

function normalizarGarantes(raw: unknown): GaranteInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g) => {
      const obj = g as Record<string, unknown>;
      return {
        nombre: String(obj?.nombre ?? "").trim(),
        ci: obj?.ci
          ? String(obj.ci).replace(/[^\d]/g, "").trim() || null
          : null,
        fechaNacimiento: fechaOrNull(obj?.fechaNacimiento),
        telefono: strOrNull(obj?.telefono),
        ciFrenteUrl: strOrNull(obj?.ciFrenteUrl),
        ciDorsoUrl: strOrNull(obj?.ciDorsoUrl),
      };
    })
    .filter((g) => g.nombre.length > 0);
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
      include: {
        garantes: { orderBy: { id: "asc" } },
      },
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
    const ci = body?.ci
      ? String(body.ci).replace(/[^\d]/g, "").trim() || null
      : null;
    const fechaNacimiento = fechaOrNull(body?.fechaNacimiento);
    const codigoFacturacion = strOrNull(body?.codigoFacturacion) ?? ci;
    const telefono = strOrNull(body?.telefono);
    const telefonosExtra = normalizarTelefonosExtra(body?.telefonosExtra);
    const email = strOrNull(body?.email);
    const departamento = strOrNull(body?.departamento);
    const ciudad = strOrNull(body?.ciudad);
    const barrio = strOrNull(body?.barrio);
    const direccion = strOrNull(body?.direccion);
    const mapsUrl = strOrNull(body?.mapsUrl);
    const lugarTrabajo = strOrNull(body?.lugarTrabajo);
    const lugarTrabajoMapsUrl = strOrNull(body?.lugarTrabajoMapsUrl);
    const referencias = strOrNull(body?.referencias);
    const enInforconf = Boolean(body?.enInforconf);
    const activo = typeof body?.activo === "boolean" ? body.activo : true;
    const ciFrenteUrl = strOrNull(body?.ciFrenteUrl);
    const ciDorsoUrl = strOrNull(body?.ciDorsoUrl);
    const casaFotoUrl = strOrNull(body?.casaFotoUrl);

    if (!nombre) {
      return NextResponse.json(
        { error: "El nombre del cliente es obligatorio" },
        { status: 400 }
      );
    }

    // 1. Validar si ya existe un cliente con la misma CI
    if (ci) {
      const existentePorCi = await prisma.cliente.findFirst({
        where: { ci },
        select: { id: true, nombre: true, ci: true },
      });

      if (existentePorCi) {
        return NextResponse.json(
          {
            error: `Ya existe un cliente registrado con la CI ${ci}: ${existentePorCi.nombre} (ID #${existentePorCi.id}).`,
            clienteId: existentePorCi.id,
          },
          { status: 409 }
        );
      }
    } else {
      // 2. Si no cargó CI, validar si ya existe exactamente el mismo nombre
      const existentePorNombre = await prisma.cliente.findFirst({
        where: {
          nombre: { equals: nombre, mode: "insensitive" },
        },
        select: { id: true, nombre: true },
      });

      if (existentePorNombre) {
        return NextResponse.json(
          {
            error: `Ya existe un cliente con el nombre "${existentePorNombre.nombre}" (ID #${existentePorNombre.id}). Si es otra persona, agrega su número de CI.`,
            clienteId: existentePorNombre.id,
          },
          { status: 409 }
        );
      }
    }

    // Procesar garantes (array nuevo o fallback a campos legacy)
    let garantes = normalizarGarantes(body?.garantes);
    if (garantes.length === 0) {
      const legacyNombre = strOrNull(body?.garanteNombre);
      if (legacyNombre) {
        garantes = [
          {
            nombre: legacyNombre,
            ci: body?.garanteCi
              ? String(body.garanteCi).replace(/[^\d]/g, "").trim() || null
              : null,
            fechaNacimiento: null,
            telefono: strOrNull(body?.garanteTelefono),
            ciFrenteUrl: null,
            ciDorsoUrl: null,
          },
        ];
      }
    }

    const primerGarante = garantes[0] ?? null;

    const cliente = await prisma.$transaction(async (tx) => {
      const nuevoCliente = await tx.cliente.create({
        data: {
          nombre,
          ci,
          fechaNacimiento,
          codigoFacturacion,
          telefono,
          telefonosExtra,
          email,
          departamento,
          ciudad,
          barrio,
          direccion,
          mapsUrl,
          lugarTrabajo,
          lugarTrabajoMapsUrl,
          referencias,
          garanteNombre: primerGarante?.nombre ?? null,
          garanteCi: primerGarante?.ci ?? null,
          garanteTelefono: primerGarante?.telefono ?? null,
          garantes:
            garantes.length > 0
              ? {
                  create: garantes.map((g) => ({
                    nombre: g.nombre,
                    ci: g.ci,
                    fechaNacimiento: g.fechaNacimiento,
                    telefono: g.telefono,
                    ciFrenteUrl: g.ciFrenteUrl,
                    ciDorsoUrl: g.ciDorsoUrl,
                  })),
                }
              : undefined,
          enInforconf,
          ciFrenteUrl,
          ciDorsoUrl,
          casaFotoUrl,
          activo,
        },
        include: {
          garantes: { orderBy: { id: "asc" } },
        },
      });

      const tieneDocs = [ciFrenteUrl, ciDorsoUrl, casaFotoUrl].filter(
        Boolean
      ).length;
      const docsGarantes = garantes.reduce(
        (acc, g) => acc + [g.ciFrenteUrl, g.ciDorsoUrl].filter(Boolean).length,
        0
      );

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "CREAR_CLIENTE",
        entidad: "CLIENTE",
        entidadId: nuevoCliente.id,
        descripcion: `Cliente registrado: ${nuevoCliente.nombre} (CI: ${nuevoCliente.ci || "Sin CI"}, ${tieneDocs} foto${tieneDocs === 1 ? "" : "s"}, ${garantes.length} garante${garantes.length === 1 ? "" : "s"}${docsGarantes > 0 ? `, ${docsGarantes} foto${docsGarantes === 1 ? "" : "s"} de garante` : ""}).`,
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