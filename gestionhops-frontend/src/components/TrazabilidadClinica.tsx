import React, { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface UsuarioSesion {
  id: number;
  rut: string;
  nombre: string;
  rol: 'ADMIN' | 'JEFE_BODEGA' | 'CLINICO';
  servicio_clinico?: string;
}

interface InventarioItem {
  id: number;
  bodega_id: number;
  dispositivo_id: number;
  cantidad_actual: number;
  fecha_vencimiento: string | null;
  lote: string | null;
  estado: 'DISPONIBLE' | 'POR_VENCER' | 'STOCK_CRITICO' | 'CUARENTENA_ISP' | 'VENCIDO';
  bodega: {
    id: number;
    nombre: string;
    tipo: string;
    codigo_deis_unidad?: string;
  };
  dispositivo: {
    id: number;
    codigo_gs1: string;
    codigo_deis?: string;
    nombre: string;
    categoria: string;
    stock_minimo: number;
  };
}

interface PasoTrayecto {
  paso: number;
  id_movimiento: number;
  tipo_movimiento: string;
  titulo_etapa: string;
  ubicacion: string;
  cantidad: number;
  lote: string | null;
  fecha_hora: string;
  responsable: {
    nombre: string;
    rut: string;
    rol: string;
    servicio_clinico?: string;
  };
  paciente: {
    rut_paciente: string;
    episodio_clinico?: string;
  } | null;
  observacion?: string;
}

interface TrayectoResponse {
  insumo: {
    id: number;
    codigo_deis?: string;
    codigo_gs1: string;
    nombre: string;
    categoria: string;
    stock_minimo: number;
  };
  total_etapas: number;
  trayecto: PasoTrayecto[];
}

export const TrazabilidadClinica: React.FC<{
  usuario: UsuarioSesion;
  token: string;
}> = ({ usuario, token }) => {
  const [inventarios, setInventarios] = useState<InventarioItem[]>([]);
  const [cargando, setCargando] = useState(true);

  // Filtros interactivos
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');

  // Selección para ver flujo gráfico y registrar salida a paciente
  const [itemActivo, setItemActivo] = useState<InventarioItem | null>(null);
  const [trayectoData, setTrayectoData] = useState<TrayectoResponse | null>(null);
  const [cargandoTrayecto, setCargandoTrayecto] = useState(false);

  // Formulario de salida a paciente
  const [rutPaciente, setRutPaciente] = useState('');
  const [episodioClinico, setEpisodioClinico] = useState('');
  const [cantidadSalida, setCantidadSalida] = useState(1);
  const [guardando, setGuardando] = useState(false);

  const headersAuth = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 1. Cargar inventario real desde tu API NestJS
  const cargarInventario = async () => {
    try {
      setCargando(true);
      const res = await fetch(`${API_URL}/inventario`, { headers: headersAuth });
      const data = await res.json();
      setInventarios(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error cargando inventario:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarInventario();
  }, []);

  // 2. Consultar el trayecto gráfico completo desde /movimientos/trayecto/:dispositivoId
  const verTrayectoInsumo = async (item: InventarioItem) => {
    setItemActivo(item);
    setTrayectoData(null);
    setCargandoTrayecto(true);
    try {
      const queryLote = item.lote ? `?lote=${encodeURIComponent(item.lote)}` : '';
      const res = await fetch(
        `${API_URL}/movimientos/trayecto/${item.dispositivo_id}${queryLote}`,
        { headers: headersAuth },
      );
      const data = await res.json();
      setTrayectoData(data);
    } catch (error) {
      console.error('Error obteniendo trayecto:', error);
    } finally {
      setCargandoTrayecto(false);
    }
  };

  // 3. Registrar SALIDA_PACIENTE conectada a POST /movimientos
  const handleSalidaPaciente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemActivo || !rutPaciente.trim()) return;

    try {
      setGuardando(true);
      const res = await fetch(`${API_URL}/movimientos`, {
        method: 'POST',
        headers: headersAuth,
        body: JSON.stringify({
          usuario_id: usuario.id,
          dispositivo_id: itemActivo.dispositivo_id,
          bodega_origen_id: itemActivo.bodega_id,
          tipo_movimiento: 'SALIDA_PACIENTE',
          cantidad: Number(cantidadSalida),
          lote: itemActivo.lote,
          rut_paciente: rutPaciente.trim(),
          episodio_clinico: episodioClinico.trim() || usuario.servicio_clinico || 'Atención Clínica',
          observacion: `Consumo clínico registrado en ${itemActivo.bodega.nombre}`,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'No se pudo registrar la salida');
        return;
      }

      setRutPaciente('');
      setEpisodioClinico('');
      setCantidadSalida(1);
      await cargarInventario();
      await verTrayectoInsumo(itemActivo);
    } finally {
      setGuardando(false);
    }
  };

  const getBadgeEstado = (estado: string) => {
    switch (estado) {
      case 'DISPONIBLE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'POR_VENCER':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'STOCK_CRITICO':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'CUARENTENA_ISP':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'VENCIDO':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  const categoriasUnicas = Array.from(
    new Set(inventarios.map((i) => i.dispositivo.categoria)),
  );

  const inventariosFiltrados = inventarios.filter((item) => {
    const texto = busqueda.toLowerCase();
    const coincideTexto =
      item.dispositivo.nombre.toLowerCase().includes(texto) ||
      (item.dispositivo.codigo_deis || '').toLowerCase().includes(texto) ||
      item.dispositivo.codigo_gs1.toLowerCase().includes(texto) ||
      (item.lote || '').toLowerCase().includes(texto);

    const coincideEstado =
      filtroEstado === 'TODOS' || item.estado === filtroEstado;
    const coincideCategoria =
      filtroCategoria === 'TODAS' || item.dispositivo.categoria === filtroCategoria;

    return coincideTexto && coincideEstado && coincideCategoria;
  });

  return (
    <div className="max-w-7xl mx-auto p-4 space-y-6">
      {/* 1. PERFIL DE INGRESO ACOTADO */}
      <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap justify-between items-center gap-4 shadow">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded bg-sky-600">
              Perfil: {usuario.rol}
            </span>
            {usuario.servicio_clinico && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-700 text-sky-200">
                Unidad: {usuario.servicio_clinico}
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold mt-1">
            Control y Trazabilidad de Insumos Clínicos (DEIS / GS1)
          </h1>
        </div>
        <div className="text-sm text-right text-slate-300">
          <div>
            Usuario: <strong className="text-white">{usuario.nombre}</strong>
          </div>
          <div>RUT: {usuario.rut}</div>
        </div>
      </div>

      {/* ACCESOS RÁPIDOS ACOTADOS PARA PERFIL CLÍNICO */}
      {usuario.rol === 'CLINICO' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => setFiltroEstado('TODOS')}
            className="p-3.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-left transition"
          >
            <div className="font-bold text-sky-950 text-sm">
              1. Registrar Salida a Paciente
            </div>
            <div className="text-xs text-sky-700 mt-0.5">
              Seleccione un insumo de la tabla para vincular RUT paciente
            </div>
          </button>
          <button
            onClick={() => setFiltroEstado('POR_VENCER')}
            className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-left transition"
          >
            <div className="font-bold text-amber-950 text-sm">
              2. Revisar Próximos a Vencer
            </div>
            <div className="text-xs text-amber-700 mt-0.5">
              Priorizar uso FEFO en Pabellón / UCI
            </div>
          </button>
          <button
            onClick={() => setFiltroEstado('STOCK_CRITICO')}
            className="p-3.5 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-left transition"
          >
            <div className="font-bold text-orange-950 text-sm">
              3. Alertas Stock Crítico
            </div>
            <div className="text-xs text-orange-700 mt-0.5">
              Insumos bajo el mínimo de seguridad clínica
            </div>
          </button>
        </div>
      )}

      {/* 2. INVENTARIO INTERACTIVO (DEIS, CATEGORÍA Y ESTADO) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-4">
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <input
            type="text"
            placeholder="Buscar por Cód. DEIS, GS1, Lote o Nombre..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-full md:w-80"
          />

          <div className="flex flex-wrap gap-2">
            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="TODAS">Todas las Categorías</option>
              {categoriasUnicas.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="TODOS">Todos los Estados</option>
              <option value="DISPONIBLE">Disponible</option>
              <option value="POR_VENCER">Por Vencer</option>
              <option value="STOCK_CRITICO">Stock Crítico</option>
              <option value="CUARENTENA_ISP">Cuarentena ISP</option>
              <option value="VENCIDO">Vencido</option>
            </select>
          </div>
        </div>

        {cargando ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            Cargando inventario institucional...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b">
                  <th className="p-2.5">Cód. DEIS / GS1</th>
                  <th className="p-2.5">Insumo / Dispositivo</th>
                  <th className="p-2.5">Categoría</th>
                  <th className="p-2.5">Ubicación</th>
                  <th className="p-2.5">Lote / Vencimiento</th>
                  <th className="p-2.5">Stock</th>
                  <th className="p-2.5">Estado</th>
                  <th className="p-2.5">Trayecto</th>
                </tr>
              </thead>
              <tbody>
                {inventariosFiltrados.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => verTrayectoInsumo(item)}
                    className={`border-b cursor-pointer transition ${
                      itemActivo?.id === item.id
                        ? 'bg-sky-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2.5 font-mono text-xs">
                      <div className="font-bold text-sky-900">
                        {item.dispositivo.codigo_deis || 'SIN-DEIS'}
                      </div>
                      <div className="text-slate-500">
                        {item.dispositivo.codigo_gs1}
                      </div>
                    </td>
                    <td className="p-2.5 font-medium text-slate-900">
                      {item.dispositivo.nombre}
                    </td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                        {item.dispositivo.categoria}
                      </span>
                    </td>
                    <td className="p-2.5 text-xs text-slate-700">
                      {item.bodega.nombre}
                    </td>
                    <td className="p-2.5 text-xs">
                      <div>
                        Lote: <strong>{item.lote || 'N/A'}</strong>
                      </div>
                      <div className="text-slate-500">
                        {item.fecha_vencimiento
                          ? new Date(item.fecha_vencimiento).toLocaleDateString('es-CL')
                          : 'Sin vencimiento'}
                      </div>
                    </td>
                    <td className="p-2.5 font-bold">{item.cantidad_actual}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${getBadgeEstado(
                          item.estado,
                        )}`}
                      >
                        {item.estado.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <button className="text-sky-700 font-semibold text-xs underline">
                        Ver Flujo →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. FLUJO GRÁFICO DEL TRAYECTO DEL INSUMO Y SALIDA A PACIENTE */}
      {itemActivo && (
        <div className="bg-white border-2 border-sky-600 rounded-xl p-5 shadow-md space-y-5">
          <div className="flex justify-between items-start border-b pb-3">
            <div>
              <div className="flex gap-2 items-center">
                <span className="text-xs font-mono bg-sky-100 text-sky-900 px-2 py-0.5 rounded font-bold">
                  DEIS: {itemActivo.dispositivo.codigo_deis || 'N/A'}
                </span>
                <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                  Lote: {itemActivo.lote || 'General'}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-1">
                Trayecto Gráfico: {itemActivo.dispositivo.nombre}
              </h2>
            </div>
            <button
              onClick={() => setItemActivo(null)}
              className="text-slate-400 hover:text-slate-700 font-bold text-sm"
            >
              ✕ Cerrar
            </button>
          </div>

          {cargandoTrayecto ? (
            <div className="text-sm text-slate-500 py-4">
              Reconstruyendo trazabilidad desde bodega hasta paciente...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {trayectoData?.trayecto && trayectoData.trayecto.length > 0 ? (
                trayectoData.trayecto.map((etapa) => (
                  <div
                    key={etapa.id_movimiento}
                    className={`p-4 rounded-xl border-2 relative ${
                      etapa.tipo_movimiento === 'SALIDA_PACIENTE'
                        ? 'bg-emerald-50 border-emerald-500'
                        : 'bg-slate-50 border-sky-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold uppercase text-sky-800">
                        Paso {etapa.paso}: {etapa.titulo_etapa}
                      </span>
                      <span className="text-xs font-bold bg-white px-2 py-0.5 rounded border">
                        {etapa.cantidad} un.
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 text-sm mt-1.5">
                      {etapa.ubicacion}
                    </div>
                    <div className="text-xs text-slate-600 mt-2">
                      Funcionario: {etapa.responsable.nombre} ({etapa.responsable.rut})
                    </div>
                    {etapa.paciente && (
                      <div className="mt-2 bg-emerald-200 text-emerald-950 text-xs font-bold px-2.5 py-1 rounded">
                        Paciente RUT: {etapa.paciente.rut_paciente}
                        {etapa.paciente.episodio_clinico &&
                          ` • ${etapa.paciente.episodio_clinico}`}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400 mt-2">
                      {new Date(etapa.fecha_hora).toLocaleString('es-CL')}
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-3 text-sm text-slate-500">
                  Aún no hay movimientos históricos registrados para este lote.
                </div>
              )}
            </div>
          )}

          {/* FORMULARIO DE SALIDA CLÍNICA HACIA PACIENTE */}
          <form
            onSubmit={handleSalidaPaciente}
            className="bg-slate-100 p-4 rounded-xl flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                RUT del Paciente *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: 14.567.890-2"
                value={rutPaciente}
                onChange={(e) => setRutPaciente(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pabellón / Box / Episodio Clínico
              </label>
              <input
                type="text"
                placeholder="Ej: Pabellón 3 / Cama UCI 2"
                value={episodioClinico}
                onChange={(e) => setEpisodioClinico(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Cantidad
              </label>
              <input
                type="number"
                min={1}
                max={itemActivo.cantidad_actual}
                value={cantidadSalida}
                onChange={(e) => setCantidadSalida(Number(e.target.value))}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-20 bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={guardando || itemActivo.cantidad_actual <= 0}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white font-semibold px-4 py-1.5 rounded-lg text-sm transition"
            >
              {guardando ? 'Registrando...' : '✓ Registrar Salida a Paciente'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};