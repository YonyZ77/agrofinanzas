import { z } from "zod";

export const clienteSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(120, "El nombre es demasiado largo"),
  ci: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const limpio = val.replace(/\./g, "").trim();
      return limpio.length > 0 ? limpio : null;
    }),
  telefono: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  direccion: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  activo: z.boolean().optional().default(true),
});

export type ClienteInput = z.infer<typeof clienteSchema>;