import { z } from "zod";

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

const optionalStrOrNull = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

export const crearCobranzaSchema = z
  .object({
    clienteId: z.coerce.number().int().positive("Selecciona un cliente valido"),
    modalidadPagoId: z
      .union([z.coerce.number().int().nonnegative(), z.literal(""), z.null(), z.undefined()])
      .transform((val) => {
        if (val === "" || val === null || val === undefined || Number.isNaN(val)) {
          return 4;
        }
        return Number(val);
      }),
    productoId: z
      .union([z.coerce.number().int().positive(), z.literal(""), z.null(), z.undefined()])
      .transform((val) => {
        if (val === "" || val === null || val === undefined || Number.isNaN(val)) {
          return null;
        }
        return Number(val);
      }),
    categoria: optionalStrOrNull,
    concepto: z
      .string()
      .trim()
      .min(2, "Describe el producto o concepto")
      .max(180, "El concepto es demasiado largo"),
    proveedor: optionalStrOrNull,
    facturaNumero: optionalStrOrNull,
    cobrador: optionalStrOrNull,
    precio: z.coerce
      .number()
      .int()
      .positive("El precio debe ser mayor a 0"),
    costo: optionalIntOrNull,
    costoInstalacion: optionalIntOrZero,
    costoFlete: optionalIntOrZero,
    ganancia: optionalIntOrNull,
    interesMora: optionalIntOrZero,
    cantidadPagos: z.coerce
      .number()
      .int()
      .min(1, "Minimo 1 cuota")
      .max(120, "Maximo 120 cuotas"),
    fechaCompra: z.string().optional(),
    fechaInicio: z.string().optional(),
    entregaInicial: optionalIntOrZero,
    observacion: optionalStrOrNull,
  })
  .refine((data) => data.entregaInicial <= data.precio, {
    message: "La entrega inicial no puede superar el precio total",
    path: ["entregaInicial"],
  });

export const registrarCobroSchema = z.object({
  monto: z.coerce
    .number()
    .int()
    .positive("El monto debe ser mayor a Gs. 0"),
  cargoExtra: optionalIntOrZero,
  fechaCobro: z.string().optional().nullable(),
  cobrador: optionalStrOrNull,
  observacion: optionalStrOrNull,
});

export const ampliarCobranzaSchema = z.object({
  productoNuevo: z
    .string()
    .trim()
    .min(1, "Debes ingresar el nombre del nuevo producto a sumar.")
    .max(180, "El nombre del producto es demasiado largo."),
  precioAdicional: z.coerce
    .number()
    .int()
    .positive("El precio del producto adicional debe ser mayor a Gs. 0."),
  costoAdicional: optionalIntOrNull,
  entregaAdicional: optionalIntOrZero,
  nuevasCuotasRestantes: z.coerce
    .number()
    .int()
    .min(1, "Minimo 1 cuota")
    .max(120, "Maximo 120 cuotas")
    .default(1),
  modalidadPagoId: z
    .union([z.coerce.number().int().positive(), z.literal(""), z.null(), z.undefined()])
    .transform((val) => {
      if (val === "" || val === null || val === undefined || Number.isNaN(val)) {
        return null;
      }
      return Number(val);
    }),
  fechaInicio: z.string().optional().nullable(),
});

export type CrearCobranzaInput = z.infer<typeof crearCobranzaSchema>;
export type RegistrarCobroInput = z.infer<typeof registrarCobroSchema>;
export type AmpliarCobranzaInput = z.infer<typeof ampliarCobranzaSchema>;