import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  MapPin,
  CreditCard,
  Calendar,
  CheckCircle2,
  Clock,
  Receipt,
  MessageCircle,
  History,
  ExternalLink,
  Mail,
  Briefcase,
  Users,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Tag,
  Truck,
  UserCheck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatFecha, formatGuaranies } from "@/lib/formatters";
import { EditarClienteModal } from "@/components/clientes/EditarClienteModal";
import { EliminarClienteButton } from "@/components/clientes/EliminarClienteButton";
import { DocumentosClienteGaleria } from "@/components/clientes/DocumentosClienteGaleria";
import { DescargarEstadoCuentaPdfButton } from "@/components/clientes/DescargarEstadoCuentaPdfButton";
import { NuevaCobranzaModal } from "@/components/cobranzas/NuevaCobranzaModal";
import { RegistrarCobroModal } from "@/components/cobranzas/RegistrarCobroModal";
import { CambiarModalidadModal } from "@/components/cobranzas/CambiarModalidadModal";
import { AplicarDescuentoModal } from "@/components/cobranzas/AplicarDescuentoModal";
import { EditarCobranzaModal } from "@/components/cobranzas/EditarCobranzaModal";
import { EditarCobroModal } from "@/components/cobranzas/EditarCobroModal";
import { AmpliarCobranzaModal } from "@/components/cobranzas/AmpliarCobranzaModal";
import {
  MontoPrivado,
  BotonPrivacidadGlobal,
} from "@/components/ui/MontoPrivado";

function parsearDireccionMaps(
  direccion: string | null,
  mapsUrlCampo: string | null,
  ubicacionPartes: string[]
) {
  const textoUbicacion = ubicacionPartes.filter(Boolean).join(", ");

  if (mapsUrlCampo && mapsUrlCampo.trim()) {
    const limpio = mapsUrlCampo.trim();
    const esUrl = /^https?:\/\//i.test(limpio);
    return {
      texto: textoUbicacion || "Ubicación en Google Maps",
      mapsUrl: esUrl
        ? limpio
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(limpio)}`,
      esLinkDirecto: esUrl,
    };
  }

  if (direccion && direccion.trim()) {
    const urlMatch = direccion.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      const url = urlMatch[0];
      const textoRestante = direccion.replace(url, "").trim();
      return {
        texto: textoRestante || textoUbicacion || "Ubicación en Google Maps",
        mapsUrl: url,
        esLinkDirecto: true,
      };
    }
  }

  if (!textoUbicacion) return null;

  return {
    texto: textoUbicacion,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textoUbicacion)}`,
    esLinkDirecto: false,
  };
}

export default async function ClienteDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const clienteId = Number(id);

  if (!Number.isInteger(clienteId) || clienteId <= 0) {
    notFound();
  }

  const [cliente, modalidades] = await Promise.all([
    prisma.cliente.findUnique({
      where: { id: clienteId },
      include: {
        garantes: {
          orderBy: { id: "asc" },
        },
        cobranzas: {
          orderBy: [{ estado: "asc" }, { fechaCompra: "desc" }, { id: "desc" }],
          include: {
            modalidadPago: true,
            cobros: {
              orderBy: [{ fechaCobro: "desc" }, { id: "desc" }],
            },
            historialModalidad: {
              orderBy: { cambiadoEn: "desc" },
              include: {
                modalidadAnterior: true,
                modalidadNueva: true,
              },
            },
          },
        },
      },
    }),
    prisma.modalidadPago.findMany({
      orderBy: { id: "asc" },
    }),
  ]);

  if (!cliente) {
    notFound();
  }

  let totalComprado = 0;
  let totalPagado = 0;

  const operacionesConSaldo = cliente.cobranzas.map((cob) => {
    const pagado = cob.cobros.reduce((acc, p) => acc + p.monto, 0);
    const pendiente = Math.max(0, cob.precio - pagado);
    const porcentaje =
      cob.precio > 0
        ? Math.min(100, Math.round((pagado / cob.precio) * 100))
        : 100;

    // Detectar si esta cuenta fue ampliada (refinanciada sobre saldo pendiente)
    const fueAmpliada = Boolean(
      cob.observacion && cob.observacion.includes("Ampliacion (")
    );

    const baseCuota = fueAmpliada ? pendiente : cob.precio;
    const cuotaSugerida =
      cob.cantidadPagos > 0
        ? Math.ceil(baseCuota / cob.cantidadPagos)
        : pendiente;

    const costoTotal =
      cob.costo !== null || cob.costoInstalacion > 0 || cob.costoFlete > 0
        ? (cob.costo ?? 0) + cob.costoInstalacion + cob.costoFlete
        : null;

    const gananciaCalc =
      cob.ganancia !== null
        ? cob.ganancia
        : costoTotal !== null
        ? cob.precio - costoTotal
        : null;

    totalComprado += cob.precio;
    totalPagado += pagado;

    return {
      ...cob,
      pagado,
      pendiente,
      porcentaje,
      cuotaSugerida,
      fueAmpliada,
      costoTotal,
      gananciaCalc,
    };
  });

  const saldoTotalCliente = Math.max(0, totalComprado - totalPagado);

  const primerTelefono =
    cliente.telefono?.split("/")[0]?.replace(/[^\d]/g, "") || "";
  const whatsappUrl = primerTelefono
    ? `https://wa.me/${
        primerTelefono.startsWith("0")
          ? `595${primerTelefono.slice(1)}`
          : primerTelefono
      }`
    : null;

  const ubicacionPartes = [
    cliente.direccion,
    cliente.barrio,
    cliente.ciudad,
    cliente.departamento,
  ].filter((p): p is string => Boolean(p && p.trim()));

  const infoMaps = parsearDireccionMaps(
    cliente.direccion,
    cliente.mapsUrl,
    ubicacionPartes
  );

  // Lista unificada de garantes (tabla Garante + fallback a los campos antiguos)
  const listaGarantes =
    cliente.garantes.length > 0
      ? cliente.garantes
      : cliente.garanteNombre || cliente.garanteCi || cliente.garanteTelefono
      ? [
          {
            id: 0,
            nombre: cliente.garanteNombre || "Sin nombre",
            ci: cliente.garanteCi,
            fechaNacimiento: null,
            telefono: cliente.garanteTelefono,
            ciFrenteUrl: null,
            ciDorsoUrl: null,
          },
        ]
      : [];

  const tieneDatosExtra = Boolean(
    cliente.lugarTrabajo || cliente.referencias || listaGarantes.length > 0
  );

  return (
    <div className="space-y-6">
      {/* Volver + Acciones de Ficha */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clientes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09359A] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Clientes
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <BotonPrivacidadGlobal />
          <EditarClienteModal
            cliente={{
              id: cliente.id,
              nombre: cliente.nombre,
              tipoDocumento: cliente.tipoDocumento,
              ci: cliente.ci,
              ruc: cliente.ruc,
              fechaNacimiento: cliente.fechaNacimiento
                ? cliente.fechaNacimiento.toISOString().slice(0, 10)
                : null,
              codigoFacturacion: cliente.codigoFacturacion,
              telefono: cliente.telefono,
              telefonosExtra: cliente.telefonosExtra,
              email: cliente.email,
              departamento: cliente.departamento,
              ciudad: cliente.ciudad,
              barrio: cliente.barrio,
              direccion: cliente.direccion,
              mapsUrl: cliente.mapsUrl,
              lugarTrabajo: cliente.lugarTrabajo,
              lugarTrabajoMapsUrl: cliente.lugarTrabajoMapsUrl,
              referencias: cliente.referencias,
              garanteNombre: cliente.garanteNombre,
              garanteCi: cliente.garanteCi,
              garanteTelefono: cliente.garanteTelefono,
              garantes: cliente.garantes.map((g) => ({
                id: g.id,
                nombre: g.nombre,
                ci: g.ci,
                fechaNacimiento: g.fechaNacimiento
                  ? g.fechaNacimiento.toISOString().slice(0, 10)
                  : null,
                telefono: g.telefono,
                ciFrenteUrl: g.ciFrenteUrl,
                ciDorsoUrl: g.ciDorsoUrl,
              })),
              enInforconf: cliente.enInforconf,
              ciFrenteUrl: cliente.ciFrenteUrl,
              ciDorsoUrl: cliente.ciDorsoUrl,
              casaFotoUrl: cliente.casaFotoUrl,
              activo: cliente.activo,
            }}
          />
          <EliminarClienteButton
            clienteId={cliente.id}
            clienteNombre={cliente.nombre}
            redirectAfter
          />
          <NuevaCobranzaModal
            clientes={[
              {
                id: cliente.id,
                nombre: cliente.nombre,
                ci: cliente.ci,
                telefono: cliente.telefono,
              },
            ]}
            modalidades={modalidades}
            clienteIdPreseleccionado={cliente.id}
          />
        </div>
      </div>

      {/* Tarjeta de Perfil del Cliente con Cabecera Azul Cobalto -> Verde Lima */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div
          className="h-2 w-full"
          style={{
            background:
              "linear-gradient(90deg, #061B49 0%, #09359A 55%, #5FD136 100%)",
          }}
        />
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900">
                  {cliente.nombre}
                </h1>
                <span
                  className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                    cliente.activo
                      ? "bg-[#5FD136]/20 text-[#27851B]"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {cliente.activo ? "Activo" : "Inactivo"}
                </span>
                {cliente.enInforconf && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    Inforconf
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#09359A]" />
                  {cliente.tipoDocumento || "CI"}:{" "}
                  <strong className="text-slate-800">
                    {cliente.ci || "No registrada"}
                  </strong>
                </span>

                {cliente.ruc && cliente.ruc !== cliente.ci && (
                  <span className="inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#09359A]" />
                    RUC: <strong className="text-slate-800">{cliente.ruc}</strong>
                  </span>
                )}

                {cliente.fechaNacimiento && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#09359A]" />
                    Nac.:{" "}
                    <strong className="text-slate-800">
                      {cliente.fechaNacimiento
                        .toISOString()
                        .slice(0, 10)
                        .split("-")
                        .reverse()
                        .join("/")}
                    </strong>
                  </span>
                )}

                {cliente.codigoFacturacion && (
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#09359A]" />
                    Cód. Fact.:{" "}
                    <strong className="text-slate-800">
                      {cliente.codigoFacturacion}
                    </strong>
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#09359A]" />
                  <strong className="text-slate-800">
                    {cliente.telefono || "Sin telefono"}
                  </strong>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 ml-1 px-2.5 py-0.5 rounded-lg bg-[#5FD136]/15 text-[#27851B] border border-[#5FD136]/40 hover:bg-[#5FD136]/25 font-semibold"
                    >
                      <MessageCircle className="w-3 h-3" />
                      WhatsApp
                    </a>
                  )}
                </span>

                {cliente.telefonosExtra && cliente.telefonosExtra.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    Extra:{" "}
                    <strong className="text-slate-700">
                      {cliente.telefonosExtra.join(" · ")}
                    </strong>
                  </span>
                )}

                {cliente.email && (
                  <a
                    href={`mailto:${cliente.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-[#09359A]"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#09359A]" />
                    <strong className="text-slate-800">{cliente.email}</strong>
                  </a>
                )}

                {infoMaps && (
                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                    <MapPin className="w-3.5 h-3.5 text-[#09359A] shrink-0" />
                    <span>{infoMaps.texto}</span>
                    <a
                      href={infoMaps.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 ml-1 px-2.5 py-0.5 rounded-lg bg-blue-50 text-[#09359A] border border-blue-200 hover:bg-blue-100 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {infoMaps.esLinkDirecto
                        ? "Abrir en Maps"
                        : "Buscar en Maps"}
                    </a>
                  </span>
                )}
              </div>
            </div>

            {/* Resumen Financiero del Cliente */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 shrink-0">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                  Comprado
                </span>
                <span className="text-sm font-bold text-slate-900">
                  <MontoPrivado
                    valorFormateado={formatGuaranies(totalComprado)}
                    mascara="Gs. ******"
                  />
                </span>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                  Pagado
                </span>
                <span className="text-sm font-bold text-[#27851B]">
                  <MontoPrivado
                    valorFormateado={formatGuaranies(totalPagado)}
                    mascara="Gs. ******"
                  />
                </span>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                  Saldo Deuda
                </span>
                <span
                  className={`text-sm font-bold ${
                    saldoTotalCliente > 0 ? "text-amber-700" : "text-slate-500"
                  }`}
                >
                  <MontoPrivado
                    valorFormateado={formatGuaranies(saldoTotalCliente)}
                    mascara="Gs. ******"
                  />
                </span>
              </div>
            </div>
          </div>

          {/* Datos laborales, referencias y garantes */}
          {tieneDatosExtra && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
              {cliente.lugarTrabajo && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase">
                    <Briefcase className="w-3.5 h-3.5 text-[#09359A]" />
                    Lugar de Trabajo
                  </span>
                  <p className="text-xs font-medium text-slate-800 whitespace-pre-line">
                    {cliente.lugarTrabajo}
                  </p>
                  {cliente.lugarTrabajoMapsUrl &&
                    cliente.lugarTrabajoMapsUrl
                      .split("\n")
                      .map((u) => u.trim())
                      .filter(Boolean)
                      .map((url, idx) => {
                        const href = /^https?:\/\//i.test(url)
                          ? url
                          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(url)}`;
                        return (
                          <a
                            key={idx}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mr-2 text-[11px] font-semibold text-[#09359A] hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Mapa trabajo{idx > 0 ? ` ${idx + 1}` : ""}
                          </a>
                        );
                      })}
                </div>
              )}

              {cliente.referencias && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase mb-1">
                    <Users className="w-3.5 h-3.5 text-[#09359A]" />
                    Referencias
                  </span>
                  <p className="text-xs font-medium text-slate-800 whitespace-pre-line">
                    {cliente.referencias}
                  </p>
                </div>
              )}

              {listaGarantes.map((g, idx) => (
                <div
                  key={g.id || `legacy-${idx}`}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#27851B]" />
                    {listaGarantes.length === 1 ? "Garante" : `Garante ${idx + 1}`}
                  </span>
                  <p className="text-xs font-semibold text-slate-800">
                    {g.nombre || "Sin nombre"}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {g.ci ? `CI: ${g.ci}` : ""}
                    {g.ci && g.telefono ? " · " : ""}
                    {g.telefono ? `Tel: ${g.telefono}` : ""}
                    {g.fechaNacimiento
                      ? `${g.ci || g.telefono ? " · " : ""}Nac.: ${new Date(
                          g.fechaNacimiento
                        )
                          .toISOString()
                          .slice(0, 10)
                          .split("-")
                          .reverse()
                          .join("/")}`
                      : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Galeria de Cedula (Frente/Dorso) y Casa */}
          <DocumentosClienteGaleria
            ciFrenteUrl={cliente.ciFrenteUrl}
            ciDorsoUrl={cliente.ciDorsoUrl}
            casaFotoUrl={cliente.casaFotoUrl}
          />
        </div>
      </div>

      {/* Historial de Operaciones / Creditos */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Historial de Operaciones ({operacionesConSaldo.length})
        </h2>

        {operacionesConSaldo.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            Este cliente aun no tiene creditos ni ventas registradas.
          </div>
        ) : (
          <div className="space-y-4">
            {operacionesConSaldo.map((cob) => {
              const estaPagado = cob.estado === "PAGADO" || cob.pendiente === 0;
              const ultimoCambio = cob.historialModalidad[0];

              return (
                <div
                  key={cob.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  {/* Cabecera de la Operacion */}
                  <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900">
                          {cob.concepto}
                        </h3>
                        {cob.categoria && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-full">
                            <Tag className="w-3 h-3 text-slate-500" />
                            {cob.categoria}
                          </span>
                        )}
                        {estaPagado ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-[#5FD136]/20 text-[#27851B] rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            Liquidado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded-full">
                            <Clock className="w-3 h-3" />
                            Activo
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#09359A]" />
                          Compra: {formatFecha(cob.fechaCompra)}
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <span>
                            Plan: <strong>{cob.modalidadPago.nombre}</strong> (
                            {cob.fueAmpliada
                              ? `${cob.cantidadPagos} cuotas restantes de ~${formatGuaranies(cob.cuotaSugerida)}`
                              : `${cob.cantidadPagos} cuotas`}
                            )
                          </span>

                          {ultimoCambio && (
                            <span
                              title={
                                ultimoCambio.motivo ||
                                `Antes era ${ultimoCambio.modalidadAnterior.nombre}`
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-[#09359A] border border-blue-200/80 rounded-full"
                            >
                              <History className="w-3 h-3" />
                              Antes: {ultimoCambio.modalidadAnterior.nombre}
                            </span>
                          )}

                          {!estaPagado && (
                            <CambiarModalidadModal
                              cobranzaId={cob.id}
                              concepto={cob.concepto}
                              modalidadActualId={cob.modalidadPagoId}
                              modalidadActualNombre={cob.modalidadPago.nombre}
                              cantidadPagosActual={cob.cantidadPagos}
                              modalidades={modalidades}
                              historial={cob.historialModalidad}
                            />
                          )}
                        </span>

                        {cob.costoTotal !== null && (
                          <span>
                            Costo:{" "}
                            <strong>
                              <MontoPrivado
                                valorFormateado={formatGuaranies(cob.costoTotal)}
                                mascara="Gs. ******"
                              />
                            </strong>
                            {(cob.costoInstalacion > 0 || cob.costoFlete > 0) && (
                              <span className="text-[11px] text-slate-400">
                                {" "}
                                (Base {formatGuaranies(cob.costo ?? 0)}
                                {cob.costoInstalacion > 0
                                  ? ` + Inst. ${formatGuaranies(cob.costoInstalacion)}`
                                  : ""}
                                {cob.costoFlete > 0
                                  ? ` + Flete ${formatGuaranies(cob.costoFlete)}`
                                  : ""}
                                )
                              </span>
                            )}{" "}
                            - Ganancia:{" "}
                            <strong className="text-[#27851B]">
                              <MontoPrivado
                                valorFormateado={formatGuaranies(
                                  cob.gananciaCalc ?? 0
                                )}
                                mascara="Gs. ******"
                              />
                            </strong>
                          </span>
                        )}
                      </div>

                      {(cob.proveedor || cob.facturaNumero || cob.cobrador) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          {cob.proveedor && (
                            <span className="inline-flex items-center gap-1">
                              <Truck className="w-3 h-3 text-slate-400" />
                              Proveedor:{" "}
                              <strong className="text-slate-700">
                                {cob.proveedor}
                              </strong>
                            </span>
                          )}
                          {cob.facturaNumero && (
                            <span className="inline-flex items-center gap-1">
                              <FileText className="w-3 h-3 text-slate-400" />
                              Factura:{" "}
                              <strong className="text-slate-700">
                                {cob.facturaNumero}
                              </strong>
                            </span>
                          )}
                          {cob.cobrador && (
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="w-3 h-3 text-slate-400" />
                              Cargado por:{" "}
                              <strong className="text-slate-700">
                                {cob.cobrador}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}

                      {cob.observacion && (
                        <p className="text-xs text-slate-500 italic pt-0.5">
                          Nota: {cob.observacion}
                        </p>
                      )}
                    </div>

                    {/* Montos + Botones Editar, Sumar Producto, PDF, Descuento y Cobrar */}
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <div className="text-left sm:text-right">
                        <span className="text-xs text-slate-500 block">
                          Pagado {formatGuaranies(cob.pagado)} de{" "}
                          {formatGuaranies(cob.precio)}
                        </span>
                        <span
                          className={`text-base font-bold ${
                            cob.pendiente > 0
                              ? "text-amber-700"
                              : "text-[#27851B]"
                          }`}
                        >
                          Saldo: {formatGuaranies(cob.pendiente)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <EditarCobranzaModal
                          clienteNombre={cliente.nombre}
                          cobranza={{
                            id: cob.id,
                            concepto: cob.concepto,
                            categoria: cob.categoria,
                            proveedor: cob.proveedor,
                            facturaNumero: cob.facturaNumero,
                            cobrador: cob.cobrador,
                            precio: cob.precio,
                            costo: cob.costo,
                            costoInstalacion: cob.costoInstalacion,
                            costoFlete: cob.costoFlete,
                            cantidadPagos: cob.cantidadPagos,
                            fechaCompra: cob.fechaCompra,
                            fechaInicio: cob.fechaInicio,
                            observacion: cob.observacion,
                            pagado: cob.pagado,
                          }}
                        />

                        <DescargarEstadoCuentaPdfButton
                          data={{
                            clienteNombre: cliente.nombre,
                            clienteCi: cliente.ci,
                            clienteTelefono: cliente.telefono,
                            concepto: cob.concepto,
                            modalidadNombre:
                              cob.modalidadPago?.nombre || "Personalizado",
                            precio: cob.precio,
                            cantidadPagos: cob.cantidadPagos,
                            fechaCompra: cob.fechaCompra,
                            estado: cob.estado,
                            cobros: cob.cobros,
                          }}
                        />

                        {!estaPagado && cob.pendiente > 0 && (
                          <>
                            <AmpliarCobranzaModal
                              cobranzaId={cob.id}
                              clienteNombre={cliente.nombre}
                              conceptoActual={cob.concepto}
                              saldoActual={cob.pendiente}
                              pagadoActual={cob.pagado}
                              modalidadActualId={cob.modalidadPagoId}
                              modalidades={modalidades}
                            />

                            <AplicarDescuentoModal
                              cobranzaId={cob.id}
                              clienteNombre={cliente.nombre}
                              concepto={cob.concepto}
                              precioActual={cob.precio}
                              pagadoActual={cob.pagado}
                              saldoPendiente={cob.pendiente}
                            />

                            <RegistrarCobroModal
                              cobranzaId={cob.id}
                              clienteNombre={cliente.nombre}
                              clienteCi={cliente.ci}
                              clienteTelefono={cliente.telefono}
                              concepto={cob.concepto}
                              saldoPendiente={cob.pendiente}
                              cuotaSugerida={cob.cuotaSugerida}
                              triggerVariant="card"
                            />
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Barra de Progreso con Degradado Oficial */}
                  <div className="w-full bg-slate-100 h-1.5">
                    <div
                      className="h-1.5 transition-all"
                      style={{
                        width: `${cob.porcentaje}%`,
                        background: estaPagado
                          ? "linear-gradient(90deg, #09359A 0%, #5FD136 100%)"
                          : "#f59e0b",
                      }}
                    />
                  </div>

                  {/* Tabla de Recibos / Pagos Realizados */}
                  <div className="bg-slate-50/50 p-4">
                    <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-[#09359A]" />
                      Pagos Registrados ({cob.cobros.length})
                    </h4>

                    {cob.cobros.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Sin pagos registrados para esta operacion.
                      </p>
                    ) : (
                      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200/80">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                              <th className="py-2 px-3">Fecha</th>
                              <th className="py-2 px-3">Observacion</th>
                              <th className="py-2 px-3">Cobrado por</th>
                              <th className="py-2 px-3 text-right">
                                Cargo Extra
                              </th>
                              <th className="py-2 px-3 text-right">
                                Monto Abonado
                              </th>
                              <th className="py-2 px-3 text-center w-14">
                                Editar
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {cob.cobros.map((pago) => (
                              <tr key={pago.id} className="hover:bg-blue-50/30">
                                <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                  {formatFecha(pago.fechaCobro)}
                                </td>
                                <td className="py-2 px-3 text-slate-500">
                                  {pago.observacion || "-"}
                                </td>
                                <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                  {pago.cobrador ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#09359A] border border-blue-200/70 font-medium">
                                      <UserCheck className="w-3 h-3" />
                                      {pago.cobrador}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right text-slate-500">
                                  {pago.cargoExtra > 0
                                    ? formatGuaranies(pago.cargoExtra)
                                    : "-"}
                                </td>
                                <td className="py-2 px-3 text-right font-semibold text-[#27851B] whitespace-nowrap">
                                  +{formatGuaranies(pago.monto)}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <EditarCobroModal
                                    clienteNombre={cliente.nombre}
                                    concepto={cob.concepto}
                                    cobro={{
                                      id: pago.id,
                                      monto: pago.monto,
                                      cargoExtra: pago.cargoExtra,
                                      fechaCobro: pago.fechaCobro,
                                      cobrador: pago.cobrador,
                                      observacion: pago.observacion,
                                    }}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}