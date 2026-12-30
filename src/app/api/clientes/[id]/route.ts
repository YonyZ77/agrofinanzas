import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria, type AccionAuditoria } from "@/lib/auditoria";

type TipoDocumento = "CI" | "RUC" | "DNI";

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

function optFecha(
  body: Record<string, unknown>,
  key: string,
  fallback: Date | null | undefined
): Date | null {
  if (body?.[key] === undefined) return fallback ?? null;
  return fechaOrNull(body[key]);
}

function formatearFecha(val: Date | null | undefined): string {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

interface GaranteInput {
  nombre: string;
  ci: string | null;
  fechaNacimiento: Date | null;
  telefono: string | null;
  ciFrenteUrl: string | null;
  ciDorsoUrl: string | null;
}

interface CambioAuditoria {
  campo: string;
  antes: string;
  despues: string;
}

function normalizarGarantes(raw: unknown): GaranteInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g) => {
      const obj = g as Record<string, unknown>;
      return {
        nombre: String(obj?.nombre ?? "").trim(),
        ci: obj?.ci
          ? String(obj.ci)
              .replace(/[^\d]/g, "")
              .trim() || null
          : null,
        fechaNacimiento: fechaOrNull(obj?.fechaNacimiento),
        telefono:
          obj?.telefono != null
            ? String(obj.telefono).trim() || null
            : null,
        ciFrenteUrl:
          obj?.ciFrenteUrl != null
            ? String(obj.ciFrenteUrl).trim() || null
            : null,
        ciDorsoUrl:
          obj?.ciDorsoUrl != null
            ? String(obj.ciDorsoUrl).trim() || null
            : null,
      };
    })
    .filter((g) => g.nombre.length > 0);
}

function formatearValor(val: string | null | undefined): string {
  const limpio = (val ?? "").trim();
  return limpio || "(vacío)";
}

function formatearGarantes(
  lista: Array<{
    nombre: string;
    ci: string | null;
    fechaNacimiento: Date | null;
    telefono: string | null;
    ciFrenteUrl: string | null;
    ciDorsoUrl: string | null;
  }>
): string {
  if (lista.length === 0) return "(sin garantes)";
  return lista
    .map((g) => {
      const partes = [g.nombre];
      if (g.ci) partes.push(`CI: ${g.ci}`);
      const fnac = formatearFecha(g.fechaNacimiento);
      if (fnac) partes.push(`Nac: ${fnac}`);
      if (g.telefono) partes.push(`Tel: ${g.telefono}`);
      if (g.ciFrenteUrl) partes.push("CI Frente");
      if (g.ciDorsoUrl) partes.push("CI Dorso");
      return partes.join(" - ");
    })
    .join(" | ");
}

