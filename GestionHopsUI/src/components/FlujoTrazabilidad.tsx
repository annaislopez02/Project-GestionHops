import React, { useMemo } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  Warehouse,
} from 'lucide-react';

export interface MovimientoTrazabilidad {
  id?: number | string;
  tipo?: string;
  tipo_movimiento?: string;
  cantidad?: number;
  bodega_destino?: { nombre?: string } | string | null;
  bodegaDestino?: { nombre?: string } | string | null;
  destino?: string | null;
  observacion?: string | null;
  fecha?: string;
  createdAt?: string;
}

interface FlujoTrazabilidadProps {
  movimientos: MovimientoTrazabilidad[];
  totalStockBodega?: number;
  totalInsumosCatalogo?: number;
}

function normalizarTipo(mov: MovimientoTrazabilidad): 'INGRESO' | 'TRASPASO' | 'SALIDA' | 'OTRO' {
  const raw = (mov.tipo || mov.tipo_movimiento || '').toUpperCase().trim();
  if (raw.includes('INGRESO') || raw.includes('ENTRADA') || raw.includes('RECEPCION')) return 'INGRESO';
  if (raw.includes('TRASPASO') || raw.includes('TRANSFER')) return 'TRASPASO';
  if (raw.includes('SALIDA') || raw.includes('DESPACHO') || raw.includes('EGRESO')) return 'SALIDA';
  return 'OTRO';
}

function extraerAreaDestino(mov: MovimientoTrazabilidad): string {
  if (typeof mov.bodega_destino === 'object' && mov.bodega_destino?.nombre) {
    return mov.bodega_destino.nombre;
  }
  if (typeof mov.bodegaDestino === 'object' && mov.bodegaDestino?.nombre) {
    return mov.bodegaDestino.nombre;
  }
  if (typeof mov.bodega_destino === 'string' && mov.bodega_destino.trim()) {
    return mov.bodega_destino.trim();
  }
  if (typeof mov.destino === 'string' && mov.destino.trim()) {
    return mov.destino.trim();
  }
  return 'Servicios Clínicos Generales';
}

