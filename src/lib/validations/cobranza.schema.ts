import { z } from "zod";

export const crearCobranzaSchema = z.object({
  clienteId: z.coerce.number().int().positive("Selecciona un cliente valido"),
  modalidadPagoId: z.coerce.number().int().positive("Selecciona una modalidad"),
  concepto: z
    .string()
    .trim()
    .min(2, "Describe el producto o concepto")
    .max(180, "El concepto es demasiado largo"),
  precio: z.coerce.number().int().positive("El precio debe ser mayor a 0"),
  costo: z
    .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null(), z.undefined()])
    .transform((val) => {
      if (val === "" || val === null || val === undefined || Number.isNaN(val)) return null;
      return Number(val);
    }),
  cantidadPagos: z.coerce
    .number()
    .int()
    .min(1, "Minimo 1 cuota")
    .max(120, "Maximo 120 cuotas"),
  fechaCompra: z.string().optional(),
  fechaInicio: z.string().optional(),
  entregaInicial: z
    .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null(), z.undefined()])
    .transform((val) => {
      if (val === "" || val === null || val === undefined || Number.isNaN(val)) return 0;
      return Number(val);
    }),
  observacion: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const registrarCobroSchema = z.object({
  monto: z.coerce.number().int().positive("El monto debe ser mayor a 0"),
  cargoExtra: z
    .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null(), z.undefined()])
    .transform((val) => {
      if (val === "" || val === null || val === undefined || Number.isNaN(val)) return 0;
      return Number(val);
    }),
  fechaCobro: z.string().optional(),
  observacion: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type CrearCobranzaInput = z.infer<typeof crearCobranzaSchema>;
export type RegistrarCobroInput = z.infer<typeof registrarCobroSchema>;