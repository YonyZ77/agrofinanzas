import fs from "fs";
import path from "path";

const filePath = path.resolve(process.cwd(), process.argv[2] || "agrofinanza.json");
const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
const clientes = Array.isArray(data) ? data : data.clientes || [];

const keysCliente = new Set<string>();
const keysCobranza = new Set<string>();
const keysCobro = new Set<string>();
const modalidades = new Map<string, number>();

let conObsCliente = 0;
let conImagen = 0;
let conHoraCobro = 0;
let conCargos = 0;
const muestrasObsCosto: string[] = [];
const muestrasTelRaros: string[] = [];

for (const c of clientes) {
  Object.keys(c).forEach((k) => keysCliente.add(k));
  if (c.obs?.trim()) conObsCliente++;

  for (const campo of [c.celular, c.telefono]) {
    if (campo && /[a-zA-Z]/.test(String(campo))) {
      if (muestrasTelRaros.length < 10) muestrasTelRaros.push(`${c.nombre}: "${campo}"`);
    }
  }

  for (const cob of c.cobranzas || []) {
    Object.keys(cob).forEach((k) => keysCobranza.add(k));
    const mod = String(cob.idModalidadPago ?? "null");
    modalidades.set(mod, (modalidades.get(mod) ?? 0) + 1);
    if (cob.imagenBase64) conImagen++;
    if (cob.obs && /\d{5,}|\d{1,3}\.\d{3}/.test(cob.obs) && muestrasObsCosto.length < 15) {
      muestrasObsCosto.push(`[${cob.nombre}] obs: "${cob.obs}" (precio: ${cob.precio})`);
    }

    for (const p of cob.cobros || []) {
      Object.keys(p).forEach((k) => keysCobro.add(k));
      if (p.horaCobro) conHoraCobro++;
      if (Array.isArray(p.cargos) && p.cargos.length > 0) conCargos++;
    }
  }
}

console.log("Clientes:", clientes.length);
console.log("\nKeys Cliente:", [...keysCliente]);
console.log("Keys Cobranza:", [...keysCobranza]);
console.log("Keys Cobro:", [...keysCobro]);

console.log("\nModalidades crudas (idModalidadPago -> cantidad):");
for (const [k, v] of modalidades) console.log(`  ${k}: ${v}`);

console.log("\nDatos que el script actual no guarda tal cual:");
console.log(`  Clientes con obs: ${conObsCliente}`);
console.log(`  Cobranzas con imagenBase64: ${conImagen}`);
console.log(`  Cobros con horaCobro: ${conHoraCobro}`);
console.log(`  Cobros con cargos[]: ${conCargos}`);

console.log("\nMuestras de obs con números (revisar si son costos reales):");
muestrasObsCosto.forEach((m) => console.log(" ", m));

console.log("\nMuestras de teléfono/celular con letras:");
muestrasTelRaros.forEach((m) => console.log(" ", m));