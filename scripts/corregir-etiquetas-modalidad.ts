import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function detectarModalidadPorEtiqueta(nombreCliente: string): {
  id: number;
  etiqueta: string;
  nombreModalidad: string;
} | null {
  const matches = [...nombreCliente.matchAll(/\(\s*([DSQM])\s*\)/gi)];
  if (matches.length === 0) return null;

  // Toma la última etiqueta agregada al nombre (ej. "(**) (M) (***) (S)" -> "S")
  const ultimaLetra = matches[matches.length - 1][1].toUpperCase();

  switch (ultimaLetra) {
    case "D":
      return { id: 1, etiqueta: "(D)", nombreModalidad: "Diario" };
    case "S":
      return { id: 4, etiqueta: "(S)", nombreModalidad: "Semanal" };
    case "Q":
      return { id: 6, etiqueta: "(Q)", nombreModalidad: "Quincenal" };
    case "M":
      return { id: 7, etiqueta: "(M)", nombreModalidad: "Mensual" };
    default:
      return null;
  }
}

async function main() {
  const confirmar = process.argv.includes("--confirmar");

  const clientes = await prisma.cliente.findMany({
    include: {
      cobranzas: {
        include: { modalidadPago: true },
      },
    },
  });

  const discrepancias: Array<{
    cobranzaId: number;
    cliente: string;
    concepto: string;
    estado: string;
    actual: string;
    esperadaId: number;
    esperadaNombre: string;
  }> = [];

  for (const c of clientes) {
    const regla = detectarModalidadPorEtiqueta(c.nombre);
    if (!regla) continue;

    for (const cob of c.cobranzas) {
      // No tocar ventas de Contado (id 0)
      if (cob.modalidadPagoId === 0) continue;

      if (cob.modalidadPagoId !== regla.id) {
        discrepancias.push({
          cobranzaId: cob.id,
          cliente: c.nombre,
          concepto: cob.concepto,
          estado: cob.estado,
          actual: cob.modalidadPago.nombre,
          esperadaId: regla.id,
          esperadaNombre: regla.nombreModalidad,
        });
      }
    }
  }

  console.log("==================================================");
  console.log("  REVISION DE ETIQUETAS (D) (S) (Q) (M)");
  console.log("==================================================");
  console.log(`Total de cobranzas con modalidad distinta a la etiqueta: ${discrepancias.length}\n`);

  for (const d of discrepancias.slice(0, 25)) {
    console.log(
      `- [${d.estado}] ${d.cliente} | ${d.concepto}: ${d.actual} -> ${d.esperadaNombre}`
    );
  }
  if (discrepancias.length > 25) {
    console.log(`... y ${discrepancias.length - 25} mas.`);
  }

  if (!confirmar) {
    console.log("\n[SIMULACION] Ejecuta con --confirmar para aplicar los cambios en Supabase:");
    console.log("  npx tsx scripts/corregir-etiquetas-modalidad.ts --confirmar");
    return;
  }

  for (const d of discrepancias) {
    await prisma.cobranza.update({
      where: { id: d.cobranzaId },
      data: { modalidadPagoId: d.esperadaId },
    });
  }

  console.log(`\n[OK] Se actualizaron ${discrepancias.length} cobranzas en Supabase.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });