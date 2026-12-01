import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  RotateCcw,
  Send,
  UserCheck,
} from 'lucide-react';

interface Dispositivo {
  id: number;
  codigo_gs1?: string;
  codigo_deis?: string;
  nombre: string;
  categoria?: string;
  stock_actual?: number;
}

type EstadoFinalInsumo =
  | 'EN_CUSTODIA_SERVICIO'
  | 'USADO_EN_PACIENTE'
  | 'MERMA'
  | 'NO_USADO_DEVUELTO';

interface RegistroTrazabilidadClinica {
  id: string;
  folioBodega: string;
  servicioClinico: string;
  insumo: string;
  codigoGs1: string;
  lote: string;
  cantidadDespachadaBodega: number;
  stockDisponibleUnidad: number;
  estadoFinal: EstadoFinalInsumo;
  pacienteRut?: string;
  episodioClinico?: string;
  procedimientoUso?: string;
  profesionalEjecutor?: string;
  motivoMermaODevolucion?: string;
  fechaRegistro: string;
}

interface ClinicoSolicitudViewProps {
  dispositivos: Dispositivo[];
  userName: string;
}

export const ClinicoSolicitudView: React.FC<ClinicoSolicitudViewProps> = ({
  dispositivos,
  userName,
}) => {
  const [tabActiva, setTabActiva] = useState<'trazabilidad' | 'solicitud'>('trazabilidad');

  const [registros, setRegistros] = useState<RegistroTrazabilidadClinica[]>([
    {
      id: 'TRZ-226-0412',
      folioBodega: 'DSP-BOD-908',
      servicioClinico: 'UCI Adulto - Piso 3',
      insumo: 'Catéter Venoso Central Triple Lumen 7Fr',
      codigoGs1: '01078046501234561727083010L26A9',
      lote: 'L26A9',
      cantidadDespachadaBodega: 10,
      stockDisponibleUnidad: 9,
      estadoFinal: 'USADO_EN_PACIENTE',
      pacienteRut: '14.892.310-4',
      episodioClinico: 'EP-2026-8841 (Cama UCI-04)',
      procedimientoUso: 'Instalación CVC yugular interno derecho bajo ecografía',
      profesionalEjecutor: 'Dra. Camila Rojas (UCI Adulto)',
      fechaRegistro: 'Hoy, 20:15',
    },
    {
      id: 'TRZ-226-0413',
      folioBodega: 'DSP-BOD-911',
      servicioClinico: 'Pabellón Central / Quirófano',
      insumo: 'Sutura Ácido Poliglicólico 3-0 Aguja Reverso Cortante',
      codigoGs1: '01078046509876541728011510S88B1',
      lote: 'S88B1',
      cantidadDespachadaBodega: 12,
      stockDisponibleUnidad: 12,
      estadoFinal: 'EN_CUSTODIA_SERVICIO',
      fechaRegistro: 'Recibido en servicio hace 25 min',
    },
    {
      id: 'TRZ-226-0409',
      folioBodega: 'DSP-BOD-899',
      servicioClinico: 'Urgencia Adulto (UEA)',
      insumo: 'Set Infusión Bomba Volumétrica Fotosensible',
      codigoGs1: '01078046505544331727112010V14C2',
      lote: 'V14C2',
      cantidadDespachadaBodega: 15,
      stockDisponibleUnidad: 14,
      estadoFinal: 'MERMA',
      profesionalEjecutor: 'EU. Matías Valdés',
      motivoMermaODevolucion: 'Ruptura de empaque primario estéril durante preparación en box reanimación',
      fechaRegistro: 'Hoy, 17:40',
    },
  ]);

  const [registroSeleccionadoId, setRegistroSeleccionadoId] = useState<string>('TRZ-226-0413');
  const [cantidadAplicada, setCantidadAplicada] = useState<number>(1);
  const [estadoFinalForm, setEstadoFinalForm] =
    useState<Exclude<EstadoFinalInsumo, 'EN_CUSTODIA_SERVICIO'>>('USADO_EN_PACIENTE');
  const [pacienteRut, setPacienteRut] = useState<string>('');
  const [episodioClinico, setEpisodioClinico] = useState<string>('');
  const [procedimientoUso, setProcedimientoUso] = useState<string>('');
  const [motivoObservacion, setMotivoObservacion] = useState<string>('');
  const [alertaFeedback, setAlertaFeedback] = useState<string | null>(null);

  const [servicioSolicitud, setServicioSolicitud] = useState('UCI Adulto - Piso 3');
  const [dispositivoSolicitudId, setDispositivoSolicitudId] = useState('');
  const [cantidadSolicitud, setCantidadSolicitud] = useState(10);

  const loteActivo = useMemo(
    () => registros.find((r) => r.id === registroSeleccionadoId) || registros[0],
    [registros, registroSeleccionadoId]
  );

  const resumenContadores = useMemo(() => {
    return {
      enCustodia: registros.reduce((acc, r) => acc + r.stockDisponibleUnidad, 0),
      usadosPaciente: registros.filter((r) => r.estadoFinal === 'USADO_EN_PACIENTE').length,
      mermas: registros.filter((r) => r.estadoFinal === 'MERMA').length,
      devueltos: registros.filter((r) => r.estadoFinal === 'NO_USADO_DEVUELTO').length,
    };
  }, [registros]);

  const handleRegistrarUsoClinico = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loteActivo) return;

    const descuento = Math.min(cantidadAplicada, loteActivo.stockDisponibleUnidad);
    const nuevoStockUnidad = Math.max(0, loteActivo.stockDisponibleUnidad - descuento);

    setRegistros((prev) =>
      prev.map((item) =>
        item.id === loteActivo.id
          ? {
              ...item,
              stockDisponibleUnidad: nuevoStockUnidad,
              estadoFinal: estadoFinalForm,
              pacienteRut: estadoFinalForm === 'USADO_EN_PACIENTE' ? pacienteRut : undefined,
              episodioClinico: estadoFinalForm === 'USADO_EN_PACIENTE' ? episodioClinico : undefined,
              procedimientoUso: estadoFinalForm === 'USADO_EN_PACIENTE' ? procedimientoUso : undefined,
              profesionalEjecutor: userName,
              motivoMermaODevolucion:
                estadoFinalForm !== 'USADO_EN_PACIENTE' ? motivoObservacion : undefined,
              fechaRegistro: 'Registrado ahora',
            }
          : item
      )
    );

    setPacienteRut('');
    setEpisodioClinico('');
    setProcedimientoUso('');
    setMotivoObservacion('');
    setAlertaFeedback(
      `Trazabilidad NT N.° 226 registrada (${loteActivo.id}): se descontaron ${descuento} un. del stock clínico (Saldo en unidad: ${nuevoStockUnidad} un.).`
    );
    setTimeout(() => setAlertaFeedback(null), 5000);
  };

  const handleEnviarPedidoBodega = (e: React.FormEvent) => {
    e.preventDefault();
    const disp = dispositivos.find((d) => String(d.id) === dispositivoSolicitudId);
    if (!disp) return;

    const nuevoDespachoSimulado: RegistroTrazabilidadClinica = {
      id: `TRZ-226-${Math.floor(1000 + Math.random() * 8999)}`,
      folioBodega: `DSP-BOD-${Math.floor(920 + Math.random() * 79)}`,
      servicioClinico: servicioSolicitud,
      insumo: disp.nombre,
      codigoGs1: disp.codigo_gs1 || `0107804650${String(disp.id).padStart(6, '0')}1727123110L26N`,
      lote: `L26-${disp.id}`,
      cantidadDespachadaBodega: cantidadSolicitud,
      stockDisponibleUnidad: cantidadSolicitud,
      estadoFinal: 'EN_CUSTODIA_SERVICIO',
      fechaRegistro: 'Despachado a unidad ahora',
    };

    setRegistros([nuevoDespachoSimulado, ...registros]);
    setRegistroSeleccionadoId(nuevoDespachoSimulado.id);
    setDispositivoSolicitudId('');
    setTabActiva('trazabilidad');
    setAlertaFeedback(
      `Pedido recibido en ${servicioSolicitud} (${nuevoDespachoSimulado.folioBodega}). Listo para trazabilidad por paciente.`
    );
    setTimeout(() => setAlertaFeedback(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado normativo NT N.° 226 */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md">
                Norma Técnica N.° 226 MINSAL · Trazabilidad Clínica
              </span>
              <span className="text-xs text-slate-500">
                Profesional en turno: <strong className="text-slate-700">{userName}</strong>
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-800 mt-2">
              Trazabilidad de Insumos hasta el Paciente y Disposición Final
            </h2>
            <p className="text-sm text-slate-500">
              Control clínico desde el despacho de Bodega Central hasta la aplicación en paciente, merma o devolución sin uso.
            </p>
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTabActiva('trazabilidad')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tabActiva === 'trazabilidad'
                  ? 'bg-[#0F4C81] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              1. Registrar Uso / Paciente
            </button>
            <button
              type="button"
              onClick={() => setTabActiva('solicitud')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tabActiva === 'solicitud'
                  ? 'bg-[#0F4C81] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              2. Pedir Insumos a Bodega
            </button>
          </div>
        </div>

        {/* Indicadores de ciclo de vida clínico */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-semibold text-slate-500 uppercase">En Custodia Clínica</p>
            <p className="text-2xl font-bold text-slate-800 mt-1">{resumenContadores.enCustodia} un.</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Despachados desde bodega, pendientes de cierre</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
            <p className="text-xs font-semibold text-emerald-800 uppercase">Usados en Paciente</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{resumenContadores.usadosPaciente}</p>
            <p className="text-[11px] text-emerald-700/80 mt-0.5">Vinculados a RUT y episodio clínico</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3.5">
            <p className="text-xs font-semibold text-rose-800 uppercase">Merma / Deterioro</p>
            <p className="text-2xl font-bold text-rose-700 mt-1">{resumenContadores.mermas}</p>
            <p className="text-[11px] text-rose-700/80 mt-0.5">Descontados por falla estéril o daño</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
            <p className="text-xs font-semibold text-amber-800 uppercase">No Usados / Devueltos</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{resumenContadores.devueltos}</p>
            <p className="text-[11px] text-amber-700/80 mt-0.5">Reintegrados sin apertura a bodega</p>
          </div>
        </div>
      </div>

      {alertaFeedback && (
        <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{alertaFeedback}</span>
        </div>
      )}

      {tabActiva === 'trazabilidad' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardCheck className="w-5 h-5 text-[#0F4C81]" />
            <h3 className="text-base font-bold text-slate-800">
              Registro de Consumo Clínico, Descuento Automático y Estado Final
            </h3>
          </div>

          <form onSubmit={handleRegistrarUsoClinico} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Insumo Despachado desde Bodega (Lote / Serie GS1 en Unidad)
              </label>
              <select
                value={registroSeleccionadoId}
                onChange={(e) => setRegistroSeleccionadoId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              >
                {registros.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.folioBodega} · Lote {r.lote}] {r.insumo} ({r.servicioClinico}) — Saldo en unidad:{' '}
                    {r.stockDisponibleUnidad} de {r.cantidadDespachadaBodega} un.
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Estado Final del Insumo (Cierre NT N.° 226)
              </label>
              <select
                value={estadoFinalForm}
                onChange={(e) =>
                  setEstadoFinalForm(
                    e.target.value as Exclude<EstadoFinalInsumo, 'EN_CUSTODIA_SERVICIO'>
                  )
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              >
                <option value="USADO_EN_PACIENTE">
                  1. Usado en Paciente (Descuento por consumo clínico)
                </option>
                <option value="MERMA">
                  2. Quedó en Merma (Descuento por contaminación / daño / vencimiento)
                </option>
                <option value="NO_USADO_DEVUELTO">
                  3. Nunca se Usó (Devolución intacta a Bodega Central)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Cantidad a Descontar del Stock de Unidad (Máx: {loteActivo?.stockDisponibleUnidad ?? 0} un.)
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, loteActivo?.stockDisponibleUnidad ?? 1)}
                required
                value={cantidadAplicada}
                onChange={(e) => setCantidadAplicada(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>

            {estadoFinalForm === 'USADO_EN_PACIENTE' ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    RUT del Paciente Receptor *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 16.450.219-8"
                    value={pacienteRut}
                    onChange={(e) => setPacienteRut(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    N° Episodio / Ficha Clínica / Cama *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: EP-2026-9012 (Cama UCI-02)"
                    value={episodioClinico}
                    onChange={(e) => setEpisodioClinico(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Cómo se usó (Procedimiento Clínico / Vía / Intervención) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Instalación acceso venoso central guiado por ultrasonido en pabellón"
                    value={procedimientoUso}
                    onChange={(e) => setProcedimientoUso(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
              </>
            ) : (
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  {estadoFinalForm === 'MERMA'
                    ? 'Causa de la Merma (Tecnovigilancia / Incidente de Esterilidad) *'
                    : 'Motivo de No Uso y Condición del Empaque para Devolución *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    estadoFinalForm === 'MERMA'
                      ? 'Ej: Empaque estéril perforado al abrir en campo quirúrgico'
                      : 'Ej: Suspensión de cirugía electiva, envase primario sellado e íntegro'
                  }
                  value={motivoObservacion}
                  onChange={(e) => setMotivoObservacion(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
            )}

            <div className="md:col-span-2 flex items-center justify-between pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Responsable registrado: <strong>{userName}</strong> · Descuento automático inmediato.
              </p>
              <button
                type="submit"
                disabled={(loteActivo?.stockDisponibleUnidad ?? 0) <= 0}
                className="inline-flex items-center gap-2 bg-[#0F4C81] hover:bg-[#0B3B66] disabled:bg-slate-300 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors"
              >
                <Activity className="w-4 h-4" />
                Registrar Trazabilidad y Descontar
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-800 mb-4">
            Solicitar Reposición de Insumos desde Bodega Central
          </h3>
          <form onSubmit={handleEnviarPedidoBodega} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Servicio Clínico Solicitante
              </label>
              <select
                value={servicioSolicitud}
                onChange={(e) => setServicioSolicitud(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option>UCI Adulto - Piso 3</option>
                <option>Pabellón Central / Quirófano</option>
                <option>Urgencia Adulto (UEA)</option>
                <option>UTI Coronaria</option>
                <option>Neonatología</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Insumo Clínico
              </label>
              <select
                required
                value={dispositivoSolicitudId}
                onChange={(e) => setDispositivoSolicitudId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">-- Seleccione dispositivo --</option>
                {dispositivos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Cantidad Requerida
              </label>
              <input
                type="number"
                min={1}
                max={200}
                required
                value={cantidadSolicitud}
                onChange={(e) => setCantidadSolicitud(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm px-5 py-2.5 rounded-lg"
              >
                <Send className="w-4 h-4" />
                Solicitar Despacho a Bodega
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bitácora completa de trazabilidad: Bodega -> Servicio -> Paciente / Merma / No Usado */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-800">
            Cadena de Trazabilidad Completa (Bodega Central → Servicio Clínico → Disposición Final)
          </h3>
          <p className="text-xs text-slate-500">
            Auditable bajo Norma Técnica N.° 226: identifica lote, profesional ejecutor, paciente receptor, forma de uso y saldo descontado.
          </p>
        </div>

        <div className="space-y-3">
          {registros.map((reg) => (
            <div
              key={reg.id}
              className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors bg-slate-50/40"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F4C81] bg-sky-50 px-2 py-0.5 rounded">
                      {reg.id}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      Salida Bodega: {reg.folioBodega} · Lote: {reg.lote}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      · {reg.servicioClinico}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">{reg.insumo}</h4>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {reg.estadoFinal === 'USADO_EN_PACIENTE' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                      <UserCheck className="w-3.5 h-3.5" /> Usado en Paciente
                    </span>
                  )}
                  {reg.estadoFinal === 'MERMA' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-800 bg-rose-100 px-3 py-1 rounded-full">
                      <AlertTriangle className="w-3.5 h-3.5" /> Merma / Descarte
                    </span>
                  )}
                  {reg.estadoFinal === 'NO_USADO_DEVUELTO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
                      <RotateCcw className="w-3.5 h-3.5" /> No Usado (Devuelto)
                    </span>
                  )}
                  {reg.estadoFinal === 'EN_CUSTODIA_SERVICIO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 bg-blue-100 px-3 py-1 rounded-full">
                      <PackageCheck className="w-3.5 h-3.5" /> En Custodia Clínica
                    </span>
                  )}
                </div>
              </div>

              {/* Línea de tiempo del recorrido y descuento */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <p className="font-semibold text-slate-500 uppercase text-[10px]">
                    1. Despacho Bodega → Unidad
                  </p>
                  <p className="text-slate-800 font-medium mt-0.5">
                    Recibido: <strong>{reg.cantidadDespachadaBodega} un.</strong>{' '}
                    <ArrowRight className="w-3 h-3 inline text-slate-400" /> Saldo unidad:{' '}
                    <strong className="text-[#0F4C81]">{reg.stockDisponibleUnidad} un.</strong>
                  </p>
                  <p className="font-mono text-[10px] text-slate-400 mt-0.5 truncate">
                    GS1: {reg.codigoGs1}
                  </p>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <p className="font-semibold text-slate-500 uppercase text-[10px]">
                    2. Responsable y Paciente Destino
                  </p>
                  {reg.estadoFinal === 'USADO_EN_PACIENTE' ? (
                    <>
                      <p className="text-slate-800 font-medium mt-0.5">
                        Paciente RUT: <strong>{reg.pacienteRut}</strong> ({reg.episodioClinico})
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        Ejecutó: <strong>{reg.profesionalEjecutor}</strong>
                      </p>
                    </>
                  ) : reg.estadoFinal === 'EN_CUSTODIA_SERVICIO' ? (
                    <p className="text-slate-500 mt-0.5">
                      Disponible en carro/arsenal del servicio clínico para asignación a paciente.
                    </p>
                  ) : (
                    <p className="text-slate-700 mt-0.5">
                      Registrado por: <strong>{reg.profesionalEjecutor}</strong> (Sin aplicación a paciente)
                    </p>
                  )}
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200/80">
                  <p className="font-semibold text-slate-500 uppercase text-[10px]">
                    3. Forma de Uso / Resolución Final
                  </p>
                  {reg.estadoFinal === 'USADO_EN_PACIENTE' && (
                    <p className="text-slate-700 mt-0.5">{reg.procedimientoUso}</p>
                  )}
                  {(reg.estadoFinal === 'MERMA' || reg.estadoFinal === 'NO_USADO_DEVUELTO') && (
                    <p className="text-slate-700 mt-0.5">{reg.motivoMermaODevolucion}</p>
                  )}
                  {reg.estadoFinal === 'EN_CUSTODIA_SERVICIO' && (
                    <p className="text-slate-500 mt-0.5">Pendiente de cierre clínico NT N.° 226</p>
                  )}
                  <p className="text-[10px] text-slate-400 mt-1">{reg.fechaRegistro}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};