import { z } from "zod";

const optionalStrOrNull = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

const optionalCiOrNull = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (!val) return null;
    const limpio = val.replace(/[^\d]/g, "").trim();
    return limpio.length > 0 ? limpio : null;
  });

export const garanteSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre del garante es obligatorio"),
  ci: optionalCiOrNull,
  fechaNacimiento: optionalStrOrNull,
  telefono: optionalStrOrNull,
  ciFrenteUrl: optionalStrOrNull,
  ciDorsoUrl: optionalStrOrNull,
});

export const clienteSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120, "El nombre es demasiado largo"),
  tipoDocumento: z.enum(["CI", "RUC", "DNI"]).optional().default("CI"),
  ci: optionalCiOrNull,
  ruc: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (!val) return null;
      const limpio = val.replace(/[^\d-]/g, "").trim();
      return limpio.length > 0 ? limpio : null;
    }),
  fechaNacimiento: optionalStrOrNull,
  codigoFacturacion: optionalStrOrNull,
  telefono: optionalStrOrNull,
  telefonosExtra: z
    .array(z.string().trim())
    .optional()
    .default([])
    .transform((arr) => arr.filter((t) => t.length > 0)),
  email: optionalStrOrNull,
  departamento: optionalStrOrNull,
  ciudad: optionalStrOrNull,
  barrio: optionalStrOrNull,
  direccion: optionalStrOrNull,
  mapsUrl: optionalStrOrNull,
  lugarTrabajo: optionalStrOrNull,
  lugarTrabajoMapsUrl: optionalStrOrNull,
  referencias: optionalStrOrNull,
  garantes: z.array(garanteSchema).optional(),
  garanteNombre: optionalStrOrNull,
  garanteCi: optionalCiOrNull,
  garanteTelefono: optionalStrOrNull,
  enInforconf: z.boolean().optional().default(false),
  ciFrenteUrl: optionalStrOrNull,
  ciDorsoUrl: optionalStrOrNull,
  casaFotoUrl: optionalStrOrNull,
  activo: z.boolean().optional().default(true),
});

export type ClienteInput = z.infer<typeof clienteSchema>;