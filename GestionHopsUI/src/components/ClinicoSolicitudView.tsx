import React, { useState } from 'react';
import { ClipboardList, Send, CheckCircle2, Clock, PackageSearch, AlertCircle } from 'lucide-react';

interface Dispositivo {
  id: number;
  codigo_deis?: string;
  nombre: string;
  categoria?: string;
  stock_actual?: number;
  unidad_medida?: string;
}

interface PedidoClinico {
  id: string;
  servicio: string;
  insumo: string;
  cantidad: number;
  prioridad: 'NORMAL' | 'URGENTE_PABELLON';
  estado: 'PENDIENTE_DESPACHO' | 'EN_PREPARACION' | 'ENTREGADO';
  fecha: string;
}

interface ClinicoSolicitudViewProps {
  dispositivos: Dispositivo[];
  userName: string;
}

export const ClinicoSolicitudView: React.FC<ClinicoSolicitudViewProps> = ({
  dispositivos,
  userName,
}) => {
  const [servicioClinico, setServicioClinico] = useState('UCI Adulto - Piso 3');
  const [dispositivoId, setDispositivoId] = useState<string>('');
  const [cantidad, setCantidad] = useState<number>(10);
  const [prioridad, setPrioridad] = useState<'NORMAL' | 'URGENTE_PABELLON'>('NORMAL');
  const [observacion, setObservacion] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [misPedidos, setMisPedidos] = useState<PedidoClinico[]>([
    {
      id: 'SOL-2026-089',
      servicio: 'UCI Adulto - Piso 3',
      insumo: 'Catéter Venoso Central Triple Lumen 7Fr',
      cantidad: 15,
      prioridad: 'URGENTE_PABELLON',
      estado: 'EN_PREPARACION',
      fecha: 'Hoy, 19:20',
    },
    {
      id: 'SOL-2026-084',
      servicio: 'Pabellón Central',
      insumo: 'Sutura Ácido Poliglicólico 3-0 Aguja Reverso Cortante',
      cantidad: 24,
      prioridad: 'NORMAL',
      estado: 'ENTREGADO',
      fecha: 'Hoy, 14:05',
    },
  ]);

  const dispositivosFiltrados = dispositivos.filter((d) =>
    `${d.nombre} ${d.codigo_deis ?? ''}`.toLowerCase().includes(busqueda.toLowerCase())
  );

  const handleCrearSolicitud = (e: React.FormEvent) => {
    e.preventDefault();
    const seleccionado = dispositivos.find((d) => String(d.id) === dispositivoId);
    if (!seleccionado || cantidad <= 0) return;

    const nuevoPedido: PedidoClinico = {
      id: `SOL-2026-${Math.floor(100 + Math.random() * 899)}`,
      servicio: servicioClinico,
      insumo: seleccionado.nombre,
      cantidad,
      prioridad,
      estado: 'PENDIENTE_DESPACHO',
      fecha: 'Hace un momento',
    };

    setMisPedidos([nuevoPedido, ...misPedidos]);
    setDispositivoId('');
    setCantidad(10);
    setObservacion('');
    setMensajeExito(`Solicitud ${nuevoPedido.id} enviada a Bodega Central.`);
    setTimeout(() => setMensajeExito(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-md">
              Portal Clínico · Solicitud de Reposición Interna
            </span>
            <h2 className="text-xl font-bold text-slate-800 mt-2">
              Pedido de Insumos y Dispositivos Médicos
            </h2>
            <p className="text-sm text-slate-500">
              Solicitante: <strong className="text-slate-700">{userName}</strong> · Los despachos son preparados por Bodega Central.
            </p>
          </div>
        </div>

        {mensajeExito && (
          <div className="mb-5 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{mensajeExito}</span>
          </div>
        )}

        <form onSubmit={handleCrearSolicitud} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Unidad / Servicio Clínico Destino
            </label>
            <select
              value={servicioClinico}
              onChange={(e) => setServicioClinico(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option>UCI Adulto - Piso 3</option>
              <option>UTI Coronaria</option>
              <option>Pabellón Central / Quirófano</option>
              <option>Urgencia Adulto (UEA)</option>
              <option>Pediatría y Neonatología</option>
              <option>Medicina Interna - Torre B</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Prioridad Clínica
            </label>
            <select
              value={prioridad}
              onChange={(e) => setPrioridad(e.target.value as 'NORMAL' | 'URGENTE_PABELLON')}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="NORMAL">Reposición Programada (24h)</option>
              <option value="URGENTE_PABELLON">Urgencia Clínica / Pabellón Inmediato</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Buscar Insumo Clínico (Nomenclatura DEIS)
            </label>
            <div className="relative mb-2">
              <PackageSearch className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filtrar por nombre clínico o código DEIS..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <select
              required
              value={dispositivoId}
              onChange={(e) => setDispositivoId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">-- Seleccione el insumo requerido --</option>
              {dispositivosFiltrados.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.codigo_deis || `DEIS-${item.id}`}] {item.nombre} — Disponibilidad:{' '}
                  {(item.stock_actual ?? 0) > 0 ? 'Disponible en Bodega' : 'Stock Crítico (Sujeto a cuota)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Cantidad Requerida (Unidades)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              required
              value={cantidad}
              onChange={(e) => setCantidad(Number(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
              Indicación / Observación Clínica (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ej: Cirugía programada turno mañana..."
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-medium text-sm px-5 py-2.5 rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
              Enviar Solicitud a Bodega
            </button>
          </div>
        </form>
      </div>

      {/* Historial de pedidos realizados por el servicio clínico */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <ClipboardList className="w-5 h-5 text-slate-700" />
          <h3 className="text-base font-bold text-slate-800">Mis Solicitudes a Bodega Central</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 px-3">Folio</th>
                <th className="py-2.5 px-3">Servicio</th>
                <th className="py-2.5 px-3">Insumo Clínico</th>
                <th className="py-2.5 px-3">Cant.</th>
                <th className="py-2.5 px-3">Prioridad</th>
                <th className="py-2.5 px-3">Estado Bodega</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {misPedidos.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-700">{p.id}</td>
                  <td className="py-3 px-3 text-slate-600">{p.servicio}</td>
                  <td className="py-3 px-3 font-medium text-slate-800">{p.insumo}</td>
                  <td className="py-3 px-3 font-semibold">{p.cantidad} un.</td>
                  <td className="py-3 px-3">
                    {p.prioridad === 'URGENTE_PABELLON' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                        <AlertCircle className="w-3 h-3" /> Urgente
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">Programada</span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {p.estado === 'ENTREGADO' && (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        Entregado en Servicio
                      </span>
                    )}
                    {p.estado === 'EN_PREPARACION' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                        <Clock className="w-3 h-3" /> Preparando en Bodega
                      </span>
                    )}
                    {p.estado === 'PENDIENTE_DESPACHO' && (
                      <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                        Recibido por Bodega
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};