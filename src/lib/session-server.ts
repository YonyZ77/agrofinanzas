import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verificarTokenSesion } from "./auth";

export async function exigirSesion() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const sesion = await verificarTokenSesion(token);

  if (!sesion) {
    throw new Error("NO_AUTORIZADO");
  }

  return sesion;
}

export async function exigirAdmin() {
  const sesion = await exigirSesion();
  const adminUser = process.env.AUTH_USER;

  if (!adminUser || sesion.usuario !== adminUser) {
    throw new Error("SOLO_ADMIN");
  }

  return sesion;
}