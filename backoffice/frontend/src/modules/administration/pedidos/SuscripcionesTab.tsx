import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getSuscripciones, type Suscripcion } from '@/api/pedidosCuenta';
import { mensajeDeError } from '@/api/client';
import MetricCard from '@/components/shared/MetricCard';
import UiIcon from '@/components/shared/UiIcon';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useIsMobile';
import RedesYPauta from '@/components/planes/RedesYPauta';
import { formatDate, formatMoney, normalizeText } from '../utils';

/** Estado de la suscripción como lo lee contabilidad, con su color. */
const ESTADO: Record<Suscripcion['estado'], [string, string]> = {
  PENDIENTE: ['Por activar', 'tone-gray'],
  PRUEBA: ['Sin mensualidad', 'tone-blue'],
  ACTIVA: ['Al día', 'tone-green'],
  IMPAGA: ['Pago pendiente', 'tone-red'],
  PAUSADA: ['En pausa', 'tone-amber'],
  CANCELADA: ['De baja', 'tone-gray'],
};

const fecha = (valor: string | null) => (valor ? formatDate(valor) : '—');
const pesos = (valor: number | null) => (valor == null ? '—' : formatMoney(valor));

const QUIEN: Record<Suscripcion['perfil'], string> = { TIENDA: 'Tienda', TALLER: 'Taller', GARAGE: 'Garage', AUTOMOTORA: 'Automotora' };
const contar = (lista: Suscripcion[], perfil: Suscripcion['perfil']) => lista.filter((s) => s.perfil === perfil).length;

/**
 * Tab «Suscripciones» de Pedidos: cada tienda, taller, automotora y persona con plan, lo que paga y lo que lleva pagado. Las acciones
 * (plazo, meses extra) siguen en la ficha de cada uno; aquí se sigue el negocio y lo que falta facturar.
 */
