import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarClock,
  FileCheck2,
  Loader2,
  MapPin,
  PackageCheck,
  Plus,
  Search,
  ShieldAlert,
  Warehouse,
  X,
} from 'lucide-react';
import { bodegasApi, extractApiErrorMessage } from '../api/client';
import type { Bodega, BodegaPayload, Movimiento, UserRole } from '../types';
import { canManageCatalog } from '../utils/jwt';

interface BodegasViewProps {
  bodegas: Bodega[];
  movimientos: Movimiento[];
  userRole: UserRole;
  isLoading: boolean;
  onBodegaCreated: () => Promise<void>;
}

type LoteSearchCriterion = 'ALL' | 'ISP' | 'UDI' | 'LOTE' | 'SERIE' | 'NOMBRE';

type EstadoUnidadBodega = 'DISPONIBLE' | 'CUARENTENA_ISP' | 'RESERVADO_PABELLON';

interface LoteFefoItem {
  id: string;
  dispositivo: string;
  registroIsp: string;
  codigoUdi: string;
  lote: string;
  serie: string;
  formaAdquisicion: 'CENABAST' | 'Licitación Pública' | 'Compra Directa' | 'Consignación';
  fechaRecepcion: string;
  fechaVencimiento: string;
  estadoDispositivo: EstadoUnidadBodega;
  bodegaNombre: string;
  stockDisponible: number;
}

const HOSPITAL_DEIS = '107100'; // Código DEIS Establecimiento: Hospital Dr. Gustavo Fricke

const EMPTY_BODEGA: BodegaPayload = {
  nombre: '',
  tipo: '',
  ubicacion: '',
};

const LOTES_BASE_BODEGA: LoteFefoItem[] = [
  {
    id: 'LOT-001',
    dispositivo: 'Catéter Venoso Central Triple Lumen 7Fr',
    registroIsp: 'DM-1428/22',
    codigoUdi: '0107804650123456',
    lote: 'L25B4',
    serie: 'SN-CVC-88410',
    formaAdquisicion: 'CENABAST',
    fechaRecepcion: '2026-08-14',
    fechaVencimiento: '2027-01-15',
    estadoDispositivo: 'DISPONIBLE',
    bodegaNombre: 'Bodega Central',
    stockDisponible: 24,
  },
  {
    id: 'LOT-002',
    dispositivo: 'Catéter Venoso Central Triple Lumen 7Fr',
    registroIsp: 'DM-1428/22',
    codigoUdi: '0107804650123456',
    lote: 'L26A9',
    serie: 'SN-CVC-90122',
    formaAdquisicion: 'CENABAST',
    fechaRecepcion: '2026-10-03',
    fechaVencimiento: '2027-08-30',
    estadoDispositivo: 'DISPONIBLE',
    bodegaNombre: 'Bodega Central',
    stockDisponible: 65,
  },
  {
    id: 'LOT-003',
    dispositivo: 'Marcapasos Bicameral Definitivo (Implantable)',
    registroIsp: 'DM-0891/21',
    codigoUdi: '0107804650778899',
    lote: 'MP26C1',
    serie: 'SN-MP-449012',
    formaAdquisicion: 'Consignación',
    fechaRecepcion: '2026-09-20',
    fechaVencimiento: '2027-02-20',
    estadoDispositivo: 'RESERVADO_PABELLON',
    bodegaNombre: 'Bodega Central',
    stockDisponible: 8,
  },
  {
    id: 'LOT-004',
    dispositivo: 'Sutura Ácido Poliglicólico 3-0 Aguja Reverso Cortante',
    registroIsp: 'DM-2104/23',
    codigoUdi: '0107804650987654',
    lote: 'S87C2',
    serie: 'N/A (Lote Estéril)',
    formaAdquisicion: 'Licitación Pública',
    fechaRecepcion: '2026-07-11',
    fechaVencimiento: '2027-03-18',
    estadoDispositivo: 'DISPONIBLE',
    bodegaNombre: 'Bodega Central',
    stockDisponible: 40,
  },
  {
    id: 'LOT-005',
    dispositivo: 'Set Infusión Bomba Volumétrica Fotosensible',
    registroIsp: 'DM-1905/22',
    codigoUdi: '0107804650554433',
    lote: 'V14C2',
    serie: 'SN-INF-31209',
    formaAdquisicion: 'CENABAST',
    fechaRecepcion: '2026-11-02',
    fechaVencimiento: '2027-11-20',
    estadoDispositivo: 'DISPONIBLE',
    bodegaNombre: 'Bodega Central',
    stockDisponible: 110,
  },
];

