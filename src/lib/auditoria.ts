import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const AUDITORIA_COOKIE_NAME = "agrofinanzas_auditoria_unlock";

export type AccionAuditoria =
  | "REGISTRAR_COBRO"
  | "EDITAR_COBRO"
  | "CREAR_VENTA"
  | "EDITAR_COBRANZA"
  | "AMPLIAR_COBRANZA"
  | "REVERTIR_AMPLIACION"
  | "APLICAR_DESCUENTO"
  | "REVERTIR_COBRO"
  | "REVERTIR_DESCUENTO"
  | "CREAR_CLIENTE"
  | "EDITAR_CLIENTE"
  | "ELIMINAR_CLIENTE"
  | "MARCAR_INFORCONF"
  | "QUITAR_INFORCONF"
  | "CAMBIAR_MODALIDAD"
  | "CREAR_PRODUCTO"
  | "EDITAR_PRODUCTO"
  | "ELIMINAR_PRODUCTO";

export type EntidadAuditoria =
  | "CLIENTE"
  | "COBRANZA"
  | "COBRO"
  | "PRODUCTO"
  | "SISTEMA";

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
    console.error("Error registrando auditoria:", error);
    throw error;
  }
}