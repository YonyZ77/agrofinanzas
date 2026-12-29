import { NextRequest, NextResponse } from "next/server";
import { exigirSesion } from "@/lib/session-server";

export const dynamic = "force-dynamic";

function esUrlImagenPermitida(urlFinal: string, origenApp: string): boolean {
  try {
    const parsed = new URL(urlFinal);

    // Permitir rutas propias del mismo servidor (solo en http/https)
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

async function urlABase64(
  url: string
): Promise<{ mimeType: string; data: string }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error("No se pudo descargar la imagen de la cédula.");
  }
  const rawType = (res.headers.get("content-type") || "").split(";")[0].trim();
  const mimeType = rawType.startsWith("image/") ? rawType : "image/jpeg";
  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  return { mimeType, data: base64 };
}

export async function POST(req: NextRequest) {
  try {
    const sesion = await exigirSesion();
    if (sesion instanceof NextResponse) return sesion;
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Falta configurar GEMINI_API_KEY en el servidor." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const ciFrenteUrl: string | null = body?.ciFrenteUrl || null;
    const ciDorsoUrl: string | null = body?.ciDorsoUrl || null;

    if (!ciFrenteUrl && !ciDorsoUrl) {
      return NextResponse.json(
        { error: "Sube al menos la foto del frente de la cédula." },
        { status: 400 }
      );
    }

    const parts: Array<Record<string, unknown>> = [
      {
        text: `Extrae los datos de esta cédula de identidad paraguaya.
Ignora el campo "UBICACION" del dorso (es un código administrativo, no la dirección). Devuelve "direccion": null si no aparece una calle real.
Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta (sin markdown ni texto extra):
{
  "nombre": "Apellido, Nombre" o null si no se lee,
  "ci": "solo dígitos sin puntos" o null si no se lee,
  "fechaNacimiento": "YYYY-MM-DD" o null si no se lee,
  "direccion": "texto de dirección o null si no aparece"
}`,
      },
    ];

    const origen = req.nextUrl.origin;

    for (const rawUrl of [ciFrenteUrl, ciDorsoUrl]) {
      if (!rawUrl || typeof rawUrl !== "string") continue;

      const urlFinal = rawUrl.startsWith("http")
        ? rawUrl
        : `${origen}${rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`}`;

      if (!esUrlImagenPermitida(urlFinal, origen)) {
        return NextResponse.json(
          { error: "URL de imagen no permitida." },
          { status: 400 }
        );
      }

      const img = await urlABase64(urlFinal);
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    }

    const modelo = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Error de Gemini Vision:", geminiRes.status, errText);

      let detalle = `Error ${geminiRes.status} de Gemini`;
      try {
        const errJson = JSON.parse(errText);
        if (errJson?.error?.message) {
          detalle = errJson.error.message;
        }
      } catch {}

      return NextResponse.json({ error: detalle }, { status: 502 });
    }

    const geminiData = await geminiRes.json();
    const textoJson =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    const parsed = JSON.parse(textoJson);
    const ciLimpio =
      typeof parsed?.ci === "string"
        ? parsed.ci.replace(/[^\d]/g, "") || null
        : null;

    const fechaRaw =
      typeof parsed?.fechaNacimiento === "string"
        ? parsed.fechaNacimiento.trim()
        : "";
    const fechaNacimiento = /^\d{4}-\d{2}-\d{2}$/.test(fechaRaw)
      ? fechaRaw
      : null;

    return NextResponse.json({
      nombre: typeof parsed?.nombre === "string" ? parsed.nombre.trim() : null,
      ci: ciLimpio,
      fechaNacimiento,
      direccion:
        typeof parsed?.direccion === "string" ? parsed.direccion.trim() : null,
    });
  } catch (error) {
    console.error("Error en POST /api/clientes/leer-cedula:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al leer los datos de la cédula." },
      { status: 500 }
    );
  }
}