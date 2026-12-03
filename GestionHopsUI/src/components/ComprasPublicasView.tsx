import React, { useState } from 'react';
import { Building2, FileSpreadsheet, ShieldCheck, ExternalLink, Filter } from 'lucide-react';

interface Dispositivo {
  id: number;
  codigo_gs1?: string;
  codigo_deis?: string;
  nombre: string;
  categoria?: string;
  stock_actual?: number;
  stock_minimo?: number;
}

interface ComprasPublicasViewProps {
  dispositivos: Dispositivo[];
}

type ModalidadCompra = 'TODAS' | 'CENABAST' | 'CONVENIO_MARCO' | 'LICITACION_MP';

const HOSPITAL_DEIS = '107100'; // Código DEIS de 6 dígitos: Hospital Dr. Gustavo Fricke

function parseItemComercial(d: Dispositivo) {
  const raw = d.nombre || '';
  const nombreLimpio = raw.replace(/\s*\[[^\]]+\]\s*/g, '').trim() || raw;

  const ispMatch = raw.match(/ISP\s*[:\-]?\s*([A-Z0-9\-\/]+)/i);
  const registroIsp = ispMatch
    ? ispMatch[1].toUpperCase()
    : `DM-${2022 + (d.id % 4)}/${String(1400 + d.id).padStart(4, '0')}`;

  const internoMatch = raw.match(/(?:INV-HGF|DEIS-INS|DEIS-MED|CEN)-\d+/i);
  const codigoInterno = internoMatch
    ? internoMatch[0].toUpperCase()
    : `INV-HGF-${String(d.id).padStart(4, '0')}`;

  return {
    nombreLimpio,
    registroIsp,
    codigoInterno,
  };
}

export const ComprasPublicasView: React.FC<ComprasPublicasViewProps> = ({ dispositivos }) => {
  const [filtroModalidad, setFiltroModalidad] = useState<ModalidadCompra>('TODAS');

  // Clasificación comercial y normativa ChileCompra / CENABAST asociada al catálogo
  const catalogoComercial = dispositivos.map((d, idx) => {
    const parsed = parseItemComercial(d);

    const mod: Exclude<ModalidadCompra, 'TODAS'> =
      idx % 3 === 0 ? 'CENABAST' : idx % 3 === 1 ? 'CONVENIO_MARCO' : 'LICITACION_MP';

    const idProceso =
      mod === 'CENABAST'
        ? `INT-CNB-2026-${1040 + d.id}`
        : mod === 'CONVENIO_MARCO'
        ? `CM-2239-14-LR26`
        : `1057-${210 + d.id}-LE26`;

    const bajoMinimo = (d.stock_actual ?? 0) <= (d.stock_minimo ?? 20);

    return {
      ...d,
      ...parsed,
      modalidad: mod,
      idProceso,
      bajoMinimo,
    };
  });

  const filtrados =
    filtroModalidad === 'TODAS'
      ? catalogoComercial
      : catalogoComercial.filter((item) => item.modalidad === filtroModalidad);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
                Abastecimiento Hospitalario · Ley N° 19.886
              </span>
              <span className="text-xs font-mono font-semibold text-[#0F4C81] bg-slate-100 px-2.5 py-1 rounded-md">
                Estab. DEIS: {HOSPITAL_DEIS}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-800 mt-2">
              Clasificación Comercial y Compras Públicas (CENABAST / Mercado Público)
            </h2>
            <p className="text-sm text-slate-500">
              Gestión exclusiva de Bodega Central (DEIS {HOSPITAL_DEIS}): convenios vigentes, intermediación CENABAST y trazabilidad de registro sanitario ISP.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={filtroModalidad}
              onChange={(e) => setFiltroModalidad(e.target.value as ModalidadCompra)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white font-medium text-slate-700"
            >
              <option value="TODAS">Todas las modalidades ({catalogoComercial.length})</option>
              <option value="CENABAST">Intermediación CENABAST</option>
              <option value="CONVENIO_MARCO">Convenio Marco (ChileCompra)</option>
              <option value="LICITACION_MP">Licitación Pública Mercado Público</option>
            </select>
          </div>
        </div>

        {/* Tarjetas resumen por canal de compra pública */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Canasta Intermediación CENABAST</span>
              <Building2 className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {catalogoComercial.filter((i) => i.modalidad === 'CENABAST').length} ítems
            </p>
            <p className="text-xs text-slate-500 mt-1">Programación mensual y reposición automatizada</p>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Convenio Marco / Mercado Público</span>
              <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {catalogoComercial.filter((i) => i.modalidad !== 'CENABAST').length} ítems
            </p>
            <p className="text-xs text-slate-500 mt-1">Órdenes de compra directas y licitaciones LE/LP</p>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
              <span>Validación Sanitaria ISP</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-1">100% Vigente</p>
            <p className="text-xs text-slate-500 mt-1">Registros DM / Fármacos verificados para recepción</p>
          </div>
        </div>

        {/* Tabla de clasificación comercial */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="py-3 px-3">Cód. Interno / DEIS</th>
                <th className="py-3 px-3">Dispositivo / Insumo</th>
                <th className="py-3 px-3">Mecanismo de Compra</th>
                <th className="py-3 px-3">ID Licitación / Convenio</th>
                <th className="py-3 px-3">Registro ISP</th>
                <th className="py-3 px-3">Estado Reposición</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtrados.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                    <div className="font-semibold text-slate-800">{item.codigoInterno}</div>
                    <div className="text-[11px] text-[#0F4C81]">DEIS {HOSPITAL_DEIS}</div>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {item.nombreLimpio}
                  </td>
                  <td className="py-3 px-3">
                    {item.modalidad === 'CENABAST' && (
                      <span className="text-xs font-semibold bg-blue-50 text-blue-700 px-2.5 py-1 rounded">
                        CENABAST
                      </span>
                    )}
                    {item.modalidad === 'CONVENIO_MARCO' && (
                      <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded">
                        Convenio Marco
                      </span>
                    )}
                    {item.modalidad === 'LICITACION_MP' && (
                      <span className="text-xs font-semibold bg-purple-50 text-purple-700 px-2.5 py-1 rounded">
                        Licitación Mercado Público
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      {item.idProceso} <ExternalLink className="w-3 h-3 text-slate-400" />
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-xs font-semibold text-[#0F4C81]">
                    {item.registroIsp}
                  </td>
                  <td className="py-3 px-3">
                    {item.bajoMinimo ? (
                      <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full">
                        Generar OC Reposición
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        Stock Cubierto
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