function calcularDiasRestantes(fechaIso: string): number {
  const hoy = new Date();
  const venc = new Date(`${fechaIso}T00:00:00`);
  return Math.ceil((venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

function renderEstadoUnidadBadge(estado: EstadoUnidadBodega) {
  switch (estado) {
    case 'CUARENTENA_ISP':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800">
          <ShieldAlert className="w-3 h-3" aria-hidden="true" />
          Cuarentena ISP
        </span>
      );
    case 'RESERVADO_PABELLON':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-800">
          Reservado Pabellón
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          Disponible
        </span>
      );
  }
}

export const BodegasView: React.FC<BodegasViewProps> = ({
  bodegas,
  movimientos,
  userRole,
  isLoading,
  onBodegaCreated,
}) => {
  const canCreate = canManageCatalog(userRole);

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<BodegaPayload>(EMPTY_BODEGA);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filtros de Existencias NT N° 247 / FEFO
  const [bodegaFiltroFefo, setBodegaFiltroFefo] = useState<string>('TODAS');
  const [loteCriterion, setLoteCriterion] = useState<LoteSearchCriterion>('ALL');
  const [loteSearchQuery, setLoteSearchQuery] = useState('');

  // Conteo real de movimientos asociados por bodega
  const movementCountByBodega = useMemo(() => {
    const counts = new Map<number, number>();
    movimientos.forEach((mov) => {
      const originId = mov.bodega_origen?.id ?? mov.bodega_origen_id;
      const destId = mov.bodega_destino?.id ?? mov.bodega_destino_id;
      if (originId) counts.set(originId, (counts.get(originId) ?? 0) + 1);
      if (destId && destId !== originId) {
        counts.set(destId, (counts.get(destId) ?? 0) + 1);
      }
    });
    return counts;
  }, [movimientos]);

  // Ordenamiento FEFO + Búsqueda por ISP, UDI, Lote, Serie o Dispositivo
  const lotesOrdenadosFefo = useMemo(() => {
    const q = loteSearchQuery.trim().toLowerCase();

    const lista = LOTES_BASE_BODEGA.filter((item) => {
      if (
        bodegaFiltroFefo !== 'TODAS' &&
        item.bodegaNombre.toLowerCase() !== bodegaFiltroFefo.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;

      switch (loteCriterion) {
        case 'ISP':
          return item.registroIsp.toLowerCase().includes(q);
        case 'UDI':
          return item.codigoUdi.toLowerCase().includes(q);
        case 'LOTE':
          return item.lote.toLowerCase().includes(q);
        case 'SERIE':
          return item.serie.toLowerCase().includes(q);
        case 'NOMBRE':
          return item.dispositivo.toLowerCase().includes(q);
        case 'ALL':
        default:
          return (
            item.dispositivo.toLowerCase().includes(q) ||
            item.registroIsp.toLowerCase().includes(q) ||
            item.codigoUdi.toLowerCase().includes(q) ||
            item.lote.toLowerCase().includes(q) ||
            item.serie.toLowerCase().includes(q)
          );
      }
    });

    return [...lista].sort(
      (a, b) =>
        new Date(a.fechaVencimiento).getTime() -
        new Date(b.fechaVencimiento).getTime()
    );
  }, [bodegaFiltroFefo, loteCriterion, loteSearchQuery]);

  const loteSugeridoPrimero = useMemo(
    () =>
      lotesOrdenadosFefo.find(
        (l) => l.stockDisponible > 0 && l.estadoDispositivo !== 'CUARENTENA_ISP'
      ) ?? null,
    [lotesOrdenadosFefo]
  );

  const filteredBodegas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return bodegas;
    return bodegas.filter(
      (b) =>
        b.nombre.toLowerCase().includes(q) ||
        (b.tipo?.toLowerCase().includes(q) ?? false) ||
        (b.ubicacion?.toLowerCase().includes(q) ?? false)
    );
  }, [bodegas, searchTerm]);

  const handleOpenCreate = () => {
    setFormData(EMPTY_BODEGA);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canCreate) return;
    setFormError(null);

    if (!formData.nombre.trim()) {
      setFormError('Ingrese el nombre de la bodega.');
      return;
    }

    const payload: BodegaPayload = {
      nombre: formData.nombre.trim(),
      ...(formData.tipo?.trim() ? { tipo: formData.tipo.trim() } : {}),
      ...(formData.ubicacion?.trim()
        ? { ubicacion: formData.ubicacion.trim() }
        : {}),
    };

    setIsSaving(true);
    try {
      await bodegasApi.create(payload);
      setIsModalOpen(false);
      await onBodegaCreated();
    } catch (error) {
      setFormError(extractApiErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado normativo institucional */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
        <div className="flex items-center gap-2">
          <Building2
            className="w-4 h-4 text-[#0F4C81] shrink-0"
            aria-hidden="true"
          />
          <span>
            Establecimiento:{' '}
            <strong className="text-slate-900">
              Hospital Dr. Gustavo Fricke
            </strong>{' '}
            · Cód. DEIS:{' '}
            <span className="font-mono font-semibold text-[#0F4C81]">
              {HOSPITAL_DEIS}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <FileCheck2
            className="w-3.5 h-3.5 text-[#0D9488] shrink-0"
            aria-hidden="true"
          />
          <span>
            Trazabilidad de Bodega bajo Norma Técnica N.° 247 (UDI, Lote, Serie y ISP)
          </span>
        </div>
      </div>

      {/* Directorio de Bodegas */}
      <section
        aria-label="Directorio de bodegas hospitalarias"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar bodega por nombre, tipo o ubicación..."
              aria-label="Buscar bodegas"
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0B3B66] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nueva Bodega</span>
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredBodegas.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Warehouse
              className="w-10 h-10 text-slate-300 mx-auto mb-3"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-900">
              No hay bodegas disponibles
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {bodegas.length === 0
                ? 'Registre las unidades y recintos de almacenamiento del hospital.'
                : 'No hay coincidencias para el filtro ingresado.'}
            </p>
            {canCreate && bodegas.length === 0 && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0B3B66] text-xs font-semibold text-white"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Crear Primera Bodega</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredBodegas.map((bodega) => {
              const movCount = movementCountByBodega.get(bodega.id) ?? 0;
              return (
                <article
                  key={bodega.id}
                  className="border border-slate-200 rounded-xl p-5 bg-white hover:border-slate-300 transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-slate-500 tabular-nums">
                          ID #{bodega.id}
                          {bodega.tipo ? ` · ${bodega.tipo}` : ''}
                        </p>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {bodega.nombre}
                        </h3>
                      </div>
                      <div className="w-9 h-9 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81] flex items-center justify-center shrink-0">
                        <Warehouse className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin
                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {bodega.ubicacion || 'Ubicación hospitalaria no especificada'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Movimientos registrados
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {movCount}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tabla de Existencias en Bodega: UDI, Lote, Serie, Registro ISP, Forma Adquisición y FEFO */}
      <section
        aria-label="Control de lotes, series y prioridad de despacho FEFO"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="w-5 h-5 text-[#0F4C81]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-slate-900">
                  Existencias en Bodega (UDI, Lote, Serie y Prioridad FEFO)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Control de trazabilidad según Norma N.° 247 ordenado automáticamente por vencimiento más próximo (First Expired, First Out).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filtro-bodega-fefo"
                className="text-xs font-semibold text-slate-600"
              >
                Recinto:
              </label>
              <select
                id="filtro-bodega-fefo"
                value={bodegaFiltroFefo}
                onChange={(e) => setBodegaFiltroFefo(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white focus:border-[#0F4C81] focus:outline-none"
              >
                <option value="TODAS">Todas las bodegas</option>
                {bodegas.map((b) => (
                  <option key={b.id} value={b.nombre}>
                    {b.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Buscador específico de Bodega: ISP / UDI / Lote / Serie / Nombre */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={loteCriterion}
              onChange={(e) =>
                setLoteCriterion(e.target.value as LoteSearchCriterion)
              }
              aria-label="Criterio de búsqueda en existencias de bodega"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#0F4C81] focus:outline-none shrink-0"
            >
              <option value="ALL">Buscar por: Todos</option>
              <option value="ISP">Registro Sanitario ISP</option>
              <option value="UDI">Código UDI</option>
              <option value="LOTE">Número de Lote</option>
              <option value="SERIE">Número de Serie</option>
              <option value="NOMBRE">Dispositivo Médico</option>
            </select>

            <div className="relative flex-1 max-w-lg">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={loteSearchQuery}
                onChange={(e) => setLoteSearchQuery(e.target.value)}
                placeholder="Filtrar existencias por Registro ISP, UDI, Lote, Serie o nombre..."
                aria-label="Buscar existencias en bodega"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Banner de sugerencia FEFO destacada */}
        {loteSugeridoPrimero && (
          <div className="mx-5 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Sugerencia FEFO para próximo despacho:</strong> Priorizar{' '}
                <span className="font-mono font-bold underline">
                  Lote {loteSugeridoPrimero.lote}
                </span>{' '}
                (ISP {loteSugeridoPrimero.registroIsp} · {loteSugeridoPrimero.dispositivo}) con vencimiento el{' '}
                <strong>
                  {new Date(
                    `${loteSugeridoPrimero.fechaVencimiento}T00:00:00`
                  ).toLocaleDateString('es-CL')}
                </strong>{' '}
                ({loteSugeridoPrimero.stockDisponible} un. disponibles).
              </span>
            </div>
            <span className="inline-flex items-center gap-1 self-start sm:self-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-200/80 text-amber-950 shrink-0">
              1° EN SALIR
            </span>
          </div>
        )}

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Prioridad FEFO</th>
                <th className="py-3 px-4">Dispositivo / Registro ISP</th>
                <th className="py-3 px-4">UDI / Lote / Serie</th>
                <th className="py-3 px-4">Adquisición y Recepción</th>
                <th className="py-3 px-4">Estado / Vencimiento</th>
                <th className="py-3 px-4 text-right">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {lotesOrdenadosFefo.map((item, idx) => {
                const dias = calcularDiasRestantes(item.fechaVencimiento);
                const esPrimeroFefo = idx === 0 && item.stockDisponible > 0;
                const esProximoVencer = dias <= 90;

                return (
                  <tr
                    key={item.id}
                    className={
                      esPrimeroFefo
                        ? 'bg-amber-50/50 hover:bg-amber-50/80 transition-colors'
                        : 'hover:bg-slate-50/80 transition-colors'
                    }
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {esPrimeroFefo ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          ★ SUGERIDO FEFO · 1°
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                          Orden #{idx + 1}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">
                        {item.dispositivo}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-[#0F4C81] mt-0.5">
                        Reg. ISP: {item.registroIsp}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-[11px] text-slate-500">
                        UDI: {item.codigoUdi}
                      </div>
                      <div className="font-mono font-bold text-slate-800 mt-0.5">
                        Lote: {item.lote} ·{' '}
                        <span className="font-normal text-slate-600">
                          Serie: {item.serie}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {item.formaAdquisicion}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Recep:{' '}
                        {new Date(
                          `${item.fechaRecepcion}T00:00:00`
                        ).toLocaleDateString('es-CL')}{' '}
                        · {item.bodegaNombre}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="mb-1">
                        {renderEstadoUnidadBadge(item.estadoDispositivo)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-slate-800">
                          {new Date(
                            `${item.fechaVencimiento}T00:00:00`
                          ).toLocaleDateString('es-CL')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            esProximoVencer
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-teal-50 text-teal-800'
                          }`}
                        >
                          {dias} días
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <PackageCheck className="w-3.5 h-3.5 text-teal-600" />
                        {item.stockDisponible} un.
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Nueva Bodega */}
      {canCreate && isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bodega-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="bodega-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Registrar Nueva Bodega
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Cerrar modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="bodega-nombre"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nombre de la Bodega <span className="text-rose-600">*</span>
                </label>
                <input
                  id="bodega-nombre"
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, nombre: e.target.value }))
                  }
                  placeholder="Ej: Bodega Central Pabellón"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="bodega-tipo"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tipo de Recinto
                </label>
                <input
                  id="bodega-tipo"
                  type="text"
                  value={formData.tipo ?? ''}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, tipo: e.target.value }))
                  }
                  placeholder="Ej: Central, Pabellón, UCI, Urgencia"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="bodega-ubicacion"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Ubicación Física
                </label>
                <input
                  id="bodega-ubicacion"
                  type="text"
                  value={formData.ubicacion ?? ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      ubicacion: e.target.value,
                    }))
                  }
                  placeholder="Ej: Torre Quirúrgica, Piso 3"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0B7C72] disabled:opacity-60 text-xs font-semibold text-white"
                >
                  {isSaving && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>Crear Bodega</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};