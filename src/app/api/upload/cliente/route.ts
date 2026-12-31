import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { exigirSesion } from "@/lib/session-server";
import { detectarMimeImagen } from "@/lib/security";

const TIPOS_PERMITIDOS = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const BUCKET_NAME = "clientes-docs";

export async function POST(req: NextRequest) {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Faltan variables NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
    return NextResponse.json(
      { error: "Storage no configurado en el servidor." },
      { status: 500 }
    );
  }

  try {
    const formData = await req.formData();
    const archivo = formData.get("file");
    const tipo = String(formData.get("tipo") || "doc").replace(/[^a-z0-9_-]/gi, "");

    if (!(archivo instanceof File)) {
      return NextResponse.json({ error: "No se recibio ninguna imagen" }, { status: 400 });
    }

    if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
      return NextResponse.json(
        { error: "Formato no valido. Usa JPG, PNG o WebP." },
        { status: 400 }
      );
    }

    if (archivo.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "La imagen supera el limite de 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await archivo.arrayBuffer();
    const mimeReal = detectarMimeImagen(bytes);
    if (!mimeReal) {
      return NextResponse.json(
        { error: "El archivo no es una imagen JPG, PNG o WebP válida." },
        { status: 400 }
      );
    }

    const ext =
      mimeReal === "image/png"
        ? "png"
        : mimeReal === "image/webp"
        ? "webp"
        : "jpg";

    const rutaStorage = `clientes/${Date.now()}_${tipo}_${crypto
      .randomBytes(6)
      .toString("hex")}.${ext}`;

    const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${BUCKET_NAME}/${rutaStorage}`;

    const resUpload = await fetch(uploadEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        "Content-Type": mimeReal,
        "x-upsert": "true",
      },
      body: bytes,
    });

    if (!resUpload.ok) {
      const detalleError = await resUpload.text();
      console.error("Error de Supabase Storage:", detalleError);
      return NextResponse.json(
        { error: "No se pudo subir la imagen a Supabase Storage." },
        { status: 502 }
      );
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${rutaStorage}`;
    return NextResponse.json({ url: publicUrl });
  } catch (error) {
    console.error("Error subiendo imagen de cliente:", error);
    return NextResponse.json(
      { error: "Error inesperado al procesar la imagen." },
      { status: 500 }
    );
  }
}