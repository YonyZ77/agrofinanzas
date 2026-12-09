import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type AccionAuditoria =
  | "CREAR_CLIENTE"
  | "EDITAR_CLIENTE"
  | "ELIMINAR_CLIENTE"
  | "CREAR_VENTA"
  | "REGISTRAR_COBRO"
  | "APLICAR_DESCUENTO"
  | "CAMBIAR_MODALIDAD"
  | "LOGIN";

export type EntidadAuditoria = "CLIENTE" | "COBRANZA" | "COBRO" | "SISTEMA";

interface RegistrarAuditoriaParams {
  usuario: string;
  accion: AccionAuditoria;
  entidad: EntidadAuditoria;
  entidadId?: number | null;
  descripcion: string;
  detalle?: Record<string, unknown> | null;
  req?: NextRequest;
  tx?: Prisma.TransactionClient;
}

export function extraerIp(req?: NextRequest): string | null {
  if (!req) return null;
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null
  );
}

export async function registrarAuditoria({
  usuario,
  accion,
  entidad,
  entidadId = null,
  descripcion,
  detalle = null,
  req,
  tx,
}: RegistrarAuditoriaParams) {
  const db = tx ?? prisma;

  try {
    await db.auditoria.create({
      data: {
        usuario,
        accion,
        entidad,
        entidadId,
        descripcion,
        detalleJson: detalle ? (detalle as Prisma.InputJsonValue) : undefined,
        ip: extraerIp(req),
      },
    });
  } catch (error) {
    // Nunca interrumpir la operacion principal si falla el log
    console.error("Error registrando auditoria:", error);
  }
}