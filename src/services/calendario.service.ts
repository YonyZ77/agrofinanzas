import { prisma } from "@/lib/prisma";
import {
  formatearIsoDesdePartes,
  obtenerFechaParaguayPartes,
  sumarCicloParaguay,
} from "@/lib/fechas-cuotas";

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

export async function obtenerCalendarioCobranzas(): Promise<ResumenCalendario> {
  const { year, month, day } = obtenerFechaParaguayPartes(new Date());
  const hoyUtcMediodia = Date.UTC(year, month, day, 15, 0, 0);
  const hoyIso = formatearIsoDesdePartes(year, month, day);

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
  const msPorDia = 1000 * 60 * 60 * 24;

  for (const cob of cobranzasActivas) {
    const totalPagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const saldoPendiente = Math.max(0, cob.precio - totalPagado);
    if (saldoPendiente <= 0) continue;

    const totalCuotas = Math.max(1, cob.cantidadPagos);
    const valorCuotaBase = Math.ceil(cob.precio / totalCuotas);
    const cuotasCubiertas =
      valorCuotaBase > 0 ? Math.floor(totalPagado / valorCuotaBase) : 0;

    // Índice 0-based igual que en resumen.service.ts (cuota 1 = fechaInicio)
    const indiceProximaCuota = Math.min(totalCuotas - 1, cuotasCubiertas);
    const cuotaNumero = indiceProximaCuota + 1;
    const montoCuota = Math.min(saldoPendiente, valorCuotaBase);

    const fechaBase = cob.fechaInicio || cob.fechaCompra;
    const fechaVenc = sumarCicloParaguay(
      fechaBase,
      indiceProximaCuota,
      cob.modalidadPago.diasCiclo || 30,
      cob.modalidadPago.nombre
    );

    const partesVenc = obtenerFechaParaguayPartes(fechaVenc);
    const fechaVencimientoIso = formatearIsoDesdePartes(
      partesVenc.year,
      partesVenc.month,
      partesVenc.day
    );

    const diasDiferencia = Math.round(
      (fechaVenc.getTime() - hoyUtcMediodia) / msPorDia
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
      montoProximos7Dias: proximos7Dias.reduce(
        (acc, c) => acc + c.montoCuota,
        0
      ),
    },
  };
}