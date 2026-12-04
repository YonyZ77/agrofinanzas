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
    actualId: number;
    actualNombre: string;
    esperadaId: number;
    esperadaNombre: string;
    etiqueta: string;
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
          actualId: cob.modalidadPagoId,
          actualNombre: cob.modalidadPago.nombre,
          esperadaId: regla.id,
          esperadaNombre: regla.nombreModalidad,
          etiqueta: regla.etiqueta,
        });
      }
    }
  }

  console.log("==================================================");
  console.log("  REVISION DE ETIQUETAS (D) (S) (Q) (M)");
  console.log("==================================================");
  console.log(`Pendientes por corregir: ${discrepancias.length}\n`);

  for (const d of discrepancias.slice(0, 15)) {
    console.log(
      `- [${d.estado}] ${d.cliente} | ${d.concepto}: ${d.actualNombre} -> ${d.esperadaNombre}`
    );
  }
  if (discrepancias.length > 15) {
    console.log(`... y ${discrepancias.length - 15} mas.`);
  }

  if (!confirmar) {
    console.log("\n[SIMULACION] Ejecuta con --confirmar para aplicar en lote:");
    console.log("  npx tsx scripts/corregir-etiquetas-modalidad.ts --confirmar");
    return;
  }

  if (discrepancias.length === 0) {
    console.log("\n[OK] Ya estaba todo actualizado.");
    return;
  }

  console.log("\nAplicando cambios en lote en Supabase...");

  // 1. Agrupar IDs por modalidad destino (1, 4, 6, 7) para actualizar en lote
  const porDestino = new Map<number, number[]>();
  for (const d of discrepancias) {
    const lista = porDestino.get(d.esperadaId) || [];
    lista.push(d.cobranzaId);
    porDestino.set(d.esperadaId, lista);
  }

  for (const [modalidadNuevaId, ids] of porDestino.entries()) {
    await prisma.cobranza.updateMany({
      where: { id: { in: ids } },
      data: { modalidadPagoId: modalidadNuevaId },
    });
  }

  // 2. Insertar todo el historial en una sola consulta createMany
  await prisma.historialModalidad.createMany({
    data: discrepancias.map((d) => ({
      cobranzaId: d.cobranzaId,
      modalidadAnteriorId: d.actualId,
      modalidadNuevaId: d.esperadaId,
      motivo: `Ajuste automatico por etiqueta ${d.etiqueta} en ficha del cliente`,
    })),
  });

  console.log(
    `[OK] ${discrepancias.length} cobranzas actualizadas con su historial en lote.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });