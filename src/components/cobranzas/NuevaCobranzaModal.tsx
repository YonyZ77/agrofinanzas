"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  X,
  ShoppingBag,
  Calculator,
  UserPlus,
  Check,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  TicketComprobanteModal,
  type DatosTicket,
} from "@/components/ui/TicketComprobanteModal";

interface ClienteOption {
  id: number;
  nombre: string;
  ci: string | null;
  telefono?: string | null;
}

interface ModalidadOption {
  id: number;
  nombre: string;
  diasCiclo: number;
}

interface NuevaCobranzaModalProps {
  clientes: ClienteOption[];
  modalidades: ModalidadOption[];
  clienteIdPreseleccionado?: number;
}

interface CuotaPreview {
  numero: number;
  fechaStr: string;
  monto: number;
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function formatearMilesInput(valor: string): string {
  const soloDigitos = valor.replace(/\D/g, "");
  if (!soloDigitos) return "";
  const limpio = soloDigitos.replace(/^0+(?=\d)/, "");
  return limpio.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parsearMiles(valorFormateado: string): number {
  const soloDigitos = valorFormateado.replace(/\D/g, "");
  return soloDigitos ? parseInt(soloDigitos, 10) : 0;
}

function calcularFechaCuota(
  fechaInicioIso: string,
  indiceCuota: number,
  modalidadId: number,
  diasCiclo: number
): string {
  const [y, m, d] = fechaInicioIso.split("-").map(Number);
  if (!y || !m || !d) return fechaInicioIso;

  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  if (modalidadId === 7) {
    const targetMonth = base.getUTCMonth() + indiceCuota;
    const targetYear = base.getUTCFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const ultimoDiaMes = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    base.setUTCFullYear(targetYear, normalizedMonth, Math.min(d, ultimoDiaMes));
  } else {
    base.setUTCDate(base.getUTCDate() + indiceCuota * diasCiclo);
  }

  return base.toLocaleDateString("es-PY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function NuevaCobranzaModal({
  clientes,
  modalidades,
  clienteIdPreseleccionado,
}: NuevaCobranzaModalProps) {
  const router = useRouter();
  const { toast } = useUI();

  const hoyIso = new Date().toISOString().split("T")[0];

  const [abierto, setAbierto] = useState(false);
  const [listaClientes, setListaClientes] = useState<ClienteOption[]>(clientes);
  const [clienteId, setClienteId] = useState<string>(
    clienteIdPreseleccionado ? String(clienteIdPreseleccionado) : ""
  );

  // Estados para alta rapida de cliente inline
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoCi, setNuevoCi] = useState("");
  const [nuevoTelefono, setNuevoTelefono] = useState("");
  const [nuevaDireccion, setNuevaDireccion] = useState("");
  const [guardandoCliente, setGuardandoCliente] = useState(false);

  // Plan de pago
  const modalidadDefault =
    modalidades.find((m) => m.id === 4) || modalidades[0];
  const [modalidadPagoId, setModalidadPagoId] = useState<string>(
    modalidadDefault ? String(modalidadDefault.id) : "4"
  );
  const [cantidadPagos, setCantidadPagos] = useState("1");
  const [entregaInicial, setEntregaInicial] = useState("");
  const [verCronograma, setVerCronograma] = useState(true);

  // Estados de la venta / producto y fechas
  const [concepto, setConcepto] = useState("");
  const [precio, setPrecio] = useState("");
  const [costo, setCosto] = useState("");
  const [fechaCompra, setFechaCompra] = useState(hoyIso);
  const [fechaInicio, setFechaInicio] = useState(hoyIso);
  const [fechaInicioEditada, setFechaInicioEditada] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [ticketVenta, setTicketVenta] = useState<DatosTicket | null>(null);

  const modalidadActual = useMemo(
    () =>
      modalidades.find((m) => m.id === Number(modalidadPagoId)) || {
        id: 4,
        nombre: "Semanal",
        diasCiclo: 7,
      },
    [modalidades, modalidadPagoId]
  );

  const esContado = modalidadActual.id === 0;
  const precioNum = parsearMiles(precio);
  const costoNum = parsearMiles(costo);
  const entregaNum = esContado ? precioNum : parsearMiles(entregaInicial);
  const cuotasNum = esContado
    ? 1
    : Math.max(1, Math.min(120, Math.round(Number(cantidadPagos || 1))));

  const saldoAFinanciar = Math.max(0, precioNum - entregaNum);
  const valorCuotaEstimada =
    cuotasNum > 0 ? Math.ceil(saldoAFinanciar / cuotasNum) : 0;
  const gananciaEstimada = costo.trim() !== "" ? precioNum - costoNum : null;

  const cronogramaCuotas = useMemo<CuotaPreview[]>(() => {
    if (esContado || saldoAFinanciar <= 0) return [];

    const lista: CuotaPreview[] = [];
    let acumulado = 0;

    for (let i = 0; i < cuotasNum; i++) {
      const esUltima = i === cuotasNum - 1;
      const montoCuota = esUltima
        ? Math.max(0, saldoAFinanciar - acumulado)
        : Math.min(valorCuotaEstimada, saldoAFinanciar - acumulado);

      acumulado += montoCuota;

      lista.push({
        numero: i + 1,
        fechaStr: calcularFechaCuota(
          fechaInicio || fechaCompra,
          i,
          modalidadActual.id,
          modalidadActual.diasCiclo
        ),
        monto: montoCuota,
      });
    }

    return lista;
  }, [
    esContado,
    saldoAFinanciar,
    cuotasNum,
    valorCuotaEstimada,
    fechaInicio,
    fechaCompra,
    modalidadActual,
  ]);

  const opcionesClientes = useMemo(
    () =>
      [...listaClientes]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
        .map((c) => ({
          value: String(c.id),
          label: c.nombre,
          sublabel: c.ci ? `CI: ${c.ci}` : "Sin CI registrada",
        })),
    [listaClientes]
  );

  const handleModalidadChange = (nuevoId: string) => {
    setModalidadPagoId(nuevoId);
    if (Number(nuevoId) === 0) {
      setCantidadPagos("1");
      setEntregaInicial("");
    } else if (cantidadPagos === "1") {
      setCantidadPagos("4");
    }
  };

  const handleFechaCompraChange = (nuevaFecha: string) => {
    setFechaCompra(nuevaFecha);
    if (!fechaInicioEditada || esContado) {
      setFechaInicio(nuevaFecha);
    }
  };

  const resetNuevoCliente = () => {
    setNuevoNombre("");
    setNuevoCi("");
    setNuevoTelefono("");
    setNuevaDireccion("");
    setCreandoCliente(false);
  };

  const resetForm = () => {
    const fechaActual = new Date().toISOString().split("T")[0];
    if (!clienteIdPreseleccionado) setClienteId("");
    resetNuevoCliente();
    setModalidadPagoId(modalidadDefault ? String(modalidadDefault.id) : "4");
    setCantidadPagos("1");
    setEntregaInicial("");
    setConcepto("");
    setPrecio("");
    setCosto("");
    setFechaCompra(fechaActual);
    setFechaInicio(fechaActual);
    setFechaInicioEditada(false);
    setObservacion("");
  };

  const handleCrearClienteRapido = async () => {
    if (!nuevoNombre.trim()) {
      toast.warning(
        "Falta el nombre",
        "Ingresa el nombre completo del nuevo cliente."
      );
      return;
    }

    setGuardandoCliente(true);
    try {
      const res = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoNombre.trim(),
          ci: nuevoCi.replace(/[^\d]/g, "").trim() || null,
          telefono: nuevoTelefono.trim() || null,
          direccion: nuevaDireccion.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo registrar el cliente",
          data.error || "Verifica los datos ingresados."
        );
        return;
      }

      const clienteCreado: ClienteOption = {
        id: data.id,
        nombre: data.nombre,
        ci: data.ci ?? null,
        telefono: data.telefono ?? (nuevoTelefono.trim() || null),
      };

      setListaClientes((prev) => [...prev, clienteCreado]);
      setClienteId(String(clienteCreado.id));
      resetNuevoCliente();
      toast.success(
        "Cliente creado y seleccionado",
        `${clienteCreado.nombre} listo para asignar la venta.`
      );
    } catch {
      toast.error("Error de red", "No se pudo registrar el cliente.");
    } finally {
      setGuardandoCliente(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!clienteId) {
      toast.warning(
        "Selecciona un cliente",
        "Debes elegir o crear un cliente para la venta."
      );
      return;
    }
    if (!concepto.trim()) {
      toast.warning(
        "Falta el producto",
        "Ingresa el nombre del articulo o concepto."
      );
      return;
    }
    if (precioNum <= 0) {
      toast.warning(
        "Precio invalido",
        "El precio de venta debe ser mayor a Gs. 0."
      );
      return;
    }
    if (!esContado && entregaNum > precioNum) {
      toast.warning(
        "Entrega inicial mayor al precio",
        "La entrega inicial no puede superar el valor total de la venta."
      );
      return;
    }

    setGuardando(true);
    try {
      const abonadoInicial = esContado ? precioNum : entregaNum;
      const fechaBaseInicio = esContado
        ? fechaCompra
        : fechaInicio || fechaCompra;

      const res = await fetch("/api/cobranzas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clienteId: Number(clienteId),
          modalidadPagoId: Number(modalidadPagoId),
          concepto: concepto.trim(),
          precio: precioNum,
          costo: costo.trim() !== "" ? costoNum : null,
          cantidadPagos: esContado ? 1 : cuotasNum,
          entregaInicial: abonadoInicial,
          fechaCompra,
          fechaInicio: fechaBaseInicio,
          observacion: observacion.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(
          "No se pudo crear la venta",
          data.error || "Revisa los campos obligatorios."
        );
        setGuardando(false);
        return;
      }

      const clienteSel = listaClientes.find((c) => c.id === Number(clienteId));
      const saldoRestante = Math.max(0, precioNum - abonadoInicial);

      const fechaPrimerPagoStr = !esContado
        ? cronogramaCuotas[0]?.fechaStr ||
          calcularFechaCuota(
            fechaBaseInicio,
            0,
            modalidadActual.id,
            modalidadActual.diasCiclo
          )
        : null;

      const siguienteFechaCobroStr =
        !esContado && saldoRestante > 0
          ? cronogramaCuotas[1]?.fechaStr ||
            calcularFechaCuota(
              fechaBaseInicio,
              1,
              modalidadActual.id,
              modalidadActual.diasCiclo
            )
          : null;

      toast.success(
        esContado ? "Venta al contado registrada" : "Venta / Credito creado",
        `${concepto.trim()} por ${gs(precioNum)} registrado correctamente.`
      );

      setTicketVenta({
        tipo: "VENTA",
        numeroOperacion: data?.id,
        clienteNombre: clienteSel?.nombre || "Cliente",
        clienteCi: clienteSel?.ci ?? null,
        clienteTelefono: clienteSel?.telefono ?? null,
        concepto: concepto.trim(),
        fecha: fechaCompra,
        modalidad: modalidadActual.nombre,
        cantidadPagos: esContado ? 1 : cuotasNum,
        esContado,
        fechaPrimerPago: fechaPrimerPagoStr,
        siguienteFechaCobro: siguienteFechaCobroStr,
        montoTotalVenta: precioNum,
        montoAbonado: abonadoInicial,
        saldoRestante,
        observacion: observacion.trim() || null,
      });

      setAbierto(false);
      resetForm();
      router.refresh();
    } catch {
      toast.error("Error de conexion", "No se pudo guardar la operacion.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-xl hover:opacity-95 active:scale-[0.98] transition-all shadow-md"
        style={{
          background:
            "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
        }}
      >
        <Plus className="w-4 h-4" />
        Nueva Venta / Credito
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
            {/* Cabecera fija con Degradado Oficial */}
            <div
              className="px-4 sm:px-5 py-3.5 sm:py-4 text-white flex items-center justify-between shrink-0"
              style={{
                background:
                  "linear-gradient(90deg, #061B49 0%, #09359A 70%, #269E68 100%)",
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ShoppingBag className="w-5 h-5 text-[#7CE84B] shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">
                    {esContado
                      ? "Nueva Venta al Contado"
                      : "Nueva Venta / Credito"}
                  </h3>
                  <p className="text-xs text-blue-100/80 truncate">
                    {esContado
                      ? "Cobro total en el acto sin cuotas pendientes"
                      : "Registra un articulo financiado o venta al contado"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="text-blue-100 hover:text-white p-1.5 rounded-lg shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulario con scroll interno */}
            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 space-y-4 overflow-y-auto"
            >
              {/* 1. Selector de Cliente con opcion de Alta Rapida */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase">
                    Cliente *
                  </label>

                  {!clienteIdPreseleccionado && (
                    <button
                      type="button"
                      onClick={() => setCreandoCliente((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#09359A] hover:text-[#27851B]"
                    >
                      {creandoCliente ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>Elegir existente</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>+ Nuevo cliente</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {!creandoCliente ? (
                  <CustomSelect
                    searchable
                    placeholder="Buscar cliente por nombre o CI..."
                    options={opcionesClientes}
                    value={clienteId}
                    onChange={setClienteId}
                    disabled={Boolean(clienteIdPreseleccionado)}
                  />
                ) : (
                  <div className="p-3.5 rounded-xl bg-blue-50/40 border border-[#09359A]/25 space-y-3">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#09359A] block">
                      Alta rapida de cliente
                    </span>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                        Nombre Completo *
                      </label>
                      <input
                        type="text"
                        value={nuevoNombre}
                        onChange={(e) => setNuevoNombre(e.target.value)}
                        placeholder="Ej: Maria Gomez"
                        className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                          Cedula (CI)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={nuevoCi}
                          onChange={(e) => setNuevoCi(e.target.value)}
                          placeholder="Ej: 4521890"
                          className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                          Telefono / WhatsApp
                        </label>
                        <input
                          type="tel"
                          inputMode="tel"
                          value={nuevoTelefono}
                          onChange={(e) => setNuevoTelefono(e.target.value)}
                          placeholder="Ej: 0981 123 456"
                          className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                        Direccion / Barrio (Opcional)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={nuevaDireccion}
                          onChange={(e) => setNuevaDireccion(e.target.value)}
                          placeholder="Ej: Barrio San Pedro, Encarnacion"
                          className="flex-1 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                        <button
                          type="button"
                          onClick={handleCrearClienteRapido}
                          disabled={guardandoCliente}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#061B49] text-white rounded-lg hover:bg-[#09359A] disabled:opacity-50 shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {guardandoCliente ? "Guardando..." : "Crear"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Plan de Pago con Botones Rapidos */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1.5">
                    Plan de Pago *
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {modalidades.map((m) => {
                      const seleccionada = m.id === modalidadActual.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleModalidadChange(String(m.id))}
                          className={`px-2 py-2 rounded-lg text-xs font-semibold border transition-all text-center ${
                            seleccionada
                              ? "bg-[#061B49] text-white border-[#061B49] shadow-sm"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-blue-50/40"
                          }`}
                        >
                          {m.nombre}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Solo mostrar cuotas y entrega inicial si NO es Contado */}
                {!esContado && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Cant. Cuotas
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        required
                        min={1}
                        max={120}
                        value={cantidadPagos}
                        onChange={(e) => setCantidadPagos(e.target.value)}
                        className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Entrega Inicial (Gs.)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={entregaInicial}
                        onChange={(e) =>
                          setEntregaInicial(formatearMilesInput(e.target.value))
                        }
                        placeholder="0"
                        className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Articulo / Concepto */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Producto / Concepto *
                </label>
                <input
                  type="text"
                  required
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  placeholder="Ej: Guardarropas Abba, Celular Samsung..."
                  className="w-full px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              {/* 4. Precio y Costo */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Precio Venta (Gs.) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={precio}
                    onChange={(e) =>
                      setPrecio(formatearMilesInput(e.target.value))
                    }
                    placeholder="1.500.000"
                    className="w-full px-3 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Costo (Gs.)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={costo}
                    onChange={(e) =>
                      setCosto(formatearMilesInput(e.target.value))
                    }
                    placeholder="880.000"
                    className="w-full px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>
              </div>

              {/* 5. Fechas: Si es Contado solo Fecha de Venta; si es Credito ambas */}
              <div
                className={`grid grid-cols-1 ${
                  esContado ? "" : "sm:grid-cols-2"
                } gap-3`}
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    {esContado
                      ? "Fecha de Venta / Cobro *"
                      : "Fecha de Venta *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaCompra}
                    onChange={(e) => handleFechaCompraChange(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm sm:text-xs text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                  />
                </div>

                {!esContado && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Fecha de Inicio Cobro *
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaInicio}
                      onChange={(e) => {
                        setFechaInicio(e.target.value);
                        setFechaInicioEditada(true);
                      }}
                      className="w-full px-3 py-2.5 text-sm sm:text-xs text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                    />
                  </div>
                )}
              </div>

              {/* 6. Resumen en Vivo (Contado vs Credito) */}
              {precioNum > 0 && (
                <div
                  className={`rounded-xl border overflow-hidden ${
                    esContado
                      ? "bg-[#5FD136]/10 border-[#35A839]/30"
                      : "bg-blue-50/70 border-[#09359A]/25"
                  }`}
                >
                  <div className="p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    {esContado ? (
                      <div className="flex items-center gap-2 text-[#1E6B14]">
                        <CheckCircle2 className="w-4 h-4 text-[#27851B] shrink-0" />
                        <span>
                          <strong>Venta al Contado:</strong> Se cobrara la
                          totalidad (<strong>{gs(precioNum)}</strong>) en la
                          fecha de venta.
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-[#061B49]">
                        <Calculator className="w-4 h-4 text-[#09359A] shrink-0" />
                        <span>
                          Plan <strong>{modalidadActual.nombre}</strong>:{" "}
                          {saldoAFinanciar === 0 ? (
                            <strong>Pagado con entrega inicial</strong>
                          ) : (
                            <>
                              <strong>{cuotasNum}</strong> cuota
                              {cuotasNum > 1 ? "s" : ""} de{" "}
                              <strong>{gs(valorCuotaEstimada)}</strong>
                            </>
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {gananciaEstimada !== null && (
                        <span className="font-semibold text-[#27851B]">
                          Ganancia: {gs(gananciaEstimada)}
                        </span>
                      )}

                      {!esContado && cronogramaCuotas.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setVerCronograma((prev) => !prev)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-blue-50 text-[#09359A] font-semibold border border-[#09359A]/20"
                        >
                          <CalendarDays className="w-3.5 h-3.5" />
                          <span>
                            {verCronograma ? "Ocultar" : "Ver fechas"}
                          </span>
                          {verCronograma ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {!esContado &&
                    verCronograma &&
                    cronogramaCuotas.length > 0 && (
                      <div className="border-t border-[#09359A]/15 bg-white/90 max-h-36 overflow-y-auto divide-y divide-slate-100">
                        {cronogramaCuotas.map((c) => (
                          <div
                            key={c.numero}
                            className="px-3 py-1.5 text-xs flex items-center justify-between text-slate-700"
                          >
                            <span className="font-medium text-slate-500">
                              Cuota {c.numero}/{cuotasNum}
                            </span>
                            <span className="text-slate-600">{c.fechaStr}</span>
                            <span className="font-semibold text-slate-900">
                              {gs(c.monto)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              )}

              {/* 7. Observacion */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Observacion (Opcional)
                </label>
                <input
                  type="text"
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Detalle adicional..."
                  className="w-full px-3 py-2.5 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                />
              </div>

              {/* Botones */}
              <div className="pt-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-center"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando || creandoCliente}
                  className="px-5 py-2.5 text-xs font-semibold text-white rounded-xl hover:opacity-95 disabled:opacity-50 shadow-sm text-center"
                  style={{
                    background:
                      "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
                  }}
                >
                  {guardando
                    ? "Registrando..."
                    : esContado
                    ? "Registrar Venta Contado"
                    : "Guardar Venta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ticketVenta && (
        <TicketComprobanteModal
          datos={ticketVenta}
          onClose={() => setTicketVenta(null)}
        />
      )}
    </>
  );
}