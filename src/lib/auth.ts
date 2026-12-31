const encoder = new TextEncoder();

export const SESSION_COOKIE_NAME = "agrofinanzas_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 dias

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET no configurado o demasiado corto en produccion.");
    }
    return "agrofinanzas_solo_desarrollo_local_minimo_32_caracteres";
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signPayload(payloadB64: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  return toBase64Url(new Uint8Array(signature));
}

export async function crearTokenSesion(usuario: string): Promise<string> {
  const payload = JSON.stringify({
    u: usuario,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  });
  const payloadB64 = toBase64Url(encoder.encode(payload));
  const sig = await signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verificarTokenSesion(
  token?: string | null
): Promise<{ usuario: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  const expectedSig = await signPayload(payloadB64);
  if (!constantTimeEqual(sig, expectedSig)) return null;

  try {
    const jsonStr = new TextDecoder().decode(fromBase64Url(payloadB64));
    const data = JSON.parse(jsonStr) as { u?: string; exp?: number; scope?: string };
    if (!data.u || !data.exp || Date.now() > data.exp) return null;
    if (data.scope && data.scope !== "session") return null;
    return { usuario: data.u };
  } catch {
    return null;
  }
}

export const AUDITORIA_MAX_AGE = 60 * 30; // 30 minutos

export async function crearTokenAuditoria(usuario: string): Promise<string> {
  const payload = JSON.stringify({
    u: usuario,
    scope: "auditoria",
    exp: Date.now() + AUDITORIA_MAX_AGE * 1000,
  });
  const payloadB64 = toBase64Url(encoder.encode(payload));
  const sig = await signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verificarTokenAuditoria(
  token?: string | null
): Promise<{ usuario: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  const expectedSig = await signPayload(payloadB64);
  if (!constantTimeEqual(sig, expectedSig)) return null;

  try {
    const jsonStr = new TextDecoder().decode(fromBase64Url(payloadB64));
    const data = JSON.parse(jsonStr) as {
      u?: string;
      exp?: number;
      scope?: string;
    };
    if (
      !data.u ||
      !data.exp ||
      data.scope !== "auditoria" ||
      Date.now() > data.exp
    ) {
      return null;
    }
    return { usuario: data.u };
  } catch {
    return null;
  }
}