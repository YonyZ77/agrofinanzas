import { NextRequest, NextResponse } from "next/server";
import {
  crearTokenSesion,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
} from "@/lib/auth";

const intentosFallidos = new Map<string, { count: number; resetAt: number }>();
const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000; // 15 minutos

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const ahora = Date.now();
  const registro = intentosFallidos.get(ip);

  if (registro && registro.resetAt > ahora && registro.count >= MAX_INTENTOS) {
    const minutosRestantes = Math.ceil((registro.resetAt - ahora) / 60000);
    return NextResponse.json(
      { error: `Demasiados intentos. Intenta nuevamente en ${minutosRestantes} min.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const usuario = String(body?.usuario ?? "").trim();
    const password = String(body?.password ?? "");

    const adminUser = process.env.AUTH_USER;
    const adminPass = process.env.AUTH_PASSWORD;
    const editorUser = process.env.EDITOR_USER;
    const editorPass = process.env.EDITOR_PASSWORD;

    if (!adminUser || !adminPass) {
      return NextResponse.json(
        { error: "Credenciales de servidor no configuradas" },
        { status: 500 }
      );
    }

    const esAdmin = usuario === adminUser && password === adminPass;
    const esEditor = Boolean(
      editorUser && editorPass && usuario === editorUser && password === editorPass
    );

    if (!esAdmin && !esEditor) {
      const actual =
        registro && registro.resetAt > ahora
          ? { count: registro.count + 1, resetAt: registro.resetAt }
          : { count: 1, resetAt: ahora + VENTANA_MS };
      intentosFallidos.set(ip, actual);

      return NextResponse.json(
        { error: "Usuario o contrasena incorrectos" },
        { status: 401 }
      );
    }

    // Limpiar contador tras inicio exitoso
    intentosFallidos.delete(ip);

    const rol = esAdmin ? "ADMIN" : "EDITOR";
    const token = await crearTokenSesion(usuario);
    const res = NextResponse.json({ ok: true, usuario, rol });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Error procesando el inicio de sesion" },
      { status: 500 }
    );
  }
}