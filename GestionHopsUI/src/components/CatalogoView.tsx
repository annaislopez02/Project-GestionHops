import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Edit3,
  FileCheck2,
  Loader2,
  Lock,
  Package,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { dispositivosApi, extractApiErrorMessage } from '../api/client';
import type { Dispositivo, DispositivoPayload, UserRole } from '../types';
import { canManageCatalog } from '../utils/jwt';

interface CatalogoViewProps {
  dispositivos: Dispositivo[];
  userRole: UserRole;
  isLoading: boolean;
  onCatalogChanged: () => Promise<void>;
}

type SearchCriterion = 'ALL' | 'ISP' | 'UDI' | 'INTERNO' | 'NOMBRE';

type EstadoDispositivoNT247 =
  | 'DISPONIBLE'
  | 'CUARENTENA_ISP'
  | 'DISCONTINUADO';

type FormaAdquisicionNT247 =
  | 'CENABAST'
  | 'LICITACION_PUBLICA'
  | 'COMPRA_DIRECTA'
  | 'CONSIGNACION';

interface CatalogoFormState {
  codigo_interno: string;
  registro_isp: string;
  codigo_udi: string;
  nombre: string;
  categoria: string;
  forma_adquisicion: FormaAdquisicionNT247;
  estado_dispositivo: EstadoDispositivoNT247;
  es_implantable: boolean;
  stock_minimo: number;
}

interface ParsedMetadataNT247 {
  nombreBase: string;
  codigoInterno: string;
  registroIsp: string;
  formaAdquisicion: FormaAdquisicionNT247;
  estadoDispositivo: EstadoDispositivoNT247;
  esImplantable: boolean;
}

const HOSPITAL_DEIS = '107100'; // Código DEIS Establecimiento: Hospital Dr. Gustavo Fricke

const EMPTY_FORM: CatalogoFormState = {
  codigo_interno: '',
  registro_isp: '',
  codigo_udi: '',
  nombre: '',
  categoria: '',
  forma_adquisicion: 'CENABAST',
  estado_dispositivo: 'DISPONIBLE',
  es_implantable: false,
  stock_minimo: 10,
};

function parseMetadataNT247(item: Dispositivo): ParsedMetadataNT247 {
  const raw = item.nombre || '';
  const bracketMatch = raw.match(/\[([^\]]+)\]/);
  const nombreBase = raw.replace(/\s*\[[^\]]+\]\s*/g, '').trim();

  let codigoInterno = 'INV-HGF';
  let registroIsp = 'No aplica / Exento';
  let formaAdquisicion: FormaAdquisicionNT247 = 'CENABAST';
  let estadoDispositivo: EstadoDispositivoNT247 = 'DISPONIBLE';
  let esImplantable = /implante|marcapasos|stent|prótesis|protesis|válvula|valvula/i.test(
    raw + ' ' + (item.categoria || '')
  );

  if (bracketMatch) {
    const inside = bracketMatch[1];
    const parts = inside.split('|').map((p) => p.trim());

    parts.forEach((part) => {
      if (/^ISP:/i.test(part)) {
        registroIsp = part.replace(/^ISP:\s*/i, '').trim();
      } else if (/^ADQ:/i.test(part)) {
        const val = part.replace(/^ADQ:\s*/i, '').toUpperCase();
        if (val.includes('LICIT')) formaAdquisicion = 'LICITACION_PUBLICA';
        else if (val.includes('DIRECT')) formaAdquisicion = 'COMPRA_DIRECTA';
        else if (val.includes('CONSIG')) formaAdquisicion = 'CONSIGNACION';
        else formaAdquisicion = 'CENABAST';
      } else if (/^EST:/i.test(part)) {
        const val = part.replace(/^EST:\s*/i, '').toUpperCase();
        if (val.includes('CUARENTENA')) estadoDispositivo = 'CUARENTENA_ISP';
        else if (val.includes('DISCONT')) estadoDispositivo = 'DISCONTINUADO';
        else estadoDispositivo = 'DISPONIBLE';
      } else if (/^IMPLANTABLE/i.test(part)) {
        esImplantable = true;
      } else if (part) {
        codigoInterno = part;
      }
    });
  } else {
    const ispInline = raw.match(/ISP\s*[:\-]?\s*([A-Z0-9\-\/]+)/i);
    if (ispInline) registroIsp = ispInline[1].toUpperCase();

    const codeInline = raw.match(/(?:DEIS|INV|CEN)-(?:INS|MED)-\d+/i);
    if (codeInline) codigoInterno = codeInline[0].toUpperCase();
  }

  return {
    nombreBase: nombreBase || raw,
    codigoInterno,
    registroIsp,
    formaAdquisicion,
    estadoDispositivo,
    esImplantable,
  };
}

