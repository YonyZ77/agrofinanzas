import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

type TipoDocumento = "CI" | "RUC" | "DNI";

function strOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

function normalizarTipoDocumento(val: unknown): TipoDocumento {
  const upper = String(val ?? "CI").trim().toUpperCase();
  if (upper === "RUC" || upper === "DNI") return upper;
  return "CI";
}

function normalizarRuc(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const limpio = String(val).replace(/[^\d-]/g, "").trim();
  return limpio ? limpio : null;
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
              { ruc: { contains: q, mode: "insensitive" } },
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
    const tipoDocumento = normalizarTipoDocumento(body?.tipoDocumento);
    const ci = body?.ci
      ? String(body.ci)
          .replace(tipoDocumento === "RUC" ? /[^\d-]/g : /[^\d]/g, "")
          .trim() || null
      : null;
    const ruc =
      normalizarRuc(body?.ruc) ?? (tipoDocumento === "RUC" ? ci : null);
    const fechaNacimiento = fechaOrNull(body?.fechaNacimiento);
    const codigoFacturacion =
      strOrNull(body?.codigoFacturacion) ?? ruc ?? ci;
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

    // 1. Validar duplicado por CI / DNI / RUC
    if (ci) {
      const existentePorCi = await prisma.cliente.findFirst({
        where: { ci },
        select: { id: true, nombre: true, ci: true, tipoDocumento: true },
      });

      if (existentePorCi) {
        return NextResponse.json(
          {
            error: `Ya existe un cliente registrado con ${existentePorCi.tipoDocumento || "CI"} ${ci}: ${existentePorCi.nombre} (ID #${existentePorCi.id}).`,
            clienteId: existentePorCi.id,
          },
          { status: 409 }
        );
      }
    }

    // 2. Validar duplicado por RUC
    if (ruc) {
      const existentePorRuc = await prisma.cliente.findFirst({
        where: { ruc },
        select: { id: true, nombre: true, ruc: true },
      });

      if (existentePorRuc) {
        return NextResponse.json(
          {
            error: `Ya existe un cliente registrado con el RUC ${ruc}: ${existentePorRuc.nombre} (ID #${existentePorRuc.id}).`,
            clienteId: existentePorRuc.id,
          },
          { status: 409 }
        );
      }
    }

    // 3. Si no cargó ni CI ni RUC, validar si ya existe exactamente el mismo nombre
    if (!ci && !ruc) {
      const existentePorNombre = await prisma.cliente.findFirst({
        where: {
          nombre: { equals: nombre, mode: "insensitive" },
        },
        select: { id: true, nombre: true },
      });

      if (existentePorNombre) {
        return NextResponse.json(
          {
            error: `Ya existe un cliente con el nombre "${existentePorNombre.nombre}" (ID #${existentePorNombre.id}). Si es otra persona, agrega su documento o RUC.`,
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
          tipoDocumento,
          ci,
          ruc,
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
        descripcion: `Cliente registrado: ${nuevoCliente.nombre} (${nuevoCliente.tipoDocumento}: ${nuevoCliente.ci || "Sin doc."}${nuevoCliente.ruc ? `, RUC: ${nuevoCliente.ruc}` : ""}, ${tieneDocs} foto${tieneDocs === 1 ? "" : "s"}, ${garantes.length} garante${garantes.length === 1 ? "" : "s"}${docsGarantes > 0 ? `, ${docsGarantes} foto${docsGarantes === 1 ? "" : "s"} de garante` : ""}).`,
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