import fs from "node:fs";
import path from "node:path";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const BUCKET = process.env.SUPABASE_BUCKET || "";
const OUT_DIR = process.env.OUT_DIR || "./backup_tmp/storage";

if (!SUPABASE_URL || !SERVICE_KEY || !BUCKET) {
  console.error("Faltan variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o SUPABASE_BUCKET.");
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function listarCarpeta(prefix = "") {
  const todos = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        prefix,
        limit,
        offset,
        sortBy: { column: "name", order: "asc" },
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Error listando "${prefix}": ${res.status} ${txt}`);
    }

    const items = await res.json();
    if (!Array.isArray(items) || items.length === 0) break;

    for (const item of items) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      // En Supabase Storage, las carpetas tienen id === null
      if (item.id === null) {
        const sub = await listarCarpeta(fullPath);
        todos.push(...sub);
      } else {
        todos.push(fullPath);
      }
    }

    if (items.length < limit) break;
    offset += limit;
  }

  return todos;
}

async function descargarArchivo(filePath) {
  const encoded = filePath
    .split("/")
    .map((p) => encodeURIComponent(p))
    .join("/");

  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encoded}`, {
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  });

  if (!res.ok) {
    console.warn(`No se pudo descargar ${filePath}: ${res.status}`);
    return false;
  }

  const dest = path.join(OUT_DIR, filePath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buffer);
  return true;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(`Listando archivos del bucket "${BUCKET}"...`);
  const archivos = await listarCarpeta("");
  console.log(`Encontrados: ${archivos.length} archivos.`);

  let ok = 0;
  for (const filePath of archivos) {
    if (await descargarArchivo(filePath)) ok++;
  }
  console.log(`Descargados: ${ok}/${archivos.length} archivos en ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});