function detectarCambiosCliente(
  anterior: {
    nombre: string;
    tipoDocumento: string;
    ci: string | null;
    ruc: string | null;
    fechaNacimiento: Date | null;
    codigoFacturacion: string | null;
    telefono: string | null;
    telefonosExtra: string[];
    email: string | null;
    departamento: string | null;
    ciudad: string | null;
    barrio: string | null;
    direccion: string | null;
    mapsUrl: string | null;
    lugarTrabajo: string | null;
    lugarTrabajoMapsUrl: string | null;
    referencias: string | null;
    ciFrenteUrl: string | null;
    ciDorsoUrl: string | null;
    casaFotoUrl: string | null;
    enInforconf: boolean;
    activo: boolean;
    garantes: Array<{
      nombre: string;
      ci: string | null;
      fechaNacimiento: Date | null;
      telefono: string | null;
      ciFrenteUrl: string | null;
      ciDorsoUrl: string | null;
    }>;
  },
  actualizado: {
    nombre: string;
    tipoDocumento: string;
    ci: string | null;
    ruc: string | null;
    fechaNacimiento: Date | null;
    codigoFacturacion: string | null;
    telefono: string | null;
    telefonosExtra: string[];
    email: string | null;
    departamento: string | null;
    ciudad: string | null;
    barrio: string | null;
    direccion: string | null;
    mapsUrl: string | null;
    lugarTrabajo: string | null;
    lugarTrabajoMapsUrl: string | null;
    referencias: string | null;
    ciFrenteUrl: string | null;
    ciDorsoUrl: string | null;
    casaFotoUrl: string | null;
    enInforconf: boolean;
    activo: boolean;
    garantes: Array<{
      nombre: string;
      ci: string | null;
      fechaNacimiento: Date | null;
      telefono: string | null;
      ciFrenteUrl: string | null;
      ciDorsoUrl: string | null;
    }>;
  }
): CambioAuditoria[] {
  const cambios: CambioAuditoria[] = [];

  if (anterior.enInforconf !== actualizado.enInforconf) {
    cambios.push({
      campo: "Inforconf",
      antes: anterior.enInforconf ? "En Inforconf" : "Sin marca",
      despues: actualizado.enInforconf ? "En Inforconf" : "Sin marca",
    });
  }

  if (anterior.activo !== actualizado.activo) {
    cambios.push({
      campo: "Estado",
      antes: anterior.activo ? "Activo" : "Inactivo / Archivado",
      despues: actualizado.activo ? "Activo" : "Inactivo / Archivado",
    });
  }

  const fechaAntes = formatearFecha(anterior.fechaNacimiento);
  const fechaDespues = formatearFecha(actualizado.fechaNacimiento);
  if (fechaAntes !== fechaDespues) {
    cambios.push({
      campo: "Fecha de Nacimiento",
      antes: formatearValor(fechaAntes),
      despues: formatearValor(fechaDespues),
    });
  }

  const telsAntes = (anterior.telefonosExtra ?? []).join(", ");
  const telsDespues = (actualizado.telefonosExtra ?? []).join(", ");
  if (telsAntes !== telsDespues) {
    cambios.push({
      campo: "Teléfonos adicionales",
      antes: formatearValor(telsAntes),
      despues: formatearValor(telsDespues),
    });
  }

  const camposTexto: Array<[keyof typeof anterior, string]> = [
    ["nombre", "Nombre"],
    ["tipoDocumento", "Tipo Documento"],
    ["ci", "N° Documento (CI/DNI/RUC)"],
    ["ruc", "RUC"],
    ["codigoFacturacion", "Código Facturación"],
    ["telefono", "Teléfono"],
    ["email", "Email"],
    ["departamento", "Departamento"],
    ["ciudad", "Ciudad"],
    ["barrio", "Barrio"],
    ["direccion", "Dirección"],
    ["mapsUrl", "Google Maps"],
    ["lugarTrabajo", "Lugar de Trabajo"],
    ["lugarTrabajoMapsUrl", "Google Maps del Trabajo"],
    ["referencias", "Referencias"],
  ];

  for (const [key, label] of camposTexto) {
    const a = (anterior[key] as string | null) ?? "";
    const d = (actualizado[key] as string | null) ?? "";
    if (a !== d) {
      cambios.push({
        campo: label,
        antes: formatearValor(a),
        despues: formatearValor(d),
      });
    }
  }

  const camposFotos: Array<[keyof typeof anterior, string]> = [
    ["ciFrenteUrl", "Foto CI Frente"],
    ["ciDorsoUrl", "Foto CI Dorso"],
    ["casaFotoUrl", "Foto Casa"],
  ];

  for (const [key, label] of camposFotos) {
    const a = (anterior[key] as string | null) ?? "";
    const d = (actualizado[key] as string | null) ?? "";
    if (a !== d) {
      cambios.push({
        campo: label,
        antes: a ? "Con imagen" : "Sin imagen",
        despues: d ? "Imagen actualizada" : "Imagen quitada",
      });
    }
  }

  const garantesAntesStr = formatearGarantes(anterior.garantes);
  const garantesDespuesStr = formatearGarantes(actualizado.garantes);
  if (garantesAntesStr !== garantesDespuesStr) {
    cambios.push({
      campo: "Garantes",
      antes: garantesAntesStr,
      despues: garantesDespuesStr,
    });
  }

  return cambios;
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
      return NextResponse.json(
        { error: "ID de cliente invalido" },
        { status: 400 }
      );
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
      return NextResponse.json(
        { error: "Cliente no encontrado" },
        { status: 404 }
      );
    }

    const tipoDocumento =
      body?.tipoDocumento !== undefined
        ? normalizarTipoDocumento(body.tipoDocumento)
        : normalizarTipoDocumento(anterior.tipoDocumento);

    const ci =
      body?.ci !== undefined
        ? body.ci
          ? String(body.ci)
              .replace(tipoDocumento === "RUC" ? /[^\d-]/g : /[^\d]/g, "")
              .trim() || null
          : null
        : anterior.ci;

    const ruc =
      body?.ruc !== undefined ? normalizarRuc(body.ruc) : anterior.ruc;

    // Validar que la CI/DNI/RUC no pertenezca a otro cliente distinto
    if (ci) {
      const duplicado = await prisma.cliente.findFirst({
        where: {
          ci,
          id: { not: clienteId },
        },
        select: { id: true, nombre: true, tipoDocumento: true },
      });

      if (duplicado) {
        return NextResponse.json(
          {
            error: `El documento ${duplicado.tipoDocumento || "CI"} ${ci} ya está asignado a ${duplicado.nombre} (ID #${duplicado.id}).`,
          },
          { status: 409 }
        );
      }
    }

    // Validar que el RUC no pertenezca a otro cliente distinto
    if (ruc) {
      const duplicadoRuc = await prisma.cliente.findFirst({
        where: {
          ruc,
          id: { not: clienteId },
        },
        select: { id: true, nombre: true },
      });

      if (duplicadoRuc) {
        return NextResponse.json(
          {
            error: `El RUC ${ruc} ya está asignado a ${duplicadoRuc.nombre} (ID #${duplicadoRuc.id}).`,
          },
          { status: 409 }
        );
      }
    }

    const fechaNacimiento = optFecha(
      body,
      "fechaNacimiento",
      anterior.fechaNacimiento
    );

    const telefonosExtra =
      body?.telefonosExtra !== undefined
        ? normalizarTelefonosExtra(body.telefonosExtra)
        : anterior.telefonosExtra;

    const enviaArrayGarantes = Array.isArray(body?.garantes);
    const garantesNuevos = enviaArrayGarantes
      ? normalizarGarantes(body.garantes)
      : [];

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
              fechaNacimiento: g.fechaNacimiento,
              telefono: g.telefono,
              ciFrenteUrl: g.ciFrenteUrl,
              ciDorsoUrl: g.ciDorsoUrl,
            })),
          });
        }
      }

      return tx.cliente.update({
        where: { id: clienteId },
        data: {
          nombre,
          tipoDocumento,
          ci,
          ruc,
          fechaNacimiento,
          codigoFacturacion: optStr(
            body,
            "codigoFacturacion",
            anterior.codigoFacturacion
          ),
          telefono: optStr(body, "telefono", anterior.telefono),
          telefonosExtra,
          email: optStr(body, "email", anterior.email),
          departamento: optStr(body, "departamento", anterior.departamento),
          ciudad: optStr(body, "ciudad", anterior.ciudad),
          barrio: optStr(body, "barrio", anterior.barrio),
          direccion: optStr(body, "direccion", anterior.direccion),
          mapsUrl: optStr(body, "mapsUrl", anterior.mapsUrl),
          lugarTrabajo: optStr(body, "lugarTrabajo", anterior.lugarTrabajo),
          lugarTrabajoMapsUrl: optStr(
            body,
            "lugarTrabajoMapsUrl",
            anterior.lugarTrabajoMapsUrl
          ),
          referencias: optStr(body, "referencias", anterior.referencias),
          garanteNombre: garanteNombreLegacy,
          garanteCi: garanteCiLegacy,
          garanteTelefono: garanteTelefonoLegacy,
          ciFrenteUrl: optStr(body, "ciFrenteUrl", anterior.ciFrenteUrl),
          ciDorsoUrl: optStr(body, "ciDorsoUrl", anterior.ciDorsoUrl),
          casaFotoUrl: optStr(body, "casaFotoUrl", anterior.casaFotoUrl),
          enInforconf:
            typeof body?.enInforconf === "boolean"
              ? body.enInforconf
              : anterior.enInforconf,
          activo:
            typeof body?.activo === "boolean" ? body.activo : anterior.activo,
        },
        include: { garantes: { orderBy: { id: "asc" } } },
      });
    });

    const cambios = detectarCambiosCliente(anterior, actualizado);
    const cambioInforconf = anterior.enInforconf !== actualizado.enInforconf;

    let accion: AccionAuditoria = "EDITAR_CLIENTE";
    let descripcion = `Ficha de cliente actualizada: ${actualizado.nombre} (ID #${clienteId}).`;

    if (cambioInforconf && cambios.length === 1) {
      accion = actualizado.enInforconf
        ? "MARCAR_INFORCONF"
        : "QUITAR_INFORCONF";
      descripcion = actualizado.enInforconf
        ? `Cliente marcado en Inforconf: ${actualizado.nombre} (ID #${clienteId}).`
        : `Cliente quitado de Inforconf: ${actualizado.nombre} (ID #${clienteId}).`;
    } else if (cambios.length > 0) {
      const listaCampos = cambios.map((c) => c.campo).join(", ");
      descripcion = `Ficha de cliente actualizada: ${actualizado.nombre} (ID #${clienteId}) — Cambios: ${listaCampos}.`;
    }

    await registrarAuditoria({
      usuario: sesion.usuario,
      accion,
      entidad: "CLIENTE",
      entidadId: clienteId,
      descripcion,
      detalle: { cambios, antes: anterior, despues: actualizado },
      req,
    });

    return NextResponse.json(actualizado);
  } catch (error) {
    console.error("Error actualizando cliente:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el cliente" },
      { status: 500 }
    );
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
      return NextResponse.json(
        { error: "ID de cliente invalido" },
        { status: 400 }
      );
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
        include: {
          cobranzas: { select: { id: true, concepto: true, precio: true } },
        },
      });

      const cobranzaIds = cliente?.cobranzas.map((c) => c.id) ?? [];

      if (cobranzaIds.length > 0) {
        await tx.historialModalidad.deleteMany({
          where: { cobranzaId: { in: cobranzaIds } },
        });
        await tx.cobro.deleteMany({ where: { cobranzaId: { in: cobranzaIds } } });
        await tx.cobranza.deleteMany({ where: { clienteId } });
      }

      await tx.cliente.delete({ where: { id: clienteId } });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "ELIMINAR_CLIENTE",
        entidad: "CLIENTE",
        entidadId: clienteId,
        descripcion: `Cliente eliminado permanentemente: ${
          cliente?.nombre || `ID #${clienteId}`
        } (${cliente?.tipoDocumento || "CI"}: ${cliente?.ci || "Sin doc."}${
          cliente?.ruc ? `, RUC: ${cliente.ruc}` : ""
        }, ${cobranzaIds.length} operaciones borradas).`,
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
    return NextResponse.json(
      { error: "No se pudo eliminar el cliente" },
      { status: 500 }
    );
  }
}