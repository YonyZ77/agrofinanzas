import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface PagoPdfItem {
  id: number;
  monto: number;
  cargoExtra: number;
  fechaCobro: string | Date;
  observacion?: string | null;
}

export interface CobranzaPdfData {
  clienteNombre: string;
  clienteCi?: string | null;
  clienteTelefono?: string | null;
  concepto: string;
  modalidadNombre: string;
  precio: number;
  cantidadPagos: number;
  fechaCompra: string | Date;
  estado: string;
  cobros: PagoPdfItem[];
}

function formatGs(valor: number): string {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function formatFechaPy(fecha: string | Date): string {
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "America/Asuncion",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function limpiarNombreArchivo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function descargarEstadoCuentaPdf(data: CobranzaPdfData) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Ordenar pagos cronológicamente (del más antiguo al más reciente)
  const cobrosOrdenados = [...data.cobros].sort(
    (a, b) =>
      new Date(a.fechaCobro).getTime() - new Date(b.fechaCobro).getTime()
  );

  const totalPagado = cobrosOrdenados.reduce((acc, c) => acc + c.monto, 0);
  const totalCargos = cobrosOrdenados.reduce(
    (acc, c) => acc + (c.cargoExtra || 0),
    0
  );
  const saldoPendiente = Math.max(0, data.precio - totalPagado);
  const cuotaEstimada =
    data.cantidadPagos > 0 ? Math.round(data.precio / data.cantidadPagos) : data.precio;

  // --- CABECERA AZUL MARINO FINANPY ---
  doc.setFillColor(6, 27, 73); // #061B49
  doc.rect(0, 0, pageWidth, 34, "F");

  // Acento verde inferior en cabecera
  doc.setFillColor(95, 209, 54); // #5FD136
  doc.rect(0, 34, pageWidth, 1.8, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("ESTADO DE CUENTA", marginX, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text("Detalle de pagos y saldo por producto", marginX, 22);

  // Fecha de emisión arriba a la derecha
  const fechaEmision = formatFechaPy(new Date());
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(`Emitido: ${fechaEmision}`, pageWidth - marginX, 15, {
    align: "right",
  });

  const badgeEstado =
    saldoPendiente === 0 || data.estado === "PAGADO" ? "PAGADO" : "ACTIVO";
  doc.setFont("helvetica", "bold");
  doc.setTextColor(124, 232, 75); // #7CE84B
  doc.text(`Estado: ${badgeEstado}`, pageWidth - marginX, 22, {
    align: "right",
  });

  // --- DATOS DEL CLIENTE Y PRODUCTO ---
  let cursorY = 44;

  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.roundedRect(marginX, cursorY, pageWidth - marginX * 2, 26, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("CLIENTE", marginX + 4, cursorY + 6);
  doc.text("PRODUCTO / CREDITO", pageWidth / 2 + 2, cursorY + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.clienteNombre, marginX + 4, cursorY + 12);
  doc.text(data.concepto, pageWidth / 2 + 2, cursorY + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const subCliente = [
    data.clienteCi ? `CI: ${data.clienteCi}` : null,
    data.clienteTelefono ? `Tel: ${data.clienteTelefono}` : null,
  ]
    .filter(Boolean)
    .join("  |  ") || "Sin documento registrado";

  const subProducto = `Plan ${data.modalidadNombre} (${data.cantidadPagos} cuotas de ~${formatGs(cuotaEstimada)})  |  Compra: ${formatFechaPy(data.fechaCompra)}`;

  doc.text(subCliente, marginX + 4, cursorY + 19);
  doc.text(subProducto, pageWidth / 2 + 2, cursorY + 19);

  // --- TARJETAS RESUMEN FINANCIERO (3 COLUMNAS) ---
  cursorY += 32;
  const gap = 4;
  const cardW = (pageWidth - marginX * 2 - gap * 2) / 3;
  const cardH = 19;

  // 1. Precio Total
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, cursorY, cardW, cardH, 2, 2, "FD");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("PRECIO TOTAL", marginX + 4, cursorY + 6.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(formatGs(data.precio), marginX + 4, cursorY + 14);

  // 2. Total Pagado
  const card2X = marginX + cardW + gap;
  doc.setFillColor(240, 253, 244); // emerald-50
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(card2X, cursorY, cardW, cardH, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(21, 128, 61);
  doc.text(
    `TOTAL PAGADO (${cobrosOrdenados.length} ${cobrosOrdenados.length === 1 ? "pago" : "pagos"})`,
    card2X + 4,
    cursorY + 6.5
  );
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(22, 101, 52);
  doc.text(formatGs(totalPagado), card2X + 4, cursorY + 14);

  // 3. Saldo Pendiente
  const card3X = card2X + cardW + gap;
  doc.setFillColor(saldoPendiente > 0 ? 255 : 248, saldoPendiente > 0 ? 251 : 250, saldoPendiente > 0 ? 235 : 252);
  doc.setDrawColor(saldoPendiente > 0 ? 253 : 203, saldoPendiente > 0 ? 230 : 213, saldoPendiente > 0 ? 138 : 225);
  doc.roundedRect(card3X, cursorY, cardW, cardH, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(saldoPendiente > 0 ? 180 : 100, saldoPendiente > 0 ? 83 : 116, saldoPendiente > 0 ? 9 : 139);
  doc.text("SALDO PENDIENTE", card3X + 4, cursorY + 6.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(saldoPendiente > 0 ? 146 : 15, saldoPendiente > 0 ? 64 : 23, saldoPendiente > 0 ? 14 : 42);
  doc.text(formatGs(saldoPendiente), card3X + 4, cursorY + 14);

  // --- TABLA DETALLADA DE PAGOS ---
  cursorY += 25;

  let saldoAcumulado = data.precio;
  const filasTabla = cobrosOrdenados.map((pago, index) => {
    saldoAcumulado = Math.max(0, saldoAcumulado - pago.monto);
    return [
      `#${index + 1}`,
      formatFechaPy(pago.fechaCobro),
      formatGs(pago.monto),
      pago.cargoExtra > 0 ? formatGs(pago.cargoExtra) : "-",
      formatGs(saldoAcumulado),
      pago.observacion || "-",
    ];
  });

  if (filasTabla.length === 0) {
    filasTabla.push(["-", "-", "Gs. 0", "-", formatGs(data.precio), "Sin pagos registrados aun"]);
  }

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [["N°", "Fecha Pago", "Monto Abonado", "Mora / Extra", "Saldo Restante", "Detalle"]],
    body: filasTabla,
    foot: [
      [
        "",
        "TOTALES",
        formatGs(totalPagado),
        totalCargos > 0 ? formatGs(totalCargos) : "-",
        formatGs(saldoPendiente),
        "",
      ],
    ],
    theme: "grid",
    headStyles: {
      fillColor: [6, 27, 73], // #061B49
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "left",
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 24 },
      2: { cellWidth: 32, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 25, halign: "right" },
      4: { cellWidth: 32, halign: "right" },
      5: { cellWidth: "auto" },
    },
    didDrawPage: (hookData) => {
      const totalPages = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Comprobante generado por FinanPy  •  Pagina ${hookData.pageNumber} de ${totalPages}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 8,
        { align: "center" }
      );
    },
  });

  const nombreClienteLimpio = limpiarNombreArchivo(data.clienteNombre || "Cliente");
  const nombreProdLimpio = limpiarNombreArchivo(data.concepto || "Producto");
  const fechaArchivo = new Date().toISOString().slice(0, 10);

  doc.save(`EstadoCuenta_${nombreClienteLimpio}_${nombreProdLimpio}_${fechaArchivo}.pdf`);
}