export default function SuscripcionesTab({ onBoletas }: { onBoletas: () => void }) {
  const isMobile = useIsMobile();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['admin-suscripciones'], queryFn: getSuscripciones });
  const [query, setQuery] = useState('');
  const [perfil, setPerfil] = useState<'todos' | Suscripcion['perfil']>('todos');
  const [estado, setEstado] = useState<'vigentes' | 'todas' | Suscripcion['estado']>('vigentes');

  const filas = useMemo(() => {
    const term = normalizeText(query);
    return (data ?? []).filter((s) => {
      if (perfil !== 'todos' && s.perfil !== perfil) return false;
      if (estado === 'vigentes' && (s.estado === 'CANCELADA' || s.estado === 'PENDIENTE')) return false;
      if (estado !== 'vigentes' && estado !== 'todas' && s.estado !== estado) return false;
      return !term || normalizeText(`${s.nombre ?? ''} ${s.email ?? ''} ${s.planNombre ?? ''}`).includes(term);
    });
  }, [data, query, perfil, estado]);

  const metricas = useMemo(() => {
    const todas = data ?? [];
    const vigentes = todas.filter((s) => s.estado === 'ACTIVA' || s.estado === 'PRUEBA' || s.estado === 'IMPAGA');
    return {
      vigentes: vigentes.length,
      porPerfil: `${contar(vigentes, 'TIENDA')} tiendas · ${contar(vigentes, 'TALLER')} talleres · ${contar(vigentes, 'AUTOMOTORA')} automotoras · ${contar(vigentes, 'GARAGE')} Garage`,
      // Lo que entra al mes con las que ya pagan mensualidad.
      mensual: todas.filter((s) => s.estado === 'ACTIVA').reduce((suma, s) => suma + (s.mensualidad ?? 0), 0),
      enPrueba: todas.filter((s) => s.estado === 'PRUEBA').length,
      conDeuda: todas.filter((s) => s.estado === 'IMPAGA').length,
      pagado: todas.reduce((suma, s) => suma + s.totalPagado, 0),
      porFacturar: todas.reduce((suma, s) => suma + s.porFacturar, 0),
      montoPorFacturar: todas.reduce((suma, s) => suma + s.montoPorFacturar, 0),
    };
  }, [data]);

  if (isError) {
    return (
      <div className="notice notice-error" role="alert">
        <p><UiIcon name="alert" /> No se pudieron cargar las suscripciones: {mensajeDeError(error)}</p>
        <button type="button" className="ghost-button" onClick={() => void refetch()}>Reintentar</button>
      </div>
    );
  }

  const estadoPill = (s: Suscripcion) => <span className={`status-pill ${ESTADO[s.estado][1]}`}>{ESTADO[s.estado][0]}</span>;
  const facturaPill = (s: Suscripcion) => (s.porFacturar > 0
    ? <span className="status-pill tone-red">{s.porFacturar} sin boleta</span>
    : <span className="status-pill tone-green">Al día</span>);

  return (
    <>
      <div className="metric-grid compact">
        <MetricCard label="Suscripciones vigentes" value={metricas.vigentes} tone="blue" iconName="users"
          description={metricas.porPerfil} />
        <MetricCard label="Mensualidad al mes" value={formatMoney(metricas.mensual)} tone="green" iconName="wallet"
          description={`${metricas.enPrueba} en periodo sin mensualidad · ${metricas.conDeuda} con deuda`} />
        <MetricCard label="Total pagado" value={formatMoney(metricas.pagado)} tone="violet" iconName="receipt"
          description="Inscripción, implementación y mensualidades, IVA incluido" />
        <MetricCard label="Cobros sin boleta" value={metricas.porFacturar} tone={metricas.porFacturar ? 'red' : 'green'} iconName="document"
          description={metricas.porFacturar ? `${formatMoney(metricas.montoPorFacturar)} por emitir` : 'Todo emitido'} />
      </div>

      <section className="table-shell">
        <div className="table-toolbar">
          <input className="input" type="search" placeholder="Buscar por nombre, correo o plan..." value={query}
            onChange={(e) => setQuery(e.target.value)} />
          <select className="select" value={perfil} onChange={(e) => setPerfil(e.target.value as typeof perfil)} aria-label="Perfil">
            <option value="todos">Todos los perfiles</option>
            <option value="TIENDA">Solo tiendas</option>
            <option value="TALLER">Solo talleres</option>
            <option value="AUTOMOTORA">Solo automotoras</option>
            <option value="GARAGE">Solo Garage</option>
          </select>
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)} aria-label="Estado">
            <option value="vigentes">Vigentes</option>
            <option value="todas">Todas</option>
            {(Object.keys(ESTADO) as Suscripcion['estado'][]).map((e) => <option key={e} value={e}>{ESTADO[e][0]}</option>)}
          </select>
        </div>
        {isMobile ? (
          <RecordList ariaLabel="Suscripciones" loading={isLoading}
            empty={<EmptyState icon="users" title="Sin suscripciones" description="No hay suscripciones con estos filtros." />}>
            {filas.map((s) => (
              <RecordCard key={`${s.perfil}-${s.id}`} title={s.nombre ?? 'Sin nombre'}
                subtitle={`${QUIEN[s.perfil]} · ${s.planNombre ?? 'Sin plan'}`}
                badge={<>{estadoPill(s)}{facturaPill(s)}</>} tone={s.estado === 'IMPAGA' ? 'danger' : s.porFacturar ? 'warning' : 'default'}
                meta={[
                  { label: 'Mensualidad', value: pesos(s.mensualidad) },
                  { label: 'Inscripción', value: pesos(s.inscripcion) },
                  { label: 'Pagado', value: `${formatMoney(s.totalPagado)} (${s.cobrosPagados})` },
                  { label: 'Primer cobro', value: fecha(s.primerCobro) },
                  { label: 'Correo', value: s.email ?? '—', wide: true },
                ]} />
            ))}
          </RecordList>
        ) : (
          <table className="wide-table">
            <thead>
              <tr>
                <th>Quién</th><th>Plan</th><th>Estado</th><th>Inscripción</th><th>Mensualidad</th><th>Activada</th>
                <th>Primer cobro</th><th>Tarjeta</th><th>Pagado</th><th>Último pago</th><th>Boletas</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={11}><div className="empty-state">Cargando suscripciones…</div></td></tr>
              ) : filas.length ? filas.map((s) => (
                <tr key={`${s.perfil}-${s.id}`}>
                  <td>
                    <strong>{s.nombre ?? 'Sin nombre'}</strong>
                    <small style={{ display: 'block', color: '#64748b' }}>{QUIEN[s.perfil]} · {s.email ?? 'sin correo'}</small>
                  </td>
                  <td>
                    {s.planNombre ?? '—'}
                    {s.dentroCupo ? <small style={{ display: 'block', color: '#64748b' }}>{s.perfil === 'AUTOMOTORA' ? 'Mitad de precio al inicio' : 'Con meses gratis'}</small> : null}
                    {s.descuentoHasta ? <small style={{ display: 'block', color: '#64748b' }}>Descuento hasta {fecha(s.descuentoHasta)}</small> : null}
                  </td>
                  <td>
                    {estadoPill(s)}
                    {s.bajaSolicitadaAt ? <small style={{ display: 'block', color: '#b45309' }} title={s.bajaMotivo ?? undefined}>Pidió la baja {fecha(s.bajaSolicitadaAt)}</small> : null}
                  </td>
                  <td>{pesos(s.inscripcion)}</td>
                  <td>{pesos(s.mensualidad)}</td>
                  <td>{fecha(s.activadaAt)}</td>
                  <td>{fecha(s.primerCobro)}</td>
                  <td>{s.tarjeta ?? '—'}</td>
                  <td className="value-cell">{formatMoney(s.totalPagado)}<small style={{ display: 'block', color: '#64748b' }}>{s.cobrosPagados} {s.cobrosPagados === 1 ? 'cobro' : 'cobros'}</small></td>
                  <td>{fecha(s.ultimoPago)}</td>
                  <td>
                    {s.porFacturar > 0 ? (
                      <button type="button" className="status-pill tone-red" style={{ border: 0, cursor: 'pointer' }} onClick={onBoletas}
                        title="Abrir boletas pendientes">
                        {s.porFacturar} sin boleta · {formatMoney(s.montoPorFacturar)}
                      </button>
                    ) : facturaPill(s)}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={11}><div className="empty-state">No hay suscripciones con estos filtros.</div></td></tr>
              )}
            </tbody>
          </table>
        )}
        <div className="table-footer compact-footer"><span>{filas.length} suscripciones mostradas</span></div>
      </section>

      {/* Lo que cada plan incluye en redes y pauta este mes (antes en el menú Planes). */}
      <RedesYPauta />
    </>
  );
}