function formatAdquisicionLabel(forma: FormaAdquisicionNT247): string {
  switch (forma) {
    case 'CENABAST':
      return 'CENABAST';
    case 'LICITACION_PUBLICA':
      return 'Licitación Pública';
    case 'COMPRA_DIRECTA':
      return 'Compra Directa';
    case 'CONSIGNACION':
      return 'Consignación';
  }
}

function renderEstadoBadge(estado: EstadoDispositivoNT247) {
  if (estado === 'CUARENTENA_ISP') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        <ShieldAlert className="w-3 h-3 text-amber-600" aria-hidden="true" />
        Cuarentena ISP
      </span>
    );
  }
  if (estado === 'DISCONTINUADO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
        Discontinuado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
      Disponible
    </span>
  );
}

export const CatalogoView: React.FC<CatalogoViewProps> = ({
  dispositivos,
  userRole,
  isLoading,
  onCatalogChanged,
}) => {
  const canEdit = canManageCatalog(userRole);

  const [searchCriterion, setSearchCriterion] =
    useState<SearchCriterion>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoria, setSelectedCategoria] = useState('ALL');
  const [onlyImplantables, setOnlyImplantables] = useState(false);

  // Modal Crear / Editar
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Dispositivo | null>(null);
  const [formData, setFormData] = useState<CatalogoFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal Eliminar
  const [deletingItem, setDeletingItem] = useState<Dispositivo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const enrichedDispositivos = useMemo(
    () =>
      dispositivos.map((item) => ({
        item,
        meta: parseMetadataNT247(item),
      })),
    [dispositivos]
  );

  const categorias = useMemo(() => {
    const unique = new Set<string>();
    dispositivos.forEach((d) => {
      if (d.categoria?.trim()) unique.add(d.categoria.trim());
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [dispositivos]);

  const filteredDispositivos = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedDispositivos.filter(({ item, meta }) => {
      if (
        selectedCategoria !== 'ALL' &&
        item.categoria !== selectedCategoria
      ) {
        return false;
      }
      if (onlyImplantables && !meta.esImplantable) {
        return false;
      }
      if (!q) return true;

      switch (searchCriterion) {
        case 'ISP':
          return meta.registroIsp.toLowerCase().includes(q);
        case 'UDI':
          return (item.codigo_gs1 || '').toLowerCase().includes(q);
        case 'INTERNO':
          return meta.codigoInterno.toLowerCase().includes(q);
        case 'NOMBRE':
          return (
            meta.nombreBase.toLowerCase().includes(q) ||
            item.categoria.toLowerCase().includes(q)
          );
        case 'ALL':
        default:
          return (
            meta.nombreBase.toLowerCase().includes(q) ||
            meta.registroIsp.toLowerCase().includes(q) ||
            meta.codigoInterno.toLowerCase().includes(q) ||
            (item.codigo_gs1 || '').toLowerCase().includes(q) ||
            item.categoria.toLowerCase().includes(q)
          );
      }
    });
  }, [
    enrichedDispositivos,
    searchCriterion,
    searchTerm,
    selectedCategoria,
    onlyImplantables,
  ]);

  const searchPlaceholder = useMemo(() => {
    switch (searchCriterion) {
      case 'ISP':
        return 'Ej: DM-1245/23 o F-11240/21 (Registro Sanitario ISP)...';
      case 'UDI':
        return 'Ej: 010780465... (Identificador Único UDI / GTIN)...';
      case 'INTERNO':
        return 'Ej: INV-HGF-0104 o código CENABAST...';
      case 'NOMBRE':
        return 'Ej: Marcapasos, Catéter, Jeringa, Guantes...';
      default:
        return 'Buscar por Registro ISP, UDI, Cód. Interno o nombre clínico...';
    }
  }, [searchCriterion]);

  const openCreateModal = () => {
    if (!canEdit) return;
    setEditingItem(null);
    setFormData(EMPTY_FORM);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: Dispositivo) => {
    if (!canEdit) return;
    const meta = parseMetadataNT247(item);
    setEditingItem(item);
    setFormData({
      codigo_interno: meta.codigoInterno,
      registro_isp:
        meta.registroIsp === 'No aplica / Exento' ? '' : meta.registroIsp,
      codigo_udi: item.codigo_gs1 || '',
      nombre: meta.nombreBase,
      categoria: item.categoria,
      forma_adquisicion: meta.formaAdquisicion,
      estado_dispositivo: meta.estadoDispositivo,
      es_implantable: meta.esImplantable,
      stock_minimo: item.stock_minimo,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canEdit) return;
    setFormError(null);

    if (!formData.nombre.trim() || !formData.categoria.trim()) {
      setFormError('Complete el nombre clínico y la categoría del dispositivo.');
      return;
    }

    const stockMin = Number(formData.stock_minimo);
    if (!Number.isInteger(stockMin) || stockMin < 0) {
      setFormError(
        'El stock mínimo debe ser un número entero mayor o igual a 0.'
      );
      return;
    }

    const tags: string[] = [];
    const codInt = formData.codigo_interno.trim().toUpperCase();
    if (codInt) tags.push(codInt);

    const regIsp = formData.registro_isp.trim().toUpperCase();
    if (regIsp) tags.push(`ISP: ${regIsp}`);

    tags.push(`ADQ: ${formData.forma_adquisicion}`);
    tags.push(`EST: ${formData.estado_dispositivo}`);
    if (formData.es_implantable) tags.push('IMPLANTABLE');

    const nombreFinal = `${formData.nombre.trim()} [${tags.join(' | ')}]`;
    const udiFinal =
      formData.codigo_udi.trim() ||
      (editingItem
        ? editingItem.codigo_gs1
        : `010780465${Date.now().toString().slice(-7)}`);

    const payload: DispositivoPayload = {
      codigo_gs1: udiFinal,
      nombre: nombreFinal,
      categoria: formData.categoria.trim(),
      stock_minimo: stockMin,
    };

    setIsSaving(true);
    try {
      if (editingItem) {
        await dispositivosApi.update(editingItem.id, payload);
      } else {
        await dispositivosApi.create(payload);
      }
      setIsFormOpen(false);
      await onCatalogChanged();
    } catch (error) {
      setFormError(extractApiErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!canEdit || !deletingItem) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await dispositivosApi.remove(deletingItem.id);
      setDeletingItem(null);
      await onCatalogChanged();
    } catch (error) {
      setDeleteError(extractApiErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Encabezado normativo: Establecimiento DEIS + Norma N° 247 / ISP */}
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
            Maestro homologado bajo Norma Técnica N.° 247 · Control Sanitario ISP
          </span>
        </div>
      </div>

      {/* Aviso de solo lectura para rol CLINICO */}
      {!canEdit && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <Lock
            className="w-4 h-4 text-[#0F4C81] shrink-0"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-slate-900">
              Modo lectura clínica ({userRole}):
            </strong>{' '}
            la creación, edición y eliminación de ítems del catálogo está
            habilitada exclusivamente para perfiles <strong>ADMIN</strong> o{' '}
            <strong>JEFE_BODEGA</strong>.
          </span>
        </div>
      )}

      <section
        aria-label="Catálogo maestro de dispositivos médicos e insumos"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        {/* Barra superior con Selector de Búsqueda (ISP / UDI / Interno / Nombre) */}
        <div className="p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
              <select
                value={searchCriterion}
                onChange={(e) =>
                  setSearchCriterion(e.target.value as SearchCriterion)
                }
                aria-label="Criterio de búsqueda de dispositivo"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 shrink-0"
              >
                <option value="ALL">Buscar en: Todos los campos</option>
                <option value="ISP">Registro Sanitario ISP</option>
                <option value="UDI">Código UDI / GTIN</option>
                <option value="INTERNO">Cód. Interno / CENABAST</option>
                <option value="NOMBRE">Nombre Clínico</option>
              </select>

              <div className="relative flex-1 max-w-lg">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Término de búsqueda de dispositivos"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <select
                value={selectedCategoria}
                onChange={(e) => setSelectedCategoria(e.target.value)}
                aria-label="Filtrar por categoría"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              >
                <option value="ALL">Todas las categorías</option>
                {categorias.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] hover:bg-[#0B3B66] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Nuevo Dispositivo</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyImplantables}
                onChange={(e) => setOnlyImplantables(e.target.checked)}
                className="rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
              />
              <span>
                Mostrar solo{' '}
                <strong className="text-slate-900">
                  dispositivos implantables priorizados
                </strong>{' '}
                (vinculación clínica obligatoria con RUN y nombre de paciente)
              </span>
            </label>

            <span className="text-xs text-slate-500">
              {filteredDispositivos.length} ítem(s) en maestro
            </span>
          </div>
        </div>

        {/* Tabla del catálogo bajo Norma Técnica N° 247 */}
        {isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredDispositivos.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Package
              className="w-10 h-10 text-slate-300 mx-auto mb-3"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-900">
              No se encontraron dispositivos médicos
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {dispositivos.length === 0
                ? 'Aún no hay ítems registrados en el maestro institucional.'
                : 'Pruebe cambiando el criterio del selector (ISP, UDI, Interno) o limpiando los filtros.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Registro ISP / UDI</th>
                  <th className="py-3 px-4">Dispositivo / Cód. Interno</th>
                  <th className="py-3 px-4">Forma Adquisición</th>
                  <th className="py-3 px-4">Estado Dispositivo</th>
                  <th className="py-3 px-4 text-right">Stock Mín.</th>
                  {canEdit && (
                    <th className="py-3 px-4 text-right">Acciones</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredDispositivos.map(({ item, meta }) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[#0F4C81]">
                        ISP: {meta.registroIsp}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        UDI: {item.codigo_gs1 || 'Sin UDI'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">
                          {meta.nombreBase}
                        </span>
                        {meta.esImplantable && (
                          <span className="rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                            Implantable Priorizado
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-mono text-slate-700">
                          {meta.codigoInterno}
                        </span>{' '}
                        · {item.categoria}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {formatAdquisicionLabel(meta.formaAdquisicion)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {renderEstadoBadge(meta.estadoDispositivo)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {item.stock_minimo}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Editar ${meta.nombreBase}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingItem(item);
                            }}
                            aria-label={`Eliminar ${meta.nombreBase}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Crear / Editar Dispositivo bajo Norma N° 247 */}
      {canEdit && isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="device-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2
                  id="device-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  {editingItem
                    ? 'Editar Dispositivo Médico (NT N.° 247)'
                    : 'Registrar Dispositivo Médico (NT N.° 247)'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Establecimiento DEIS {HOSPITAL_DEIS} · Hospital Dr. Gustavo Fricke
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Cerrar formulario"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="device-isp"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Registro Sanitario ISP
                  </label>
                  <input
                    id="device-isp"
                    type="text"
                    value={formData.registro_isp}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        registro_isp: e.target.value,
                      }))
                    }
                    placeholder="Ej: DM-1420/23 o F-11240/21"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="device-udi"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Identificador Único (UDI / GTIN)
                  </label>
                  <input
                    id="device-udi"
                    type="text"
                    value={formData.codigo_udi}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        codigo_udi: e.target.value,
                      }))
                    }
                    placeholder="Ej: 0107804650012345"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="device-interno"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Cód. Inventario Interno / CENABAST
                  </label>
                  <input
                    id="device-interno"
                    type="text"
                    value={formData.codigo_interno}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        codigo_interno: e.target.value,
                      }))
                    }
                    placeholder="Ej: INV-HGF-0104"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="device-categoria"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Categoría / Riesgo ISP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="device-categoria"
                    type="text"
                    required
                    value={formData.categoria}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        categoria: e.target.value,
                      }))
                    }
                    placeholder="Ej: Implantable Clase III - Cardiología"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="device-nombre"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nombre Genérico / Comercial del Dispositivo{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="device-nombre"
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, nombre: e.target.value }))
                  }
                  placeholder="Ej: Marcapasos Bicameral Definitivo"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="device-adquisicion"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Forma de Adquisición
                  </label>
                  <select
                    id="device-adquisicion"
                    value={formData.forma_adquisicion}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        forma_adquisicion: e.target
                          .value as FormaAdquisicionNT247,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  >
                    <option value="CENABAST">CENABAST</option>
                    <option value="LICITACION_PUBLICA">
                      Licitación Pública
                    </option>
                    <option value="COMPRA_DIRECTA">Compra Directa</option>
                    <option value="CONSIGNACION">Consignación</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="device-estado"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Estado del Dispositivo
                  </label>
                  <select
                    id="device-estado"
                    value={formData.estado_dispositivo}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        estado_dispositivo: e.target
                          .value as EstadoDispositivoNT247,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  >
                    <option value="DISPONIBLE">Disponible / Activo</option>
                    <option value="CUARENTENA_ISP">
                      Cuarentena / Alerta ISP
                    </option>
                    <option value="DISCONTINUADO">Discontinuado</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="device-stock-min"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Stock Mínimo <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="device-stock-min"
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={formData.stock_minimo}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        stock_minimo: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#0F4C81] focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.es_implantable}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      es_implantable: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-[#0F4C81] focus:ring-[#0F4C81]"
                />
                <span>
                  <strong className="text-slate-900">
                    Dispositivo implantable priorizado (Norma N.° 247):
                  </strong>{' '}
                  exige vinculación clínica directa con RUN y nombre completo del
                  paciente, fecha de implantación/explantación y profesional
                  responsable.
                </span>
              </label>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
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
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {editingItem ? 'Guardar Cambios' : 'Registrar Dispositivo'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmación Eliminación */}
      {canEdit && deletingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-device-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-xl space-y-4">
            <h2
              id="delete-device-title"
              className="text-base font-bold text-slate-900"
            >
              Confirmar eliminación
            </h2>
            <p className="text-sm text-slate-600">
              ¿Está seguro que desea eliminar{' '}
              <strong className="text-slate-900">{deletingItem.nombre}</strong>?
            </p>

            {deleteError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle
                  className="w-4 h-4 text-rose-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-xs font-semibold text-white"
              >
                {isDeleting && (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>Eliminar Ítem</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};