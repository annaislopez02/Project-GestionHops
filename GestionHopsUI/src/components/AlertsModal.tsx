import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  PackageCheck,
  Search,
  X,
} from 'lucide-react';
import type {
  AlertaStockCritico,
  AlertaVencimiento,
  Dispositivo,
} from '../types';

export type AlertModalType =
  | 'stock-critico'
  | 'vencimientos'
  | 'activos'
  | null;

interface AlertsModalProps {
  modalType: AlertModalType;
  stockCritico: AlertaStockCritico[];
  vencimientos: AlertaVencimiento[];
  dispositivos?: Dispositivo[];
  onClose: () => void;
}

function formatDate(isoDate?: string): string {
  if (!isoDate) return 'No informada';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function extractCodigoDeis(nombre: string): string {
  const match = nombre.match(/DEIS-(?:INS|MED)-\d+/i);
  return match ? match[0].toUpperCase() : 'DEIS-CLIN';
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  modalType,
  stockCritico,
  vencimientos,
  dispositivos = [],
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<Exclude<AlertModalType, null>>(
    modalType ?? 'stock-critico'
  );
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (modalType) {
      setActiveTab(modalType);
      setSearchTerm('');
    }
  }, [modalType]);

  // Calcular ítems operativos (stock actual superior al mínimo o fuera de alerta crítica)
  const insumosActivos = useMemo(() => {
    if (dispositivos.length === 0) return [];
    const idsCriticos = new Set(
      stockCritico
        .map((c) => c.dispositivo_id ?? c.dispositivo?.id ?? c.id)
        .filter((id): id is number => typeof id === 'number')
    );

    return dispositivos.filter((d) => {
      if (idsCriticos.has(d.id)) return false;
      const stockActual = (d as { stock_actual?: number }).stock_actual;
      if (typeof stockActual === 'number') {
        return stockActual > d.stock_minimo;
      }
      return true;
    });
  }, [dispositivos, stockCritico]);

  const filteredCriticos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return stockCritico;
    return stockCritico.filter((item) => {
      const nombre = (
        item.dispositivo?.nombre ??
        item.nombre ??
        ''
      ).toLowerCase();
      const bodega = (
        item.bodega?.nombre ??
        item.bodega_nombre ??
        ''
      ).toLowerCase();
      return nombre.includes(q) || bodega.includes(q);
    });
  }, [stockCritico, searchTerm]);

  const filteredVencimientos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return vencimientos;
    return vencimientos.filter((item) => {
      const nombre = (
        item.dispositivo?.nombre ??
        item.nombre ??
        ''
      ).toLowerCase();
      const lote = (item.lote ?? '').toLowerCase();
      const bodega = (
        item.bodega?.nombre ??
        item.bodega_nombre ??
        ''
      ).toLowerCase();
      return nombre.includes(q) || lote.includes(q) || bodega.includes(q);
    });
  }, [vencimientos, searchTerm]);

  const filteredActivos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return insumosActivos;
    return insumosActivos.filter(
      (item) =>
        item.nombre.toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
    );
  }, [insumosActivos, searchTerm]);

  if (!modalType) return null;

  const isStock = activeTab === 'stock-critico';
  const isVencimientos = activeTab === 'vencimientos';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[86vh] flex flex-col shadow-xl">
        {/* Cabecera */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                isStock
                  ? 'bg-rose-100 text-rose-700'
                  : isVencimientos
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-[#0D9488]'
              }`}
            >
              {isStock ? (
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              ) : isVencimientos ? (
                <CalendarClock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <PackageCheck className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="alerts-modal-title"
                className="text-base font-bold text-slate-900"
              >
                {isStock
                  ? 'Alertas de Stock Crítico'
                  : isVencimientos
                  ? 'Alertas de Próximo Vencimiento'
                  : 'Insumos y Medicamentos Activos'}
              </h2>
              <p className="text-xs text-slate-500">
                {isStock
                  ? 'Ítems por debajo o en el límite del umbral mínimo institucional DEIS.'
                  : isVencimientos
                  ? 'Lotes clínicos próximos a su fecha de caducidad sanitaria.'
                  : 'Ítems con disponibilidad operativa sobre el stock mínimo.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de alertas"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Barra de pestañas y buscador */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveTab('stock-critico')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'stock-critico'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              Críticos ({stockCritico.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('vencimientos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'vencimientos'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              Por Vencer ({vencimientos.length})
            </button>

            {dispositivos.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('activos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === 'activos'
                    ? 'bg-[#0F4C81] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white/60'
                }`}
              >
                Activos ({insumosActivos.length})
              </button>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, DEIS o lote..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none"
            />
          </div>
        </div>

        {/* Contenido */}
        <div className="p-6 overflow-y-auto flex-1">
          {isStock ? (
            filteredCriticos.length === 0 ? (
              <div className="py-10 text-center">
                <CheckCircle2
                  className="w-10 h-10 text-[#0D9488] mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-900">
                  Sin alertas de stock crítico
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Todos los insumos y medicamentos cumplen con el stock mínimo configurado.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Código DEIS</th>
                      <th className="py-3 px-4">Insumo / Medicamento</th>
                      <th className="py-3 px-4">Bodega</th>
                      <th className="py-3 px-4 text-right">Stock Actual</th>
                      <th className="py-3 px-4 text-right">Stock Mínimo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredCriticos.map((item, idx) => {
                      const nombre =
                        item.dispositivo?.nombre ??
                        item.nombre ??
                        `Ítem #${item.dispositivo_id ?? item.id ?? idx + 1}`;
                      const codigoDeis = extractCodigoDeis(nombre);
                      const bodega =
                        item.bodega?.nombre ?? item.bodega_nombre ?? 'General';
                      const stockActual =
                        item.stock_actual ??
                        item.cantidad_actual ??
                        item.stock ??
                        0;
                      const stockMinimo =
                        item.dispositivo?.stock_minimo ??
                        item.stock_minimo ??
                        0;

                      return (
                        <tr
                          key={`${item.id ?? idx}-${codigoDeis}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F4C81] whitespace-nowrap">
                            {codigoDeis}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {nombre}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{bodega}</td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-rose-700 tabular-nums">
                            {stockActual}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                            {stockMinimo}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : isVencimientos ? (
            filteredVencimientos.length === 0 ? (
              <div className="py-10 text-center">
                <CheckCircle2
                  className="w-10 h-10 text-[#0D9488] mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-900">
                  Sin alertas de vencimiento
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  No existen lotes próximos a vencer en las bodegas registradas.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Código DEIS</th>
                      <th className="py-3 px-4">Insumo / Medicamento</th>
                      <th className="py-3 px-4">Lote</th>
                      <th className="py-3 px-4">Bodega</th>
                      <th className="py-3 px-4">Vencimiento</th>
                      <th className="py-3 px-4 text-right">Cantidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredVencimientos.map((item, idx) => {
                      const nombre =
                        item.dispositivo?.nombre ??
                        item.nombre ??
                        `Ítem #${item.dispositivo_id ?? item.id ?? idx + 1}`;
                      const bodega =
                        item.bodega?.nombre ?? item.bodega_nombre ?? 'General';

                      return (
                        <tr
                          key={`${item.id ?? idx}-${item.lote ?? idx}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F4C81] whitespace-nowrap">
                            {extractCodigoDeis(nombre)}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {nombre}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {item.lote ?? '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{bodega}</td>
                          <td className="py-3 px-4 text-amber-800 font-medium tabular-nums">
                            {formatDate(item.fecha_vencimiento)}
                            {typeof item.dias_restantes === 'number'
                              ? ` (${item.dias_restantes} d)`
                              : ''}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                            {item.cantidad ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredActivos.length === 0 ? (
            <div className="py-10 text-center">
              <PackageCheck
                className="w-10 h-10 text-slate-300 mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-900">
                No hay ítems activos que coincidan con el filtro
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Código DEIS</th>
                    <th className="py-3 px-4">Insumo / Medicamento</th>
                    <th className="py-3 px-4">Categoría</th>
                    <th className="py-3 px-4 text-right">Stock Mínimo</th>
                    <th className="py-3 px-4 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredActivos.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F4C81] whitespace-nowrap">
                        {extractCodigoDeis(item.nombre)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {item.nombre}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {item.categoria}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                        {item.stock_minimo}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                          Operativo
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0B3B66] text-xs font-semibold text-white transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};