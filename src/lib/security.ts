/**
 * Valida que una URL de imagen pertenezca al mismo origen de la app
 * o al bucket HTTPS configurado en Supabase Storage (protección anti-SSRF).
 */
export function esUrlImagenPermitida(
  urlFinal: string,
  origenApp: string
): boolean {
  try {
    const parsed = new URL(urlFinal);

    // Permitir rutas propias del mismo servidor (solo http/https)
    if (
      parsed.origin === origenApp &&
      (parsed.protocol === "http:" || parsed.protocol === "https:")
    ) {
      return true;
    }

    // Permitir únicamente HTTPS del bucket configurado en Supabase Storage
    const supabaseBase = (
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      ""
    ).trim();
    if (!supabaseBase) return false;

    const base = new URL(supabaseBase);
    const bucket = (process.env.SUPABASE_BUCKET || "clientes-docs").trim();

    if (parsed.protocol !== "https:" || parsed.origin !== base.origin) {
      return false;
    }

    const path = parsed.pathname;
    return (
      path.startsWith(`/storage/v1/object/public/${bucket}/`) ||
      path.startsWith(`/storage/v1/object/sign/${bucket}/`) ||
      path.startsWith(`/storage/v1/object/${bucket}/`)
    );
  } catch {
    return false;
  }
}

/**
 * Detecta el tipo real de una imagen por sus magic bytes (no confía en Content-Type del cliente).
 */
export function detectarMimeImagen(
  buffer: ArrayBuffer
): "image/jpeg" | "image/png" | "image/webp" | null {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}