export const FlujoTrazabilidad: React.FC<FlujoTrazabilidadProps> = ({
  movimientos = [],
  totalStockBodega = 0,
  totalInsumosCatalogo = 0,
}) => {
  const metricas = useMemo(() => {
    let unidadesIngresadas = 0;
    let conteoIngresos = 0;
    let unidadesTraspasadas = 0;
    let conteoTraspasos = 0;
    let unidadesDespachadas = 0;
    let conteoSalidas = 0;

    const areasMap = new Map<string, number>();

    movimientos.forEach((mov) => {
      const tipo = normalizarTipo(mov);
      const cant = Number(mov.cantidad) || 0;

      if (tipo === 'INGRESO') {
        unidadesIngresadas += cant;
        conteoIngresos += 1;
      } else if (tipo === 'TRASPASO') {
        unidadesTraspasadas += cant;
        conteoTraspasos += 1;
        const area = extraerAreaDestino(mov);
        areasMap.set(area, (areasMap.get(area) || 0) + cant);
      } else if (tipo === 'SALIDA') {
        unidadesDespachadas += cant;
        conteoSalidas += 1;
        const area = extraerAreaDestino(mov);
        areasMap.set(area, (areasMap.get(area) || 0) + cant);
      }
    });

    const distribucionAreas = Array.from(areasMap.entries())
      .map(([area, unidades]) => ({ area, unidades }))
      .sort((a, b) => b.unidades - a.unidades)
      .slice(0, 5);

    const maxUnidadesArea =
      distribucionAreas.length > 0
        ? Math.max(...distribucionAreas.map((a) => a.unidades))
        : 1;

    return {
      unidadesIngresadas,
      conteoIngresos,
      unidadesTraspasadas,
      conteoTraspasos,
      unidadesDespachadas,
      conteoSalidas,
      distribucionAreas,
      maxUnidadesArea,
    };
  }, [movimientos]);

  const etapas = [
    {
      paso: 'ETAPA 01',
      titulo: 'Recepción Conforme',
      subtitulo: 'CENABAST / Licitación ISP',
      cantidad: metricas.unidadesIngresadas,
      unidadLabel: 'unidades ingresadas',
      detalle: `${metricas.conteoIngresos} actas de ingreso auditadas`,
      icon: ArrowDownLeft,
      colorCard: 'border-emerald-200 bg-emerald-50/50',
      colorBadge: 'bg-emerald-100 text-emerald-800',
      colorIcon: 'bg-emerald-600 text-white',
    },
    {
      paso: 'ETAPA 02',
      titulo: 'Custodia en Bodega Central',
      subtitulo: 'Almacenamiento NT 226 / 247',
      cantidad: totalStockBodega,
      unidadLabel: 'unidades en stock activo',
      detalle: `${totalInsumosCatalogo} ítems DEIS catalogados`,
      icon: Warehouse,
      colorCard: 'border-sky-200 bg-sky-50/50',
      colorBadge: 'bg-sky-100 text-sky-900',
      colorIcon: 'bg-[#0F4C81] text-white',
    },
    {
      paso: 'ETAPA 03',
      titulo: 'Distribución Interna',
      subtitulo: 'Traspaso entre Sub-bodegas',
      cantidad: metricas.unidadesTraspasadas,
      unidadLabel: 'unidades movilizadas',
      detalle: `${metricas.conteoTraspasos} guías internas emitidas`,
      icon: ArrowLeftRight,
      colorCard: 'border-amber-200 bg-amber-50/50',
      colorBadge: 'bg-amber-100 text-amber-800',
      colorIcon: 'bg-amber-600 text-white',
    },
    {
      paso: 'ETAPA 04',
      titulo: 'Salida a Áreas Clínicas',
      subtitulo: 'Pabellón · UCI · Urgencia',
      cantidad: metricas.unidadesDespachadas,
      unidadLabel: 'unidades despachadas',
      detalle: `${metricas.conteoSalidas} entregas a punto de uso`,
      icon: ArrowUpRight,
      colorCard: 'border-teal-200 bg-teal-50/50',
      colorBadge: 'bg-teal-100 text-teal-800',
      colorIcon: 'bg-[#0D9488] text-white',
    },
  ];

  return (
    <section
      aria-label="Mapa gráfico de flujo y trazabilidad logística"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
    >
      {/* Encabezado del diagrama */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81]">
            <Activity className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Flujo Gráfico de Abastecimiento y Distribución Clínica
            </h2>
            <p className="text-xs text-slate-500">
              Trazabilidad integral desde recepción en bodega hasta entrega en servicios clínicos (Norma MINSAL 226/247)
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700 self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
          <span>Auditoría en Tiempo Real</span>
        </span>
      </div>

      {/* Pipeline visual de 4 etapas conectadas con flechas */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 relative">
        {etapas.map((etapa, idx) => {
          const IconComponent = etapa.icon;
          const isLast = idx === etapas.length - 1;

          return (
            <div key={etapa.paso} className="relative flex items-stretch">
              <div
                className={`w-full rounded-xl border p-4 flex flex-col justify-between transition-shadow hover:shadow-sm ${etapa.colorCard}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-md ${etapa.colorBadge}`}
                    >
                      {etapa.paso}
                    </span>
                    <div className={`p-1.5 rounded-lg ${etapa.colorIcon}`}>
                      <IconComponent className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">
                    {etapa.titulo}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {etapa.subtitulo}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
                      {etapa.cantidad.toLocaleString('es-CL')}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      {etapa.unidadLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{etapa.detalle}</span>
                  </p>
                </div>
              </div>

              {/* Conector direccional entre tarjetas en escritorio */}
              {!isLast && (
                <div
                  aria-hidden="true"
                  className="hidden lg:flex items-center justify-center -mr-3.5 z-10 pointer-events-none"
                >
                  <div className="w-6 h-6 rounded-full bg-white border border-slate-300 shadow-xs flex items-center justify-center text-slate-600">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desglose gráfico de destino hacia áreas clínicas */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0F4C81]" aria-hidden="true" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Distribución por Áreas y Servicios de Destino
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            {metricas.distribucionAreas.length > 0
              ? `Top ${metricas.distribucionAreas.length} unidades receptoras`
              : 'Esperando registros de salida o traspaso'}
          </span>
        </div>

        {metricas.distribucionAreas.length === 0 ? (
          <div className="flex items-center gap-2.5 text-xs text-slate-500 py-2">
            <PackageCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              Registre un movimiento de <strong>Salida</strong> o{' '}
              <strong>Traspaso</strong> hacia Pabellón, UCI, Urgencia o Medicina para visualizar las barras de consumo por servicio.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {metricas.distribucionAreas.map((item) => {
              const porcentaje = Math.max(
                8,
                Math.round((item.unidades / metricas.maxUnidadesArea) * 100)
              );
              return (
                <div key={item.area} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {item.area}
                    </span>
                    <span className="font-mono font-bold text-[#0F4C81] tabular-nums">
                      {item.unidades.toLocaleString('es-CL')} unid.
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#0F4C81] to-[#0D9488] rounded-full transition-all duration-500"
                      style={{ width: `${porcentaje}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};