"use client";

import { useState } from "react";
import { FileText, Loader2, X } from "lucide-react";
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

export function ExportarPdfButton({
  rango,
  desdeFormateado,
  hastaFormateado,
}: ExportarPdfButtonProps) {
  const [generando, setGenerando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleExportarPdf = async () => {
    setGenerando(true);
    setErrorMsg(null);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 14;
      const contentWidth = pageWidth - marginX * 2;

      const fechaEmision = new Date().toLocaleString("es-PY", {
        timeZone: "America/Asuncion",
      });

      // Encabezado Agrofinanzas
      doc.setFillColor(0, 59, 115); // #003B73
      doc.roundedRect(marginX, 12, contentWidth, 24, 3, 3, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text("AGROFINANZAS - Cierre de Caja", marginX + 6, 22);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(
        `Período: ${desdeFormateado} al ${hastaFormateado}`,
        marginX + 6,
        29
      );

      doc.setFontSize(8);
      doc.text("Reporte generado", pageWidth - marginX - 6, 21, {
        align: "right",
      });
      doc.setFont("helvetica", "bold");
      doc.text(fechaEmision, pageWidth - marginX - 6, 27, {
        align: "right",
      });

      // Tarjetas de resumen
      const cardGap = 4;
      const cardWidth = (contentWidth - cardGap) / 2;
      const cardsY = 41;

      // Card 1: Ventas
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(marginX, cardsY, cardWidth, 20, 2, 2, "FD");
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("VENTAS DEL PERÍODO", marginX + 5, cardsY + 6);
      doc.setTextColor(0, 59, 115);
      doc.setFontSize(13);
      doc.text(gs(rango.totalVendidoRango), marginX + 5, cardsY + 13);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(
        `${rango.cantidadVentasRango} ventas registradas (contado + crédito)`,
        marginX + 5,
        cardsY + 17.5
      );

      // Card 2: Cobros
      const card2X = marginX + cardWidth + cardGap;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(card2X, cardsY, cardWidth, 20, 2, 2, "FD");
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("COBRADO EN CAJA", card2X + 5, cardsY + 6);
      doc.setTextColor(0, 107, 60); // #006B3C
      doc.setFontSize(13);
      doc.text(gs(rango.totalCobradoRango), card2X + 5, cardsY + 13);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(
        `${rango.cantidadPagosRango} recibos (incluye cuotas anteriores)`,
        card2X + 5,
        cardsY + 17.5
      );

      // Sección 1: Detalle de Cobros
      let cursorY = 69;
      doc.setTextColor(0, 59, 115);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(
        `Detalle de Cobros (${rango.cantidadPagosRango})`,
        marginX,
        cursorY
      );

      const filasCobros =
        rango.cobrosDetalle.length === 0
          ? [["-", "Sin cobros registrados en este período.", "-", "-", "-"]]
          : rango.cobrosDetalle.map((c) => {
              const origen = c.esDeVentaDelRango
                ? "Venta del período"
                : "Cuota anterior";
              const nota = c.observacion ? ` · ${c.observacion}` : "";
              return [
                formatearFechaPy(c.fechaCobro),
                c.clienteNombre,
                c.concepto,
                `${origen}${nota}`,
                `+${gs(c.monto)}`,
              ];
            });

      autoTable(doc, {
        startY: cursorY + 3,
        margin: { left: marginX, right: marginX, bottom: 18 },
        head: [["Fecha", "Cliente", "Producto", "Origen / Nota", "Monto"]],
        body: filasCobros,
        theme: "striped",
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          textColor: [15, 23, 42],
          overflow: "linebreak",
        },
        headStyles: {
          fillColor: [0, 107, 60],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8,
        },
        columnStyles: {
          0: { cellWidth: 20 },
          1: { cellWidth: 42 },
          4: { halign: "right", fontStyle: "bold", cellWidth: 28 },
        },
      });

      // Sección 2: Detalle de Ventas
      const lastTableY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY ?? cursorY + 20;

      cursorY = lastTableY + 10;
      if (cursorY > pageHeight - 35) {
        doc.addPage();
        cursorY = 18;
      }

      doc.setTextColor(0, 59, 115);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(
        `Detalle de Ventas (${rango.cantidadVentasRango})`,
        marginX,
        cursorY
      );

      const filasVentas =
        rango.ventasDetalle.length === 0
          ? [["-", "Sin ventas registradas en este período.", "-", "-", "-"]]
          : rango.ventasDetalle.map((v) => {
              const esPagado = v.saldoPendiente === 0 || v.estado === "PAGADO";
              const estado = esPagado
                ? "Pagado / Contado"
                : v.totalPagado > 0
                ? "Cobro parcial"
                : "A crédito";

              return [
                formatearFechaPy(v.fechaCompra),
                v.clienteNombre,
                `${v.concepto}\n(${v.modalidadNombre})`,
                estado,
                gs(v.precio),
              ];
            });

      autoTable(doc, {
        startY: cursorY + 3,
        margin: { left: marginX, right: marginX, bottom: 18 },
        head: [["Fecha", "Cliente", "Producto", "Estado", "Total Venta"]],
        body: filasVentas,
        theme: "striped",
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          textColor: [15, 23, 42],
          overflow: "linebreak",
        },
        headStyles: {
          fillColor: [0, 59, 115],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8,
        },
        columnStyles: {
          0: { cellWidth: 20 },
          1: { cellWidth: 42 },
          3: { cellWidth: 28 },
          4: { halign: "right", fontStyle: "bold", cellWidth: 28 },
        },
      });

      // Numeración de páginas en pie de página
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          "Agrofinanzas - Gestión y Cobranzas",
          marginX,
          pageHeight - 8
        );
        doc.text(
          `Página ${i} de ${totalPages}`,
          pageWidth - marginX,
          pageHeight - 8,
          { align: "right" }
        );
      }

      const desdeFile = desdeFormateado.replace(/\//g, "-");
      const hastaFile = hastaFormateado.replace(/\//g, "-");
      doc.save(`agrofinanzas_cierre_caja_${desdeFile}_al_${hastaFile}.pdf`);
    } catch (error) {
      console.error("Error generando PDF:", error);
      setErrorMsg("No se pudo generar el PDF. Intenta nuevamente.");
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={handleExportarPdf}
        disabled={generando}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-60"
      >
        {generando ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileText className="w-3.5 h-3.5" />
        )}
        <span>{generando ? "Generando PDF..." : "Exportar PDF"}</span>
      </button>

      {errorMsg && (
        <div
          role="alert"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Cerrar error"
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}