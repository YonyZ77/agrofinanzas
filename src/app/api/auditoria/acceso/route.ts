import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { exigirSesion } from "@/lib/session-server";
import { AUDITORIA_COOKIE_NAME, extraerIp } from "@/lib/auditoria";
import { AUDITORIA_MAX_AGE, crearTokenAuditoria } from "@/lib/auth";

const intentosAuditoria = new Map<string, { count: number; resetAt: number }>();
const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000; // 15 minutos

function compararSeguro(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function POST(req: NextRequest) {
  let sesion: { usuario: string };
  try {
    sesion = await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const ip = extraerIp(req) ?? "unknown";
  const ahora = Date.now();
  const registro = intentosAuditoria.get(ip);

  if (registro && registro.resetAt > ahora && registro.count >= MAX_INTENTOS) {
    const minutosRestantes = Math.ceil((registro.resetAt - ahora) / 60000);
    return NextResponse.json(
      {
        error: `Demasiados intentos. Intenta nuevamente en ${minutosRestantes} min.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const password = String(body?.password ?? "");

    if (!password) {
      return NextResponse.json(
        { error: "Ingresa la contraseña de administrador." },
        { status: 400 }
      );
    }

    const validPass = process.env.AUTH_PASSWORD;
    if (!validPass) {
      return NextResponse.json(
        { error: "Contraseña de servidor no configurada." },
        { status: 500 }
      );
    }

    if (!compararSeguro(password, validPass)) {
      const actual =
        registro && registro.resetAt > ahora
          ? { count: registro.count + 1, resetAt: registro.resetAt }
          : { count: 1, resetAt: ahora + VENTANA_MS };
      intentosAuditoria.set(ip, actual);

      return NextResponse.json(
        { error: "Contraseña de administrador incorrecta." },
        { status: 401 }
      );
    }

    intentosAuditoria.delete(ip);

    const tokenAuditoria = await crearTokenAuditoria(sesion.usuario);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(AUDITORIA_COOKIE_NAME, tokenAuditoria, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: AUDITORIA_MAX_AGE,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Error verificando acceso." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUDITORIA_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}