import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";
import { registrarAuditoria } from "@/lib/auditoria";

const optionalStrOrNull = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const optionalIntOrNull = z
  .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === "" || val === null || Number.isNaN(val)) return null;
    return Math.round(Number(val));
  });

const optionalIntOrZero = z
  .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === "" || val === null || Number.isNaN(val)) return 0;
    return Math.round(Number(val));
  });

const editarProductoSchema = z.object({
  codigo: optionalStrOrNull,
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(180, "El nombre es demasiado largo.")
    .optional(),
  categoria: optionalStrOrNull,
  proveedor: optionalStrOrNull,
  descripcion: optionalStrOrNull,
  costo: optionalIntOrNull,
  costoInstalacion: optionalIntOrZero,
  costoFlete: optionalIntOrZero,
  precio: z.coerce
    .number()
    .int()
    .positive("El precio de venta debe ser mayor a Gs. 0.")
    .optional(),
  stock: optionalIntOrZero,
  activo: z.boolean().optional(),
});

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
    const productoId = Number(id);
    if (!Number.isInteger(productoId) || productoId <= 0) {
      return NextResponse.json(
        { error: "ID de producto inválido." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = editarProductoSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Datos del producto inválidos.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const actual = await prisma.producto.findUnique({
      where: { id: productoId },
    });
    if (!actual) {
      return NextResponse.json(
        { error: "Producto no encontrado." },
        { status: 404 }
      );
    }

    const data = parsed.data;

    if (data.codigo && data.codigo !== actual.codigo) {
      const duplicado = await prisma.producto.findFirst({
        where: { codigo: data.codigo, id: { not: productoId } },
        select: { id: true, nombre: true },
      });
      if (duplicado) {
        return NextResponse.json(
          {
            error: `El código "${data.codigo}" ya está asignado a ${duplicado.nombre}.`,
          },
          { status: 409 }
        );
      }
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      const updated = await tx.producto.update({
        where: { id: productoId },
        data: {
          ...(data.codigo !== undefined ? { codigo: data.codigo } : {}),
          ...(data.nombre !== undefined ? { nombre: data.nombre } : {}),
          ...(data.categoria !== undefined ? { categoria: data.categoria } : {}),
          ...(data.proveedor !== undefined ? { proveedor: data.proveedor } : {}),
          ...(data.descripcion !== undefined
            ? { descripcion: data.descripcion }
            : {}),
          ...(data.costo !== undefined ? { costo: data.costo } : {}),
          ...(data.costoInstalacion !== undefined
            ? { costoInstalacion: data.costoInstalacion }
            : {}),
          ...(data.costoFlete !== undefined ? { costoFlete: data.costoFlete } : {}),
          ...(data.precio !== undefined ? { precio: data.precio } : {}),
          ...(data.stock !== undefined ? { stock: data.stock } : {}),
          ...(data.activo !== undefined ? { activo: data.activo } : {}),
        },
        include: {
          _count: { select: { cobranzas: true } },
        },
      });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "EDITAR_PRODUCTO",
        entidad: "PRODUCTO",
        entidadId: productoId,
        descripcion: `Producto actualizado: "${updated.nombre}" (ID #${productoId}).`,
        detalle: { antes: actual, despues: updated },
        req,
        tx,
      });

      return updated;
    });

    return NextResponse.json(actualizado);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ya existe otro producto con ese código / SKU." },
        { status: 409 }
      );
    }
    console.error("Error actualizando producto:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el producto." },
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
    const productoId = Number(id);
    if (!Number.isInteger(productoId) || productoId <= 0) {
      return NextResponse.json(
        { error: "ID de producto inválido." },
        { status: 400 }
      );
    }

    const existente = await prisma.producto.findUnique({
      where: { id: productoId },
      include: { _count: { select: { cobranzas: true } } },
    });
    if (!existente) {
      return NextResponse.json(
        { error: "Producto no encontrado." },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.producto.delete({ where: { id: productoId } });

      await registrarAuditoria({
        usuario: sesion.usuario,
        accion: "ELIMINAR_PRODUCTO",
        entidad: "PRODUCTO",
        entidadId: productoId,
        descripcion: `Producto eliminado: "${existente.nombre}" (ID #${productoId}, ${existente._count.cobranzas} ventas desvinculadas).`,
        detalle: { productoEliminado: existente },
        req,
        tx,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error eliminando producto:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar el producto." },
      { status: 500 }
    );
  }
}
