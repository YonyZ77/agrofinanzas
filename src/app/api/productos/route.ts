import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

const optionalStrOrNull = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const optionalIntOrNull = z
  .union([
    z.coerce.number().int().nonnegative(),
    z.literal(""),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === "" || val === null || val === undefined || Number.isNaN(val)) {
      return null;
    }
    return Math.round(Number(val));
  });

const optionalIntOrZero = z
  .union([
    z.coerce.number().int().nonnegative(),
    z.literal(""),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === "" || val === null || val === undefined || Number.isNaN(val)) {
      return 0;
    }
    return Math.round(Number(val));
  });

const crearProductoSchema = z.object({
  codigo: optionalStrOrNull,
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(180, "El nombre es demasiado largo."),
  categoria: optionalStrOrNull,
  proveedor: optionalStrOrNull,
  descripcion: optionalStrOrNull,
  costo: optionalIntOrNull,
  costoInstalacion: optionalIntOrZero,
  costoFlete: optionalIntOrZero,
  precio: z.coerce
    .number()
    .int()
    .positive("El precio de venta debe ser mayor a Gs. 0."),
  stock: optionalIntOrZero,
  activo: z.boolean().optional().default(true),
});

export async function GET(req: NextRequest) {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const activoParam = req.nextUrl.searchParams.get("activo");
    const q = (req.nextUrl.searchParams.get("q") || "").trim();

    const where: Prisma.ProductoWhereInput = {};
    if (activoParam === "true") where.activo = true;
    else if (activoParam === "false") where.activo = false;

    if (q) {
      where.OR = [
        { nombre: { contains: q, mode: "insensitive" } },
        { codigo: { contains: q, mode: "insensitive" } },
        { categoria: { contains: q, mode: "insensitive" } },
        { proveedor: { contains: q, mode: "insensitive" } },
      ];
    }

    const productos = await prisma.producto.findMany({
      where,
      include: {
        _count: { select: { cobranzas: true } },
      },
      orderBy: [{ activo: "desc" }, { nombre: "asc" }],
    });

    return NextResponse.json(productos);
  } catch (error) {
    console.error("Error listando productos:", error);
    return NextResponse.json(
      { error: "No se pudieron obtener los productos." },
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
    const parsed = crearProductoSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos del producto inválidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const data = parsed.data;

    if (data.codigo) {
      const existente = await prisma.producto.findUnique({
        where: { codigo: data.codigo },
        select: { id: true, nombre: true },
      });
      if (existente) {
        return NextResponse.json(
          {
            error: `Ya existe un producto con el código "${data.codigo}": ${existente.nombre}.`,
          },
          { status: 409 }
        );
      }
    }

    const producto = await prisma.$transaction(async (tx) => {
      const creado = await tx.producto.create({
        data: {
          codigo: data.codigo,
          nombre: data.nombre,
          categoria: data.categoria,
          proveedor: data.proveedor,
          descripcion: data.descripcion,
          costo: data.costo,
          costoInstalacion: data.costoInstalacion,
          costoFlete: data.costoFlete,
          precio: data.precio,
          stock: data.stock,
          activo: data.activo,
        },
        include: {
          _count: { select: { cobranzas: true } },
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "CREAR_PRODUCTO",
        entidad: "PRODUCTO",
        entidadId: creado.id,
        descripcion: `Producto creado: "${creado.nombre}" (Gs. ${creado.precio.toLocaleString("es-PY")}, stock: ${creado.stock}).`,
        detalle: { productoCreado: creado },
        req,
        tx,
      });

      return creado;
    });

    return NextResponse.json(producto, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe un producto con ese código / SKU." },
        { status: 409 }
      );
    }
    console.error("Error creando producto:", error);
    return NextResponse.json(
      { error: "No se pudo crear el producto." },
      { status: 500 }
    );
  }
}
