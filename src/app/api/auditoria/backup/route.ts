import { NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { exigirSesion } from "@/lib/session-server";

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
    return nombre && nombre.includes(".") ? nombre : fallback;
  } catch {
    const nombre = url.split("/").pop();
    return nombre && nombre.includes(".") ? nombre : fallback;
  }
}

export async function GET() {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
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
      clienteId: number;
      tipo: string;
      url: string;
    }> = [];

    const tareasImagenes: Array<{
      clienteId: number;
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
        const nombreArchivo = extraerNombreArchivoDeUrl(
          item.url,
          `cliente_${c.id}_${item.tipo}.jpg`
        );
        imagenesLocales[item.tipo] = `imagenes/${nombreArchivo}`;
        tareasImagenes.push({
          clienteId: c.id,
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

    // Descargar imagenes en lotes de 10 para no saturar conexiones
    const TAMANO_LOTE = 10;
    for (let i = 0; i < tareasImagenes.length; i += TAMANO_LOTE) {
      const lote = tareasImagenes.slice(i, i + TAMANO_LOTE);
      await Promise.all(
        lote.map(async (tarea) => {
          try {
            const urlFinal = tarea.url.startsWith("http")
              ? tarea.url
              : `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}${tarea.url}`;

            const res = await fetch(urlFinal);
            if (!res.ok) {
              erroresDescarga.push({
                clienteId: tarea.clienteId,
                tipo: tarea.tipo,
                url: tarea.url,
              });
              return;
            }

            const buffer = await res.arrayBuffer();
            carpetaImagenes?.file(tarea.nombreArchivo, buffer);
          } catch {
            erroresDescarga.push({
              clienteId: tarea.clienteId,
              tipo: tarea.tipo,
              url: tarea.url,
            });
          }
        })
      );
    }

    const payloadBackup = {
      version: "2.1",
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
        garantes,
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