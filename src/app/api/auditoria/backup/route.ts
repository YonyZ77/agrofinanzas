import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { exigirAdmin } from "@/lib/session-server";

export const dynamic = "force-dynamic";

function obtenerFechaParaguayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function extraerNombreArchivoDeUrl(url: string, fallback: string): string {
  try {
    const pathname = new URL(url).pathname;
    const nombre = pathname.split("/").pop();
    const limpio = nombre && nombre.includes(".") ? nombre : fallback;
    return limpio.replace(/[^a-zA-Z0-9._-]/g, "_");
  } catch {
    const nombre = url.split("/").pop();
    const limpio = nombre && nombre.includes(".") ? nombre : fallback;
    return limpio.replace(/[^a-zA-Z0-9._-]/g, "_");
  }
}

function esUrlImagenPermitida(urlFinal: string, origenApp: string): boolean {
  try {
    const parsed = new URL(urlFinal);

    // Permitir rutas propias del mismo servidor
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

export async function GET(req: NextRequest) {
  try {
    const res = await exigirAdmin();
    if (res instanceof NextResponse) return res;
  } catch {
    return NextResponse.json(
      { error: "Acceso denegado. Se requiere rol ADMIN." },
      { status: 403 }
    );
  }

  try {
    const [
      modalidades,
      clientes,
      garantes,
      cobranzas,
      cobros,
      historialModalidad,
      auditoria,
    ] = await Promise.all([
      prisma.modalidadPago.findMany({ orderBy: { id: "asc" } }),
      prisma.cliente.findMany({ orderBy: { id: "asc" } }),
      prisma.garante.findMany({ orderBy: { id: "asc" } }),
      prisma.cobranza.findMany({ orderBy: { id: "asc" } }),
      prisma.cobro.findMany({ orderBy: { id: "asc" } }),
      prisma.historialModalidad.findMany({ orderBy: { id: "asc" } }),
      prisma.auditoria.findMany({ orderBy: { id: "desc" } }),
    ]);

    const zip = new JSZip();
    const carpetaImagenes = zip.folder("imagenes");
    const erroresDescarga: Array<{
      entidad: "cliente" | "garante";
      id: number;
      tipo: string;
      url: string;
      motivo: string;
    }> = [];

    const tareasImagenes: Array<{
      entidad: "cliente" | "garante";
      id: number;
      tipo: "ciFrente" | "ciDorso" | "casaFoto";
      url: string;
      nombreArchivo: string;
    }> = [];

    const clientesConMapaLocal = clientes.map((c) => {
      const imagenesLocales: {
        ciFrente: string | null;
        ciDorso: string | null;
        casaFoto: string | null;
      } = {
        ciFrente: null,
        ciDorso: null,
        casaFoto: null,
      };

      const campos: Array<{
        tipo: "ciFrente" | "ciDorso" | "casaFoto";
        url: string | null;
      }> = [
        { tipo: "ciFrente", url: c.ciFrenteUrl },
        { tipo: "ciDorso", url: c.ciDorsoUrl },
        { tipo: "casaFoto", url: c.casaFotoUrl },
      ];

      for (const item of campos) {
        if (!item.url) continue;
        const baseName = extraerNombreArchivoDeUrl(
          item.url,
          `${item.tipo}.jpg`
        );
        const nombreArchivo = `cliente_${c.id}_${item.tipo}_${baseName}`;
        imagenesLocales[item.tipo] = `imagenes/${nombreArchivo}`;
        tareasImagenes.push({
          entidad: "cliente",
          id: c.id,
          tipo: item.tipo,
          url: item.url,
          nombreArchivo,
        });
      }

      return {
        ...c,
        imagenesLocales,
      };
    });

    const garantesConMapaLocal = garantes.map((g) => {
      const imagenesLocales: {
        ciFrente: string | null;
        ciDorso: string | null;
      } = {
        ciFrente: null,
        ciDorso: null,
      };

      const campos: Array<{
        tipo: "ciFrente" | "ciDorso";
        url: string | null;
      }> = [
        { tipo: "ciFrente", url: g.ciFrenteUrl },
        { tipo: "ciDorso", url: g.ciDorsoUrl },
      ];

      for (const item of campos) {
        if (!item.url) continue;
        const baseName = extraerNombreArchivoDeUrl(
          item.url,
          `${item.tipo}.jpg`
        );
        const nombreArchivo = `garante_${g.id}_${item.tipo}_${baseName}`;
        imagenesLocales[item.tipo] = `imagenes/${nombreArchivo}`;
        tareasImagenes.push({
          entidad: "garante",
          id: g.id,
          tipo: item.tipo,
          url: item.url,
          nombreArchivo,
        });
      }

      return {
        ...g,
        imagenesLocales,
      };
    });

    const origenApp =
      (process.env.NEXT_PUBLIC_APP_URL || "").trim() || req.nextUrl.origin;

    // Descargar imágenes en lotes de 10 con allowlist anti-SSRF y timeout
    const TAMANO_LOTE = 10;
    for (let i = 0; i < tareasImagenes.length; i += TAMANO_LOTE) {
      const lote = tareasImagenes.slice(i, i + TAMANO_LOTE);
      await Promise.all(
        lote.map(async (tarea) => {
          try {
            const urlFinal = tarea.url.startsWith("http")
              ? tarea.url
              : `${origenApp}${tarea.url.startsWith("/") ? tarea.url : `/${tarea.url}`}`;

            if (!esUrlImagenPermitida(urlFinal, origenApp)) {
              erroresDescarga.push({
                entidad: tarea.entidad,
                id: tarea.id,
                tipo: tarea.tipo,
                url: tarea.url,
                motivo: "URL bloqueada por política de seguridad",
              });
              return;
            }

            const res = await fetch(urlFinal, {
              signal: AbortSignal.timeout(15000),
            });
            if (!res.ok) {
              erroresDescarga.push({
                entidad: tarea.entidad,
                id: tarea.id,
                tipo: tarea.tipo,
                url: tarea.url,
                motivo: `HTTP ${res.status}`,
              });
              return;
            }

            const buffer = await res.arrayBuffer();
            carpetaImagenes?.file(tarea.nombreArchivo, buffer);
          } catch {
            erroresDescarga.push({
              entidad: tarea.entidad,
              id: tarea.id,
              tipo: tarea.tipo,
              url: tarea.url,
              motivo: "Timeout o error de red",
            });
          }
        })
      );
    }

    const payloadBackup = {
      version: "2.2",
      exportadoEn: new Date().toISOString(),
      resumen: {
        clientes: clientes.length,
        garantes: garantes.length,
        cobranzas: cobranzas.length,
        cobros: cobros.length,
        imagenesEmpaquetadas: tareasImagenes.length - erroresDescarga.length,
        imagenesFallidas: erroresDescarga.length,
      },
      erroresDescarga,
      data: {
        modalidades,
        clientes: clientesConMapaLocal,
        garantes: garantesConMapaLocal,
        cobranzas,
        cobros,
        historialModalidad,
        auditoria,
      },
    };

    zip.file("backup.json", JSON.stringify(payloadBackup, null, 2));

    const zipArrayBuffer = await zip.generateAsync({
      type: "arraybuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    const fechaStr = obtenerFechaParaguayIso();

    return new NextResponse(zipArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="agrofinanzas_backup_${fechaStr}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error generando backup ZIP:", error);
    return NextResponse.json(
      { error: "No se pudo generar el archivo ZIP de respaldo." },
      { status: 500 }
    );
  }
}