import { NextRequest, NextResponse } from "next/server";
import { exigirSesion } from "@/lib/session-server";
import { AUDITORIA_COOKIE_NAME } from "@/lib/auditoria";

export async function POST(req: NextRequest) {
  try {
    await exigirSesion();
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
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

    if (password !== validPass) {
      return NextResponse.json(
        { error: "Contraseña de administrador incorrecta." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(AUDITORIA_COOKIE_NAME, "1", {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 30,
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