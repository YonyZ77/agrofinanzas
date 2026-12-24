"use client";

import { useState } from "react";
import {
  X,
  MessageCircle,
  Download,
  CheckCircle2,
  Copy,
  Check,
  ReceiptText,
  Share2,
} from "lucide-react";

export interface DatosTicket {
  tipo: "COBRO" | "VENTA";
  numeroOperacion?: number | string;
  clienteNombre: string;
  clienteCi?: string | null;
  clienteTelefono?: string | null;
  concepto: string;
  fecha: string;
  modalidad?: string;
  cantidadPagos?: number;
  esContado?: boolean;
  fechaPrimerPago?: string | null;
  siguienteFechaCobro?: string | null;
  montoTotalVenta: number;
  montoAbonado: number;
  cargoExtra?: number;
  saldoRestante: number;
  observacion?: string | null;
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function formatearTelefonoPy(telefono?: string | null): string | null {
  if (!telefono) return null;
  const primero = telefono.split("/")[0]?.replace(/[^\d]/g, "") || "";
  if (!primero) return null;
  if (primero.startsWith("595")) return primero;
  if (primero.startsWith("0")) return `595${primero.slice(1)}`;
  return primero;
}

export function construirTextoTicketWhatsapp(datos: DatosTicket): string {
  const esVentaContado =
    datos.tipo === "VENTA" &&
    (datos.esContado ||
      datos.modalidad?.toLowerCase() === "contado" ||
      datos.saldoRestante === 0);

  const titulo =
    datos.tipo === "COBRO"
      ? "*COMPROBANTE DE PAGO - AGROFINANZAS*"
      : esVentaContado
      ? "*COMPROBANTE DE COMPRA AL CONTADO - AGROFINANZAS*"
      : "*COMPROBANTE DE CREDITO - AGROFINANZAS*";

  const lineas: string[] = [
    titulo,
    "--------------------------------",
    `*Cliente:* ${datos.clienteNombre}`,
  ];

  if (datos.clienteCi) {
    lineas.push(`*CI:* ${datos.clienteCi}`);
  }

  lineas.push(`*Fecha:* ${datos.fecha}`);
  lineas.push(`*Concepto:* ${datos.concepto}`);

  if (datos.modalidad) {
    const planTexto =
      datos.cantidadPagos && datos.cantidadPagos > 1
        ? `${datos.modalidad} (${datos.cantidadPagos} cuotas)`
        : datos.modalidad;
    lineas.push(`*Plan:* ${planTexto}`);
  }

  lineas.push("--------------------------------");

  if (datos.tipo === "VENTA") {
    lineas.push(`*Total Venta:* ${gs(datos.montoTotalVenta)}`);

    if (esVentaContado) {
      lineas.push(`*Pagado al Contado:* ${gs(datos.montoAbonado)}`);
    } else {
      lineas.push(`*Entrega Inicial:* ${gs(datos.montoAbonado)}`);
      if (datos.fechaPrimerPago) {
        lineas.push(`*Fecha 1er Pago:* ${datos.fechaPrimerPago}`);
      }
      if (datos.siguienteFechaCobro) {
        lineas.push(`*Siguiente Cobro:* ${datos.siguienteFechaCobro}`);
      }
    }
  } else {
    lineas.push(`*Monto Abonado:* ${gs(datos.montoAbonado)}`);
    if (datos.cargoExtra && datos.cargoExtra > 0) {
      lineas.push(`*Cargo / Mora:* ${gs(datos.cargoExtra)}`);
    }
  }

  lineas.push(
    datos.saldoRestante === 0
      ? "*Saldo Pendiente:* Gs. 0 (LIQUIDADO)"
      : `*Saldo Pendiente:* ${gs(datos.saldoRestante)}`
  );

  if (datos.observacion) {
    lineas.push(`*Nota:* ${datos.observacion}`);
  }

  lineas.push("--------------------------------");
  lineas.push("Muchas gracias por su preferencia.");

  return lineas.join("\n");
}

function generarImagenTicketPng(datos: DatosTicket): string {
  const esVentaContado =
    datos.tipo === "VENTA" &&
    (datos.esContado ||
      datos.modalidad?.toLowerCase() === "contado" ||
      datos.saldoRestante === 0);

  const esCredito = datos.tipo === "VENTA" && !esVentaContado;
  const width = 560;
  const height = esCredito ? 810 : 740;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Fondo blanco
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Cabecera degradada Agrofinanzas
  const grad = ctx.createLinearGradient(0, 0, width, 128);
  grad.addColorStop(0, "#003B73");
  grad.addColorStop(0.55, "#0058A8");
  grad.addColorStop(1, "#128A2A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 128);

  // Titulo marca
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("AGROFINANZAS", 36, 54);

  ctx.fillStyle = "#dbeafe";
  ctx.font = "14px sans-serif";
  ctx.fillText("GESTION Y COBRANZAS - COMPROBANTE OFICIAL", 36, 80);

  // Badge tipo
  ctx.fillStyle = "#47B527";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(
    datos.tipo === "COBRO"
      ? "RECIBO DE PAGO"
      : esVentaContado
      ? "COMPROBANTE DE VENTA CONTADO"
      : "COMPROBANTE DE VENTA A CREDITO",
    36,
    108
  );

  let y = 172;
  const dibujarFila = (label: string, valor: string, boldValor = false) => {
    ctx.fillStyle = "#64748b";
    ctx.font = "600 14px sans-serif";
    ctx.fillText(label, 36, y);

    ctx.fillStyle = "#0f172a";
    ctx.font = boldValor ? "bold 16px sans-serif" : "15px sans-serif";
    const textoRecortado =
      valor.length > 34 ? `${valor.slice(0, 32)}...` : valor;
    ctx.textAlign = "right";
    ctx.fillText(textoRecortado, width - 36, y);
    ctx.textAlign = "left";
    y += 34;
  };

  dibujarFila("Cliente:", datos.clienteNombre, true);
  if (datos.clienteCi) dibujarFila("Cedula (CI):", datos.clienteCi);
  dibujarFila("Fecha:", datos.fecha);
  dibujarFila("Concepto:", datos.concepto);
  if (datos.modalidad) {
    const planLabel =
      datos.cantidadPagos && datos.cantidadPagos > 1
        ? `${datos.modalidad} (${datos.cantidadPagos} cuotas)`
        : datos.modalidad;
    dibujarFila("Modalidad:", planLabel);
  }

  // Linea punteada
  y += 8;
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(36, y);
  ctx.lineTo(width - 36, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 38;

  // Bloque destacado de monto
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(36, y - 24, width - 72, 92);
  ctx.strokeStyle = "#e2e8f0";
  ctx.strokeRect(36, y - 24, width - 72, 92);

  ctx.fillStyle = "#475569";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(
    datos.tipo === "COBRO" ? "MONTO ABONADO" : "TOTAL OPERACION",
    54,
    y + 4
  );

  ctx.fillStyle = "#006B3C";
  ctx.font = "bold 32px sans-serif";
  ctx.fillText(
    gs(datos.tipo === "COBRO" ? datos.montoAbonado : datos.montoTotalVenta),
    54,
    y + 44
  );

  y += 104;

  if (datos.tipo === "VENTA") {
    if (esVentaContado) {
      dibujarFila("Pagado al contado:", gs(datos.montoAbonado));
    } else {
      dibujarFila("Entrega inicial:", gs(datos.montoAbonado), true);
      if (datos.fechaPrimerPago) {
        dibujarFila("Fecha 1er pago:", datos.fechaPrimerPago, true);
      }
      if (datos.siguienteFechaCobro) {
        dibujarFila("Siguiente cobro:", datos.siguienteFechaCobro, true);
      }
    }
  }

  if (datos.cargoExtra && datos.cargoExtra > 0) {
    dibujarFila("Cargo / Mora:", gs(datos.cargoExtra));
  }

  dibujarFila(
    "Saldo pendiente:",
    datos.saldoRestante === 0 ? "Gs. 0 (LIQUIDADO)" : gs(datos.saldoRestante),
    true
  );

  if (datos.observacion) {
    dibujarFila("Nota:", datos.observacion);
  }

  // Pie de ticket
  ctx.fillStyle = "#94a3b8";
  ctx.font = "13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Gracias por su preferencia - Generado por Agrofinanzas",
    width / 2,
    height - 34
  );
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}

export function TicketComprobanteModal({
  datos,
  onClose,
}: {
  datos: DatosTicket;
  onClose: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);
  const [avisoPc, setAvisoPc] = useState(false);

  const esVentaContado =
    datos.tipo === "VENTA" &&
    (datos.esContado ||
      datos.modalidad?.toLowerCase() === "contado" ||
      datos.saldoRestante === 0);

  const textoWhatsapp = construirTextoTicketWhatsapp(datos);
  const numeroWa = formatearTelefonoPy(datos.clienteTelefono);
  const urlWhatsappTexto = numeroWa
    ? `https://wa.me/${numeroWa}?text=${encodeURIComponent(textoWhatsapp)}`
    : `https://wa.me/?text=${encodeURIComponent(textoWhatsapp)}`;

  const handleCompartirImagenWhatsapp = async () => {
    setCompartiendo(true);
    try {
      const dataUrl = generarImagenTicketPng(datos);
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const slugCliente = datos.clienteNombre
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_");
      const archivo = new File(
        [blob],
        `ticket_${slugCliente}_${datos.fecha}.png`,
        { type: "image/png" }
      );

      if (
        typeof navigator !== "undefined" &&
        navigator.canShare &&
        navigator.canShare({ files: [archivo] })
      ) {
        await navigator.share({
          files: [archivo],
          title: "Comprobante Agrofinanzas",
          text: `Comprobante - ${datos.clienteNombre}`,
        });
        return;
      }

      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        "ClipboardItem" in window
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        setAvisoPc(true);
        const urlChat = numeroWa
          ? `https://wa.me/${numeroWa}`
          : "https://web.whatsapp.com";
        window.open(urlChat, "_blank", "noopener,noreferrer");
        return;
      }

      handleDescargarImagen();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      handleDescargarImagen();
    } finally {
      setCompartiendo(false);
    }
  };

  const handleCopiarTexto = async () => {
    await navigator.clipboard.writeText(textoWhatsapp);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const handleDescargarImagen = () => {
    const dataUrl = generarImagenTicketPng(datos);
    const link = document.createElement("a");
    const slugCliente = datos.clienteNombre
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_");
    link.download = `ticket_${slugCliente}_${datos.fecha}.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[94dvh] flex flex-col">
        {/* Cabecera */}
        <div
          className="px-4 sm:px-5 py-3.5 text-white flex items-center justify-between shrink-0"
          style={{
            background:
              "linear-gradient(90deg, #003B73 0%, #0058A8 62%, #128A2A 100%)",
          }}
        >
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-[#47B527]" />
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                Ticket Listo para Enviar
              </h3>
              <p className="text-[11px] text-blue-100/85">
                Comprobante digital generado correctamente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-blue-100 hover:text-white p-1.5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Vista previa tipo Ticket */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 bg-slate-50/70">
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <span className="text-xs font-extrabold tracking-wider text-[#0058A8] block">
                  <span className="text-[#128A2A]">AGRO</span>FINANZAS
                </span>
                <span className="text-[11px] text-slate-400">
                  {datos.tipo === "COBRO"
                    ? "Comprobante de Pago"
                    : esVentaContado
                    ? "Comprobante de Venta Contado"
                    : "Comprobante de Venta a Credito"}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#47B527]/15 text-[#006B3C]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Registrado
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Cliente:</span>
                <span className="font-bold text-slate-900 text-right">
                  {datos.clienteNombre}
                </span>
              </div>
              {datos.clienteCi && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">CI:</span>
                  <span className="font-medium text-slate-800">
                    {datos.clienteCi}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Fecha:</span>
                <span className="font-medium text-slate-800">{datos.fecha}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Concepto:</span>
                <span className="font-medium text-slate-800 text-right">
                  {datos.concepto}
                </span>
              </div>
              {datos.modalidad && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Plan:</span>
                  <span className="font-medium text-slate-800">
                    {datos.cantidadPagos && datos.cantidadPagos > 1
                      ? `${datos.modalidad} (${datos.cantidadPagos} cuotas)`
                      : datos.modalidad}
                  </span>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                {datos.tipo === "COBRO" ? "Monto Abonado" : "Total Venta"}
              </span>
              <span className="text-lg font-extrabold text-[#006B3C]">
                {gs(
                  datos.tipo === "COBRO"
                    ? datos.montoAbonado
                    : datos.montoTotalVenta
                )}
              </span>
            </div>

            <div className="space-y-1.5 text-xs pt-1 border-t border-slate-100">
              {datos.tipo === "VENTA" && (
                <>
                  {esVentaContado ? (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pagado al contado:</span>
                      <span className="font-semibold text-slate-800">
                        {gs(datos.montoAbonado)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Entrega inicial:</span>
                        <span className="font-semibold text-slate-900">
                          {gs(datos.montoAbonado)}
                        </span>
                      </div>
                      {datos.fechaPrimerPago && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Fecha 1er pago:
                          </span>
                          <span className="font-semibold text-[#003B73]">
                            {datos.fechaPrimerPago}
                          </span>
                        </div>
                      )}
                      {datos.siguienteFechaCobro && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Siguiente cobro:
                          </span>
                          <span className="font-semibold text-[#0058A8]">
                            {datos.siguienteFechaCobro}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {datos.cargoExtra && datos.cargoExtra > 0 ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Cargo / Mora:</span>
                  <span className="font-semibold text-amber-700">
                    {gs(datos.cargoExtra)}
                  </span>
                </div>
              ) : null}

              <div className="flex justify-between pt-0.5">
                <span className="text-slate-600 font-semibold">
                  Saldo pendiente:
                </span>
                <span
                  className={`font-bold ${
                    datos.saldoRestante === 0
                      ? "text-[#006B3C]"
                      : "text-amber-700"
                  }`}
                >
                  {datos.saldoRestante === 0
                    ? "Gs. 0 (Liquidado)"
                    : gs(datos.saldoRestante)}
                </span>
              </div>
            </div>
          </div>

          {avisoPc && (
            <div className="p-2.5 rounded-xl bg-blue-50 border border-[#0058A8]/25 text-[11px] text-[#003B73] font-medium text-center">
              Imagen copiada al portapapeles. Presiona{" "}
              <strong className="font-bold">Ctrl + V</strong> dentro del chat de
              WhatsApp Web para enviarla.
            </div>
          )}

          {/* Botones de Accion */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleCompartirImagenWhatsapp}
              disabled={compartiendo}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold text-white rounded-xl shadow-md hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
              style={{
                background:
                  "linear-gradient(90deg, #128A2A 0%, #25D366 100%)",
              }}
            >
              <Share2 className="w-4 h-4" />
              {compartiendo
                ? "Generando imagen..."
                : "Compartir Imagen en WhatsApp"}
            </button>

            <a
              href={urlWhatsappTexto}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#006B3C] bg-[#47B527]/10 border border-[#47B527]/35 rounded-xl hover:bg-[#47B527]/20 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              {numeroWa
                ? "Enviar como Texto Directo al Cliente"
                : "Enviar como Texto por WhatsApp"}
            </a>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDescargarImagen}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#003B73] bg-white border border-slate-300 rounded-xl hover:bg-blue-50/40"
              >
                <Download className="w-3.5 h-3.5 text-[#0058A8]" />
                Descargar PNG
              </button>

              <button
                type="button"
                onClick={handleCopiarTexto}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                {copiado ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#006B3C]" />
                    <span className="text-[#006B3C]">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar texto</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cerrar comprobante
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}