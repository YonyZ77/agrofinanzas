import { NextRequest, NextResponse } from "next/server";
import { exigirSesion } from "@/lib/session-server";

export const dynamic = "force-dynamic";

async function urlABase64(url: string): Promise<{ mimeType: string; data: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("No se pudo descargar la imagen de la cédula.");
  }
  const contentType = res.headers.get("content-type") || "image/jpeg";
  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  return { mimeType: contentType.split(";")[0], data: base64 };
}

export async function POST(req: NextRequest) {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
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
Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta (sin markdown ni texto extra):
{
  "nombre": "Apellido, Nombre" o null si no se lee,
  "ci": "solo dígitos sin puntos" o null si no se lee,
  "direccion": "texto de dirección o null si no aparece"
}`,
      },
    ];

    const origen = req.nextUrl.origin;

    if (ciFrenteUrl) {
      const urlFinal = ciFrenteUrl.startsWith("http")
        ? ciFrenteUrl
        : `${origen}${ciFrenteUrl}`;
      const img = await urlABase64(urlFinal);
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    }

    if (ciDorsoUrl) {
      const urlFinal = ciDorsoUrl.startsWith("http")
        ? ciDorsoUrl
        : `${origen}${ciDorsoUrl}`;
      const img = await urlABase64(urlFinal);
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      console.error("Error de Gemini Vision:", errText);
      return NextResponse.json(
        { error: "No se pudo analizar la imagen con IA." },
        { status: 502 }
      );
    }

    const geminiData = await geminiRes.json();
    const textoJson =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    const parsed = JSON.parse(textoJson);
    const ciLimpio =
      typeof parsed?.ci === "string"
        ? parsed.ci.replace(/[^\d]/g, "") || null
        : null;

    return NextResponse.json({
      nombre: typeof parsed?.nombre === "string" ? parsed.nombre.trim() : null,
      ci: ciLimpio,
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