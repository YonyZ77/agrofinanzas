import { prisma } from "@/lib/prisma";

export interface CuotaProgramada {
  cobranzaId: number;
  clienteId: number;
  clienteNombre: string;
  clienteTelefono: string | null;
  clienteDireccion: string | null;
  concepto: string;
  modalidad: string;
  cuotaNumero: number;
  totalCuotas: number;
  montoCuota: number;
  saldoPendiente: number;
  fechaVencimientoIso: string; // YYYY-MM-DD
  diasDiferencia: number; // < 0 atrasado, 0 hoy, > 0 futuro
  estadoVencimiento: "ATRASADO" | "HOY" | "PROXIMO";
}

export interface ResumenCalendario {
  hoyIso: string;
  atrasados: CuotaProgramada[];
  hoy: CuotaProgramada[];
  proximos7Dias: CuotaProgramada[];
  todasProgramadas: CuotaProgramada[];
  totales: {
    montoAtrasado: number;
    montoHoy: number;
    montoProximos7Dias: number;
  };
}

const ZONA_HORARIA_PY = "America/Asuncion";

function obtenerHoyParaguayUtc(): { hoyUtc: Date; hoyIso: string } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_PY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = Number(partes.find((p) => p.type === "year")?.value);
  const month = Number(partes.find((p) => p.type === "month")?.value);
  const day = Number(partes.find((p) => p.type === "day")?.value);

  const hoyUtc = new Date(Date.UTC(year, month - 1, day));
  const hoyIso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return { hoyUtc, hoyIso };
}

function sumarCicloFecha(base: Date, numeroCuota: number, diasCiclo: number): Date {
  const resultado = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );

  // Si es mensual (30 dias), sumamos meses calendario exactos para mantener el mismo dia de cobro
  if (diasCiclo === 30) {
    resultado.setUTCMonth(resultado.getUTCMonth() + numeroCuota);
  } else {
    resultado.setUTCDate(resultado.getUTCDate() + numeroCuota * diasCiclo);
  }

  return resultado;
}

export async function obtenerCalendarioCobranzas(): Promise<ResumenCalendario> {
  const { hoyUtc, hoyIso } = obtenerHoyParaguayUtc();

  const cobranzasActivas = await prisma.cobranza.findMany({
    where: {
      estado: "ACTIVO",
      cliente: { activo: true },
    },
    include: {
      cliente: {
        select: {
          id: true,
          nombre: true,
          telefono: true,
          direccion: true,
        },
      },
      modalidadPago: {
        select: {
          nombre: true,
          diasCiclo: true,
        },
      },
      cobros: {
        select: { monto: true },
      },
    },
  });

  const todasProgramadas: CuotaProgramada[] = [];

  for (const cob of cobranzasActivas) {
    const totalPagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const saldoPendiente = Math.max(0, cob.precio - totalPagado);
    if (saldoPendiente <= 0) continue;

    const totalCuotas = Math.max(1, cob.cantidadPagos);
    const valorCuotaBase = Math.ceil(cob.precio / totalCuotas);
    const cuotasCubiertas =
      valorCuotaBase > 0 ? Math.floor(totalPagado / valorCuotaBase) : 0;

    // Proxima cuota pendiente (tope en totalCuotas si ya vencio el plazo completo)
    const cuotaNumero = Math.min(totalCuotas, cuotasCubiertas + 1);
    const montoCuota = Math.min(saldoPendiente, valorCuotaBase);

    const fechaBase = cob.fechaInicio || cob.fechaCompra;
    const fechaVenc = sumarCicloFecha(
      fechaBase,
      cuotaNumero,
      cob.modalidadPago.diasCiclo || 30
    );
    const fechaVencimientoIso = fechaVenc.toISOString().split("T")[0];

    const msPorDia = 1000 * 60 * 60 * 24;
    const diasDiferencia = Math.round(
      (fechaVenc.getTime() - hoyUtc.getTime()) / msPorDia
    );

    let estadoVencimiento: "ATRASADO" | "HOY" | "PROXIMO" = "PROXIMO";
    if (diasDiferencia < 0) estadoVencimiento = "ATRASADO";
    else if (diasDiferencia === 0) estadoVencimiento = "HOY";

    todasProgramadas.push({
      cobranzaId: cob.id,
      clienteId: cob.cliente.id,
      clienteNombre: cob.cliente.nombre,
      clienteTelefono: cob.cliente.telefono,
      clienteDireccion: cob.cliente.direccion,
      concepto: cob.concepto,
      modalidad: cob.modalidadPago.nombre,
      cuotaNumero,
      totalCuotas,
      montoCuota,
      saldoPendiente,
      fechaVencimientoIso,
      diasDiferencia,
      estadoVencimiento,
    });
  }

  // Ordenar cronologicamente (mas atrasados primero)
  todasProgramadas.sort((a, b) => a.diasDiferencia - b.diasDiferencia);

  const atrasados = todasProgramadas.filter((c) => c.diasDiferencia < 0);
  const hoy = todasProgramadas.filter((c) => c.diasDiferencia === 0);
  const proximos7Dias = todasProgramadas.filter(
    (c) => c.diasDiferencia > 0 && c.diasDiferencia <= 7
  );

  return {
    hoyIso,
    atrasados,
    hoy,
    proximos7Dias,
    todasProgramadas,
    totales: {
      montoAtrasado: atrasados.reduce((acc, c) => acc + c.montoCuota, 0),
      montoHoy: hoy.reduce((acc, c) => acc + c.montoCuota, 0),
      montoProximos7Dias: proximos7Dias.reduce((acc, c) => acc + c.montoCuota, 0),
    },
  };
}