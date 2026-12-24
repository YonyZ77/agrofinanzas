"use client";

import { FileText } from "lucide-react";
import type { ReporteFinanciero } from "@/services/reporte.service";

interface ExportarPdfButtonProps {
  rango: ReporteFinanciero["rango"];
  desdeFormateado: string;
  hastaFormateado: string;
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function formatearFechaPy(fecha: Date | string) {
  if (typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return new Date(`${fecha}T12:00:00.000Z`).toLocaleDateString("es-PY", {
      timeZone: "America/Asuncion",
    });
  }
  return new Date(fecha).toLocaleDateString("es-PY", {
    timeZone: "America/Asuncion",
  });
}

function escaparHtml(texto: string | null | undefined) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function ExportarPdfButton({
  rango,
  desdeFormateado,
  hastaFormateado,
}: ExportarPdfButtonProps) {
  const handleExportarPdf = () => {
    const ventana = window.open("", "_blank", "width=1024,height=768");
    if (!ventana) {
      alert("Permite las ventanas emergentes para generar el PDF.");
      return;
    }

    const fechaEmision = new Date().toLocaleString("es-PY", {
      timeZone: "America/Asuncion",
    });

    const filasVentas =
      rango.ventasDetalle.length === 0
        ? `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:14px;">Sin ventas registradas en este período.</td></tr>`
        : rango.ventasDetalle
            .map((v) => {
              const esPagado = v.saldoPendiente === 0 || v.estado === "PAGADO";
              const estado = esPagado
                ? "Pagado / Contado"
                : v.totalPagado > 0
                ? "Cobro parcial"
                : "A crédito";

              return `
                <tr>
                  <td>${formatearFechaPy(v.fechaCompra)}</td>
                  <td><strong>${escaparHtml(v.clienteNombre)}</strong></td>
                  <td>${escaparHtml(v.concepto)}<br><small style="color:#64748b;">${escaparHtml(v.modalidadNombre)}</small></td>
                  <td>${estado}</td>
                  <td style="text-align:right;font-weight:700;color:#003B73;">${gs(v.precio)}</td>
                </tr>
              `;
            })
            .join("");

    const filasCobros =
      rango.cobrosDetalle.length === 0
        ? `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:14px;">Sin cobros registrados en este período.</td></tr>`
        : rango.cobrosDetalle
            .map((c) => {
              const origen = c.esDeVentaDelRango
                ? "Venta del período"
                : "Cuota anterior";

              return `
                <tr>
                  <td>${formatearFechaPy(c.fechaCobro)}</td>
                  <td><strong>${escaparHtml(c.clienteNombre)}</strong></td>
                  <td>${escaparHtml(c.concepto)}</td>
                  <td>${origen}${c.observacion ? ` · <small style="color:#64748b;">${escaparHtml(c.observacion)}</small>` : ""}</td>
                  <td style="text-align:right;font-weight:700;color:#006B3C;">+${gs(c.monto)}</td>
                </tr>
              `;
            })
            .join("");

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Agrofinanzas - Cierre de Caja (${desdeFormateado} al ${hastaFormateado})</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 11px;
    }
    .header {
      background: linear-gradient(120deg, #003B73 0%, #0058A8 60%, #006B3C 100%);
      color: #fff;
      padding: 18px 22px;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header h1 { margin: 0; font-size: 18px; letter-spacing: 0.5px; }
    .header p { margin: 4px 0 0; font-size: 11px; opacity: 0.9; }
    .resumen {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      background: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .card .label { font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .card .value { font-size: 17px; font-weight: 800; margin-top: 4px; }
    .card .sub { font-size: 10px; color: #64748b; margin-top: 2px; }
    h2 {
      font-size: 13px;
      color: #003B73;
      margin: 18px 0 8px;
      padding-bottom: 4px;
      border-bottom: 2px solid #003B73;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    th {
      background: #f1f5f9;
      color: #475569;
      font-size: 10px;
      text-transform: uppercase;
      text-align: left;
      padding: 7px 8px;
      border-bottom: 1px solid #cbd5e1;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    td {
      padding: 6px 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    .footer {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 9px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>AGROFINANZAS — Cierre de Caja</h1>
      <p>Período: ${desdeFormateado} al ${hastaFormateado}</p>
    </div>
    <div style="text-align:right;font-size:10px;opacity:0.9;">
      <div>Reporte generado</div>
      <strong>${fechaEmision}</strong>
    </div>
  </div>

  <div class="resumen">
    <div class="card">
      <div class="label">Ventas del Período</div>
      <div class="value" style="color:#003B73;">${gs(rango.totalVendidoRango)}</div>
      <div class="sub">${rango.cantidadVentasRango} ventas registradas (contado + crédito)</div>
    </div>
    <div class="card">
      <div class="label">Cobrado en Caja</div>
      <div class="value" style="color:#006B3C;">${gs(rango.totalCobradoRango)}</div>
      <div class="sub">${rango.cantidadPagosRango} recibos (incluye cuotas anteriores)</div>
    </div>
  </div>

  <h2>Detalle de Cobros (${rango.cantidadPagosRango})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:78px;">Fecha</th>
        <th>Cliente</th>
        <th>Producto</th>
        <th>Origen / Nota</th>
        <th style="text-align:right;width:110px;">Monto</th>
      </tr>
    </thead>
    <tbody>${filasCobros}</tbody>
  </table>

  <h2>Detalle de Ventas (${rango.cantidadVentasRango})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:78px;">Fecha</th>
        <th>Cliente</th>
        <th>Producto</th>
        <th style="width:110px;">Estado</th>
        <th style="text-align:right;width:110px;">Total Venta</th>
      </tr>
    </thead>
    <tbody>${filasVentas}</tbody>
  </table>

  <div class="footer">
    <span>Agrofinanzas - Gestión y Cobranzas</span>
    <span>Documento generado automáticamente</span>
  </div>

  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
  };

  return (
    <button
      type="button"
      onClick={handleExportarPdf}
      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors"
    >
      <FileText className="w-3.5 h-3.5" />
      <span>Exportar PDF</span>
    </button>
  );
}