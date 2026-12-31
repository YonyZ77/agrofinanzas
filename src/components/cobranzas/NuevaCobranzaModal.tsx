"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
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
  Package,
  Loader2,
  UserCheck,
  Search,
} from "lucide-react";
import { useUI } from "@/components/ui/UIProvider";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { InputGuaranies } from "@/components/ui/InputGuaranies";
import {
  TicketComprobanteModal,
  type DatosTicket,
} from "@/components/ui/TicketComprobanteModal";
import { hoyIsoParaguay, parsearMilesInput } from "@/lib/formatters";

type TipoDocumento = "CI" | "RUC" | "DNI";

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

interface ProductoOption {
  id: number;
  codigo: string | null;
  nombre: string;
  categoria: string | null;
  proveedor: string | null;
  costo: number | null;
  costoInstalacion: number;
  costoFlete: number;
  precio: number;
  stock: number;
  activo: boolean;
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

const CATEGORIAS_SUGERIDAS = [
  "Electrodomésticos",
  "Electrónica",
  "Muebles",
  "Crédito",
];

const CATEGORIAS_KEY = "agrofinanzas_categorias";

function formatearDocumento(valor: string, tipo: TipoDocumento): string {
  const digitos = valor.replace(/[^\d]/g, "");
  if (!digitos) return "";

  if (tipo === "RUC") {
    // Hasta 8 dígitos + guion + 1 dígito verificador: 4567890-1
    const limitado = digitos.slice(0, 9);
    if (limitado.length <= 1) return limitado;
    return `${limitado.slice(0, -1)}-${limitado.slice(-1)}`;
  }

  if (tipo === "DNI") {
    // Formato argentino con puntos: 35.123.456
    const limitado = digitos.slice(0, 8);
    return limitado.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  // CI paraguaya con puntos: 5.061.299
  const limitado = digitos.slice(0, 7);
  return limitado.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function getLabelDocumento(tipo: TipoDocumento): string {
  if (tipo === "RUC") return "Número de RUC";
  if (tipo === "DNI") return "Número de DNI";
  return "Cédula (CI)";
}

function getPlaceholderDocumento(tipo: TipoDocumento): string {
  if (tipo === "RUC") return "Ej: 5061299-4";
  if (tipo === "DNI") return "Ej: 35.123.456";
  return "Ej: 5.061.299";
}

function gs(valor: number) {
  return `Gs. ${Math.round(valor).toLocaleString("es-PY")}`;
}

function calcularFechaCuota(
  fechaInicioIso: string,
  indiceCuota: number,
  modalidadNombre: string,
  diasCiclo: number
): string {
  const [y, m, d] = fechaInicioIso.split("-").map(Number);
  if (!y || !m || !d) return fechaInicioIso;

  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const esMensual =
    diasCiclo === 30 || modalidadNombre.toLowerCase().includes("mensual");

  if (esMensual) {
    const targetMonth = base.getUTCMonth() + indiceCuota;
    const targetYear = base.getUTCFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const ultimoDiaMes = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    base.setUTCFullYear(targetYear, normalizedMonth, Math.min(d, ultimoDiaMes));
  } else {
    base.setUTCDate(base.getUTCDate() + indiceCuota * Math.max(1, diasCiclo));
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

  const hoyIso = hoyIsoParaguay();

  const [montado, setMontado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [listaClientes, setListaClientes] = useState<ClienteOption[]>(clientes);
  const [clienteId, setClienteId] = useState<string>(
    clienteIdPreseleccionado ? String(clienteIdPreseleccionado) : ""
  );

  // Catálogo de productos
  const [productosCatalogo, setProductosCatalogo] = useState<ProductoOption[]>(
    []
  );
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [productoId, setProductoId] = useState<string>("");
  const [mostrarSugerenciasProducto, setMostrarSugerenciasProducto] = useState(false);
  const [creandoProductoRapido, setCreandoProductoRapido] = useState(false);
  const [nuevoProdCodigo, setNuevoProdCodigo] = useState("");
  const [guardandoProductoRapido, setGuardandoProductoRapido] = useState(false);
  const [cobrador, setCobrador] = useState("");

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    setListaClientes(clientes);
  }, [clientes]);

  // Cargar productos activos al abrir el modal
  useEffect(() => {
    if (!abierto || productosCatalogo.length > 0) return;

    let cancelado = false;
    const cargar = async () => {
      setCargandoProductos(true);
      try {
        const res = await fetch("/api/productos?activo=true");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelado && Array.isArray(data)) {
          setProductosCatalogo(data);
        }
      } catch {
        // Si falla la red, el usuario igual puede cargar el concepto manualmente
      } finally {
        if (!cancelado) setCargandoProductos(false);
      }
    };

    cargar();
    return () => {
      cancelado = true;
    };
  }, [abierto, productosCatalogo.length]);

  // Bloquea el scroll del fondo en móvil y PC
  useEffect(() => {
    if (!abierto) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      html.style.overflow = prevHtmlOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.overflow = prevBodyOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [abierto]);

  // Estados para alta rapida de cliente inline
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [verMasCliente, setVerMasCliente] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoTipoDoc, setNuevoTipoDoc] = useState<TipoDocumento>("CI");
  const [nuevoCi, setNuevoCi] = useState("");
  const [nuevoCodigoFacturacion, setNuevoCodigoFacturacion] = useState("");
  const [nuevoTelefono, setNuevoTelefono] = useState("");
  const [nuevoEmail, setNuevoEmail] = useState("");
  const [nuevoDepartamento, setNuevoDepartamento] = useState("");
  const [nuevaCiudad, setNuevaCiudad] = useState("");
  const [nuevoBarrio, setNuevoBarrio] = useState("");
  const [nuevaDireccion, setNuevaDireccion] = useState("");
  const [nuevoMapsUrl, setNuevoMapsUrl] = useState("");
  const [nuevoLugarTrabajo, setNuevoLugarTrabajo] = useState("");
  const [nuevasReferencias, setNuevasReferencias] = useState("");
  const [nuevoGaranteNombre, setNuevoGaranteNombre] = useState("");
  const [nuevoGaranteCi, setNuevoGaranteCi] = useState("");
  const [nuevoGaranteTelefono, setNuevoGaranteTelefono] = useState("");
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

  // Categorías personalizadas (persistidas en localStorage)
  const [categorias, setCategorias] = useState<string[]>(CATEGORIAS_SUGERIDAS);
  const [categoria, setCategoria] = useState("");
  const [creandoCategoria, setCreandoCategoria] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState("");

  useEffect(() => {
    try {
      const guardadas = localStorage.getItem(CATEGORIAS_KEY);
      if (guardadas) {
        const parsed = JSON.parse(guardadas);
        if (Array.isArray(parsed)) {
          const combinadas = Array.from(
            new Set([...CATEGORIAS_SUGERIDAS, ...parsed.filter(Boolean)])
          );
          setCategorias(combinadas);
        }
      }
    } catch {
      // Si falla el parseo, mantiene las sugeridas
    }
  }, []);

  const opcionesCategorias = useMemo(
    () =>
      [...categorias]
        .sort((a, b) => a.localeCompare(b, "es"))
        .map((cat) => ({
          value: cat,
          label: cat,
        })),
    [categorias]
  );

  const [concepto, setConcepto] = useState("");

  const productosFiltrados = useMemo(() => {
    const q = concepto.trim().toLowerCase();
    const lista = q
      ? productosCatalogo.filter(
          (p) =>
            p.nombre.toLowerCase().includes(q) ||
            (p.codigo && p.codigo.toLowerCase().includes(q)) ||
            (p.categoria && p.categoria.toLowerCase().includes(q))
        )
      : productosCatalogo;
    return lista.slice(0, 8);
  }, [productosCatalogo, concepto]);

  const existeProductoExacto = useMemo(() => {
    const q = concepto.trim().toLowerCase();
    if (!q) return true;
    return productosCatalogo.some((p) => p.nombre.toLowerCase() === q);
  }, [productosCatalogo, concepto]);

  // Estados de la venta / producto y fechas
  const [precio, setPrecio] = useState("");
  const [costo, setCosto] = useState("");
  const [costoInstalacion, setCostoInstalacion] = useState("");
  const [costoFlete, setCostoFlete] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [facturaNumero, setFacturaNumero] = useState("");
  const [verDatosComerciales, setVerDatosComerciales] = useState(false);

  const [fechaCompra, setFechaCompra] = useState(hoyIso);
  const [fechaInicio, setFechaInicio] = useState(hoyIso);
  const [fechaInicioEditada, setFechaInicioEditada] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [ticketVenta, setTicketVenta] = useState<DatosTicket | null>(null);

  const handleSeleccionarProducto = (nuevoId: string) => {
    setProductoId(nuevoId);
    if (!nuevoId) return;

    const prod = productosCatalogo.find((p) => String(p.id) === nuevoId);
    if (!prod) return;

    setConcepto(prod.nombre);
    setPrecio(String(prod.precio));
    setCosto(prod.costo !== null ? String(prod.costo) : "");
    setCostoInstalacion(
      prod.costoInstalacion > 0 ? String(prod.costoInstalacion) : ""
    );
    setCostoFlete(prod.costoFlete > 0 ? String(prod.costoFlete) : "");

    if (prod.categoria) {
      setCategorias((prev) => {
        if (
          prev.some((c) => c.toLowerCase() === prod.categoria!.toLowerCase())
        ) {
          return prev;
        }
        return [...prev, prod.categoria!];
      });
      setCategoria(prod.categoria);
    } else {
      setCategoria("");
    }

    if (prod.proveedor) {
      setProveedor(prod.proveedor);
      setVerDatosComerciales(true);
    } else {
      setProveedor("");
    }
    setMostrarSugerenciasProducto(false);
    setCreandoProductoRapido(false);
  };

  const handleGuardarProductoRapido = async () => {
    const nombreLimpio = concepto.trim();
    if (!nombreLimpio) {
      toast.warning(
        "Falta el nombre",
        "Escribí el nombre del producto antes de guardarlo en el catálogo."
      );
      return;
    }
    if (precioNum <= 0) {
      toast.warning(
        "Falta el precio",
        "Completá el Precio Venta / Total (mayor a Gs. 0) para guardar en el catálogo."
      );
      return;
    }

    setGuardandoProductoRapido(true);
    try {
      const res = await fetch("/api/productos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: nuevoProdCodigo.trim() || null,
          nombre: nombreLimpio,
          categoria: categoria.trim() || null,
          proveedor: proveedor.trim() || null,
          costo: costo.trim() !== "" ? costoNum : null,
          costoInstalacion: instalacionNum,
          costoFlete: fleteNum,
          precio: precioNum,
          stock: 0,
          activo: true,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "No se pudo guardar en catálogo",
          data.error || "Verificá los datos del producto."
        );
        return;
      }

      const creado: ProductoOption = {
        id: data.id,
        codigo: data.codigo ?? null,
        nombre: data.nombre,
        categoria: data.categoria ?? null,
        proveedor: data.proveedor ?? null,
        costo: data.costo ?? null,
        costoInstalacion: data.costoInstalacion ?? 0,
        costoFlete: data.costoFlete ?? 0,
        precio: data.precio,
        stock: data.stock ?? 0,
        activo: true,
      };

      setProductosCatalogo((prev) => [creado, ...prev]);
      setProductoId(String(creado.id));
      setNuevoProdCodigo("");
      setCreandoProductoRapido(false);
      setMostrarSugerenciasProducto(false);
      toast.success(
        "Producto guardado en catálogo",
        `"${creado.nombre}" quedó vinculado a esta venta.`
      );
    } catch {
      toast.error("Error de red", "No se pudo guardar el producto en el catálogo.");
    } finally {
      setGuardandoProductoRapido(false);
    }
  };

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
  const precioNum = parsearMilesInput(precio);
  const costoNum = parsearMilesInput(costo);
  const instalacionNum = parsearMilesInput(costoInstalacion);
  const fleteNum = parsearMilesInput(costoFlete);
  const entregaNum = esContado ? precioNum : parsearMilesInput(entregaInicial);
  const cuotasNum = esContado
    ? 1
    : Math.max(1, Math.min(120, Math.round(Number(cantidadPagos || 1))));

  const hayCostosCargados =
    costo.trim() !== "" ||
    costoInstalacion.trim() !== "" ||
    costoFlete.trim() !== "";

  const costoTotalCalculado = costoNum + instalacionNum + fleteNum;
  const gananciaEstimada =
    hayCostosCargados && precioNum > 0
      ? precioNum - costoTotalCalculado
      : null;

  const saldoAFinanciar = Math.max(0, precioNum - entregaNum);
  const valorCuotaEstimada =
    cuotasNum > 0 ? Math.ceil(saldoAFinanciar / cuotasNum) : 0;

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
          modalidadActual.nombre,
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

  const handleGuardarCategoria = () => {
    const limpia = nuevaCategoria.trim();
    if (!limpia) {
      toast.warning("Falta el nombre", "Escribí el nombre de la categoría.");
      return;
    }

    const yaExiste = categorias.find(
      (c) => c.toLowerCase() === limpia.toLowerCase()
    );

    if (yaExiste) {
      setCategoria(yaExiste);
      setNuevaCategoria("");
      setCreandoCategoria(false);
      return;
    }

    const actualizadas = [...categorias, limpia];
    setCategorias(actualizadas);
    setCategoria(limpia);
    setNuevaCategoria("");
    setCreandoCategoria(false);

    try {
      localStorage.setItem(CATEGORIAS_KEY, JSON.stringify(actualizadas));
    } catch {
      // Ignorar si localStorage no está disponible
    }

    toast.success(
      "Categoría guardada",
      `"${limpia}" ya está disponible en la lista.`
    );
  };

  const resetNuevoCliente = () => {
    setNuevoNombre("");
    setNuevoTipoDoc("CI");
    setNuevoCi("");
    setNuevoCodigoFacturacion("");
    setNuevoTelefono("");
    setNuevoEmail("");
    setNuevoDepartamento("");
    setNuevaCiudad("");
    setNuevoBarrio("");
    setNuevaDireccion("");
    setNuevoMapsUrl("");
    setNuevoLugarTrabajo("");
    setNuevasReferencias("");
    setNuevoGaranteNombre("");
    setNuevoGaranteCi("");
    setNuevoGaranteTelefono("");
    setVerMasCliente(false);
    setCreandoCliente(false);
  };

  const resetForm = () => {
    const fechaActual = hoyIsoParaguay();
    if (!clienteIdPreseleccionado) setClienteId("");
    resetNuevoCliente();
    setModalidadPagoId(modalidadDefault ? String(modalidadDefault.id) : "4");
    setCantidadPagos("1");
    setEntregaInicial("");
    setProductoId("");
    setMostrarSugerenciasProducto(false);
    setCreandoProductoRapido(false);
    setNuevoProdCodigo("");
    setCobrador("");
    setCategoria("");
    setCreandoCategoria(false);
    setNuevaCategoria("");
    setConcepto("");
    setPrecio("");
    setCosto("");
    setCostoInstalacion("");
    setCostoFlete("");
    setProveedor("");
    setFacturaNumero("");
    setVerDatosComerciales(false);
    setFechaCompra(fechaActual);
    setFechaInicio(fechaActual);
    setFechaInicioEditada(false);
    setObservacion("");
  };

  const abrirModal = () => {
    const fechaActual = hoyIsoParaguay();
    if (!concepto && !precio) {
      setFechaCompra(fechaActual);
      if (!fechaInicioEditada) setFechaInicio(fechaActual);
    }
    setAbierto(true);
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
      const ciLimpio =
        nuevoTipoDoc === "RUC"
          ? nuevoCi.replace(/[^\d-]/g, "").trim() || null
          : nuevoCi.replace(/[^\d]/g, "").trim() || null;

      const rucLimpio = nuevoTipoDoc === "RUC" ? ciLimpio : null;

      const res = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoNombre.trim(),
          tipoDocumento: nuevoTipoDoc,
          ci: ciLimpio,
          ruc: rucLimpio,
          codigoFacturacion: nuevoCodigoFacturacion.trim() || rucLimpio || ciLimpio,
          telefono: nuevoTelefono.trim() || null,
          email: nuevoEmail.trim() || null,
          departamento: nuevoDepartamento.trim() || null,
          ciudad: nuevaCiudad.trim() || null,
          barrio: nuevoBarrio.trim() || null,
          direccion: nuevaDireccion.trim() || null,
          mapsUrl: nuevoMapsUrl.trim() || null,
          lugarTrabajo: nuevoLugarTrabajo.trim() || null,
          referencias: nuevasReferencias.trim() || null,
          garanteNombre: nuevoGaranteNombre.trim() || null,
          garanteCi: nuevoGaranteCi.replace(/[^\d]/g, "").trim() || null,
          garanteTelefono: nuevoGaranteTelefono.trim() || null,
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
          productoId: productoId ? Number(productoId) : null,
          categoria: categoria.trim() || null,
          concepto: concepto.trim(),
          proveedor: proveedor.trim() || null,
          facturaNumero: facturaNumero.trim() || null,
          cobrador: cobrador.trim() || null,
          precio: precioNum,
          costo: costo.trim() !== "" ? costoNum : null,
          costoInstalacion: instalacionNum,
          costoFlete: fleteNum,
          ganancia: gananciaEstimada,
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
            modalidadActual.nombre,
            modalidadActual.diasCiclo
          )
        : null;

      const siguienteFechaCobroStr =
        !esContado && saldoRestante > 0
          ? cronogramaCuotas[1]?.fechaStr ||
            calcularFechaCuota(
              fechaBaseInicio,
              1,
              modalidadActual.nombre,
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
        onClick={abrirModal}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-xl hover:opacity-95 active:scale-[0.98] transition-all shadow-md"
        style={{
          background:
            "linear-gradient(90deg, #09359A 0%, #269E68 65%, #5FD136 100%)",
        }}
      >
        <Plus className="w-4 h-4" />
        Nueva Venta / Credito
      </button>

      {montado &&
        abierto &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#001F3F]/75 flex items-end sm:items-center justify-center p-0 sm:p-4 text-slate-900 overflow-hidden touch-none"
          >
            <div className="w-full sm:max-w-lg bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-left max-h-[92dvh] flex flex-col">
              {/* Cabecera fija sin touch-scroll */}
              <div
                className="px-4 sm:px-5 py-3.5 sm:py-4 text-white flex items-center justify-between shrink-0 touch-none"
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
                  aria-label="Cerrar modal"
                  className="text-blue-100 hover:text-white p-1.5 rounded-lg shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex-1 flex flex-col min-h-0"
              >
                {/* Cuerpo scrollable aislado y acelerado para móvil */}
                <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                      Vendido por / Cobrador
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={cobrador}
                        onChange={(e) => setCobrador(e.target.value)}
                        placeholder="Usuario actual si queda vacío"
                        className="w-full pl-9 pr-3 py-2.5 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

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
                            placeholder="Ej: Quintana, Mirian Rosana"
                            className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                              {getLabelDocumento(nuevoTipoDoc)}
                            </label>
                            <div className="flex gap-1.5">
                              <select
                                value={nuevoTipoDoc}
                                onChange={(e) => {
                                  const tipo = e.target.value as TipoDocumento;
                                  setNuevoTipoDoc(tipo);
                                  setNuevoCi((prev) =>
                                    formatearDocumento(prev, tipo)
                                  );
                                }}
                                className="px-2 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              >
                                <option value="CI">CI</option>
                                <option value="RUC">RUC</option>
                                <option value="DNI">DNI</option>
                              </select>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={nuevoCi}
                                onChange={(e) =>
                                  setNuevoCi(
                                    formatearDocumento(
                                      e.target.value,
                                      nuevoTipoDoc
                                    )
                                  )
                                }
                                placeholder={getPlaceholderDocumento(
                                  nuevoTipoDoc
                                )}
                                className="flex-1 min-w-0 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                            </div>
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
                              placeholder="Ej: +595983966701"
                              className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 uppercase mb-1">
                            Direccion (Opcional)
                          </label>
                          <input
                            type="text"
                            value={nuevaDireccion}
                            onChange={(e) => setNuevaDireccion(e.target.value)}
                            placeholder="Ej: Barrio Buena Vista"
                            className="w-full px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setVerMasCliente((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#09359A] hover:underline"
                        >
                          {verMasCliente ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          {verMasCliente
                            ? "Ocultar datos extra"
                            : "Mas datos (Ubicación, Email, Trabajo, Garante...)"}
                        </button>

                        {verMasCliente && (
                          <div className="space-y-2.5 pt-2 border-t border-[#09359A]/15">
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-600 uppercase mb-1">
                                  Cod. Facturacion
                                </label>
                                <input
                                  type="text"
                                  value={nuevoCodigoFacturacion}
                                  onChange={(e) =>
                                    setNuevoCodigoFacturacion(e.target.value)
                                  }
                                  placeholder="Autocompleta con RUC o CI"
                                  className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-600 uppercase mb-1">
                                  Email
                                </label>
                                <input
                                  type="email"
                                  value={nuevoEmail}
                                  onChange={(e) =>
                                    setNuevoEmail(e.target.value)
                                  }
                                  placeholder="correo@ejemplo.com"
                                  className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={nuevoDepartamento}
                                onChange={(e) =>
                                  setNuevoDepartamento(e.target.value)
                                }
                                placeholder="Departamento"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                              <input
                                type="text"
                                value={nuevaCiudad}
                                onChange={(e) => setNuevaCiudad(e.target.value)}
                                placeholder="Ciudad"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                              <input
                                type="text"
                                value={nuevoBarrio}
                                onChange={(e) => setNuevoBarrio(e.target.value)}
                                placeholder="Barrio"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={nuevoLugarTrabajo}
                                onChange={(e) =>
                                  setNuevoLugarTrabajo(e.target.value)
                                }
                                placeholder="Lugar de trabajo"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                              <input
                                type="text"
                                value={nuevoMapsUrl}
                                onChange={(e) =>
                                  setNuevoMapsUrl(e.target.value)
                                }
                                placeholder="Link Google Maps"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                            </div>

                            <input
                              type="text"
                              value={nuevasReferencias}
                              onChange={(e) =>
                                setNuevasReferencias(e.target.value)
                              }
                              placeholder="Referencias (ej: Verónica González / Celeste González)"
                              className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                            />

                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={nuevoGaranteNombre}
                                onChange={(e) =>
                                  setNuevoGaranteNombre(e.target.value)
                                }
                                placeholder="Garante (Nombre)"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                              <input
                                type="text"
                                value={nuevoGaranteCi}
                                onChange={(e) =>
                                  setNuevoGaranteCi(e.target.value)
                                }
                                placeholder="CI Garante"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                              <input
                                type="tel"
                                value={nuevoGaranteTelefono}
                                onChange={(e) =>
                                  setNuevoGaranteTelefono(e.target.value)
                                }
                                placeholder="Tel. Garante"
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={handleCrearClienteRapido}
                            disabled={guardandoCliente}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#061B49] text-white rounded-lg hover:bg-[#09359A] disabled:opacity-50 shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {guardandoCliente
                              ? "Guardando..."
                              : "Crear y Seleccionar"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Buscador unificado de Producto / Catálogo + Categoría */}
                  <div className="space-y-3">
                    <div className="relative">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase">
                          <Package className="w-3.5 h-3.5 text-[#09359A]" />
                          Producto / Concepto *
                        </label>
                        <div className="flex items-center gap-2">
                          {productoId && (
                            <>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-[#5FD136]/15 text-[#1E6B14] rounded-full">
                                <Check className="w-3 h-3" />
                                Del catálogo
                              </span>
                              <button
                                type="button"
                                onClick={() => setProductoId("")}
                                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                              >
                                Desvincular
                              </button>
                            </>
                          )}
                          {!productoId &&
                            concepto.trim() &&
                            !existeProductoExacto &&
                            !creandoProductoRapido && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCreandoProductoRapido(true);
                                  setMostrarSugerenciasProducto(false);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#09359A] hover:text-[#27851B]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Guardar en catálogo</span>
                              </button>
                            )}
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          required
                          value={concepto}
                          onFocus={() => setMostrarSugerenciasProducto(true)}
                          onBlur={() => {
                            setTimeout(
                              () => setMostrarSugerenciasProducto(false),
                              180
                            );
                          }}
                          onChange={(e) => {
                            setConcepto(e.target.value);
                            if (productoId) setProductoId("");
                            setMostrarSugerenciasProducto(true);
                          }}
                          placeholder="Buscar en catálogo o escribir producto..."
                          className="w-full pl-9 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                        />
                        {cargandoProductos && (
                          <Loader2 className="w-4 h-4 animate-spin text-[#09359A] absolute right-3 top-1/2 -translate-y-1/2" />
                        )}
                      </div>

                      {mostrarSugerenciasProducto && (
                        <div className="mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-20 max-h-60 overflow-y-auto">
                          {productosFiltrados.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                              {productosFiltrados.map((p) => {
                                const seleccionado = String(p.id) === productoId;
                                const meta: string[] = [gs(p.precio)];
                                if (p.codigo) meta.push(`Cód: ${p.codigo}`);
                                if (p.categoria) meta.push(p.categoria);
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      handleSeleccionarProducto(String(p.id));
                                    }}
                                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                      seleccionado
                                        ? "bg-blue-50 text-[#061B49]"
                                        : "hover:bg-slate-50 text-slate-800"
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <span className="block text-xs font-semibold truncate">
                                        {p.nombre}
                                      </span>
                                      <span className="block text-[11px] text-slate-500 truncate">
                                        {meta.join(" · ")}
                                      </span>
                                    </div>
                                    {seleccionado && (
                                      <Check className="w-4 h-4 text-[#09359A] shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="px-3 py-2.5 text-xs text-slate-500">
                              {concepto.trim()
                                ? `No se encontró "${concepto.trim()}" en el catálogo.`
                                : "Aún no hay productos en el catálogo."}
                            </div>
                          )}

                          {concepto.trim() && !existeProductoExacto && (
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setCreandoProductoRapido(true);
                                setMostrarSugerenciasProducto(false);
                              }}
                              className="w-full px-3 py-2.5 bg-blue-50/70 hover:bg-blue-100/70 border-t border-[#09359A]/15 text-left text-xs font-semibold text-[#09359A] flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                Guardar &ldquo;{concepto.trim()}&rdquo; en el catálogo
                              </span>
                            </button>
                          )}
                        </div>
                      )}

                      {creandoProductoRapido && (
                        <div className="mt-2 p-3 rounded-xl bg-blue-50/40 border border-[#09359A]/25 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-[#09359A]">
                              Guardado rápido en catálogo
                            </span>
                            <button
                              type="button"
                              onClick={() => setCreandoProductoRapido(false)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                            >
                              Cancelar
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            Se guardará <strong>{concepto.trim()}</strong> usando
                            el precio, costos, categoría y proveedor cargados
                            abajo.
                          </p>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={nuevoProdCodigo}
                              onChange={(e) =>
                                setNuevoProdCodigo(e.target.value)
                              }
                              placeholder="Código (opcional)"
                              className="flex-1 min-w-0 px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                            />
                            <button
                              type="button"
                              onClick={handleGuardarProductoRapido}
                              disabled={guardandoProductoRapido}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#061B49] text-white rounded-lg hover:bg-[#09359A] disabled:opacity-50 shrink-0"
                            >
                              {guardandoProductoRapido ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              {guardandoProductoRapido
                                ? "Guardando..."
                                : "Guardar y vincular"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700 uppercase">
                          Categoría (Opcional)
                        </label>
                        <button
                          type="button"
                          onClick={() => setCreandoCategoria((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#09359A] hover:text-[#27851B]"
                        >
                          {creandoCategoria ? (
                            <>
                              <X className="w-3.5 h-3.5" />
                              <span>Cancelar</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Nueva categoría</span>
                            </>
                          )}
                        </button>
                      </div>

                      {!creandoCategoria ? (
                        <CustomSelect
                          searchable
                          placeholder="Sin categoría..."
                          options={opcionesCategorias}
                          value={categoria}
                          onChange={setCategoria}
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={nuevaCategoria}
                            onChange={(e) => setNuevaCategoria(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleGuardarCategoria();
                              }
                            }}
                            placeholder="Ej: Maquinarias..."
                            autoFocus
                            className="flex-1 min-w-0 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                          <button
                            type="button"
                            onClick={handleGuardarCategoria}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-[#061B49] text-white rounded-lg hover:bg-[#09359A] shrink-0"
                            title="Guardar categoría"
                          >
                            <Check className="w-4 h-4" />
                            Guardar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Precios y costos siempre visibles */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Precio Venta / Total (Gs.) *
                      </label>
                      <InputGuaranies
                        required
                        value={precio}
                        onValueChange={(val) => setPrecio(val)}
                        placeholder="2.100.000"
                        className="w-full px-3 py-2.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Costo Base (Gs.)
                      </label>
                      <InputGuaranies
                        value={costo}
                        onValueChange={(val) => setCosto(val)}
                        placeholder="1.651.000"
                        className="w-full px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Instalación (Gs.)
                      </label>
                      <InputGuaranies
                        value={costoInstalacion}
                        onValueChange={(val) => setCostoInstalacion(val)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                        Flete (Gs.)
                      </label>
                      <InputGuaranies
                        value={costoFlete}
                        onValueChange={(val) => setCostoFlete(val)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                      />
                    </div>
                  </div>

                  {(hayCostosCargados || precioNum > 0) && (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        Costo Total:{" "}
                        <strong className="text-slate-900">
                          {gs(costoTotalCalculado)}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Total Venta:{" "}
                        <strong className="text-[#061B49]">
                          {gs(precioNum)}
                        </strong>
                      </span>
                      {gananciaEstimada !== null && (
                        <span
                          className={`font-semibold ${
                            gananciaEstimada >= 0
                              ? "text-[#27851B]"
                              : "text-rose-600"
                          }`}
                        >
                          Ganancia: {gs(gananciaEstimada)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Datos comerciales opcionales */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setVerDatosComerciales((prev) => !prev)}
                      className="w-full flex items-center justify-between text-xs font-semibold text-slate-700"
                    >
                      <span>
                        Datos comerciales opcionales (Proveedor, Factura N°)
                      </span>
                      {verDatosComerciales ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </button>

                    {verDatosComerciales && (
                      <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 uppercase mb-1">
                            Proveedor
                          </label>
                          <input
                            type="text"
                            value={proveedor}
                            onChange={(e) => setProveedor(e.target.value)}
                            placeholder="Laser Import"
                            className="w-full px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 uppercase mb-1">
                            Factura N°
                          </label>
                          <input
                            type="text"
                            value={facturaNumero}
                            onChange={(e) => setFacturaNumero(e.target.value)}
                            placeholder="001-001-..."
                            className="w-full px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Plan de Pago */}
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
                              className={`px-2 py-2 rounded-lg text-xs font-semibold border transition-colors text-center ${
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
                          <InputGuaranies
                            value={entregaInicial}
                            onValueChange={(val) => setEntregaInicial(val)}
                            placeholder="0"
                            className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#09359A]"
                          />
                        </div>
                      </div>
                    )}
                  </div>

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
                        onChange={(e) =>
                          handleFechaCompraChange(e.target.value)
                        }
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

                      {!esContado &&
                        verCronograma &&
                        cronogramaCuotas.length > 0 && (
                          <div className="border-t border-[#09359A]/15 bg-white/90 max-h-36 overflow-y-auto overscroll-contain divide-y divide-slate-100">
                            {cronogramaCuotas.map((c) => (
                              <div
                                key={c.numero}
                                className="px-3 py-1.5 text-xs flex items-center justify-between text-slate-700"
                              >
                                <span className="font-medium text-slate-500">
                                  Cuota {c.numero}/{cuotasNum}
                                </span>
                                <span className="text-slate-600">
                                  {c.fechaStr}
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {gs(c.monto)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}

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
                </div>

                {/* Footer fijo */}
                <div className="px-4 sm:px-5 py-3 bg-white border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0 touch-none">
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
          </div>,
          document.body
        )}

      {montado &&
        ticketVenta &&
        createPortal(
          <TicketComprobanteModal
            datos={ticketVenta}
            onClose={() => setTicketVenta(null)}
          />,
          document.body
        )}
    </>
  );
}