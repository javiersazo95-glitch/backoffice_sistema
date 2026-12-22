import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ETIQUETA_PERFIL, getComprasExtra, getUrlDocumentoExtra, type CompraExtra, type PerfilCuenta } from '@/api/pedidosCuenta';
import { mensajeDeError } from '@/api/client';
import MetricCard from '@/components/shared/MetricCard';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useIsMobile';
import { formatDate, formatDateTimeLocal, formatMoney, normalizeText } from '../utils';

/** Pasillos de la Tiendita, como los ve el usuario. */
const CATEGORIA: Record<string, string> = {
  resumen: 'Pack',
  perfil: 'Destacar perfil',
  repuesto: 'Destacar repuesto',
  reels: 'Reel',
  prioridad: 'Prioridad',
  extras: 'Cupo extra',
};

const ESTADO: Record<string, [string, string]> = {
  PAGADO: ['Pagado', 'tone-green'],
  PENDIENTE: ['Pendiente de pago', 'tone-amber'],
  RECHAZADO: ['Rechazado', 'tone-red'],
  ANULADO: ['Anulado', 'tone-gray'],
};

const estadoDe = (estado: string) => ESTADO[estado] ?? [estado, 'tone-gray'];

const USO: Record<string, string> = { REPUESTO: 'Repuesto', ENCARGO: 'Encargo', FALLA: 'Falla' };
/** «Repuesto: Pastillas Bosch», o null si todavía no elige dónde usarlo. */
const usadoEn = (c: CompraExtra) => (c.usadoEn ? `${USO[c.usadoEn.split(':')[0] ?? ''] ?? 'Usado en'}: ${c.usadoDetalle ?? `#${c.usadoEn.split(':')[1]}`}` : null);

async function verDocumento(id: number) {
  try {
    window.open(await getUrlDocumentoExtra(id), '_blank', 'noopener');
  } catch (error) {
    showToast(mensajeDeError(error, 'No se pudo abrir el documento'));
  }
}

/**
 * Tab «Extras» de Pedidos: lo que cada perfil compró en la Tiendita RepuesTop (destacados, reels, prioridad y cupos).
 * La boleta o factura se emite junto con lo demás que ese perfil tenga pendiente, desde «Boletas pendientes».
 */
export default function ExtrasTab({ onBoletas }: { onBoletas: () => void }) {
  const isMobile = useIsMobile();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['admin-compras-extra'], queryFn: getComprasExtra });
  const [query, setQuery] = useState('');
  const [perfil, setPerfil] = useState<'todos' | PerfilCuenta>('todos');
  const [doc, setDoc] = useState<'todas' | 'sin' | 'con'>('todas');
  // Un pago que quedó a medias en Flow no es una venta: por defecto se ven las pagadas.
  const [estado, setEstado] = useState<'pagadas' | 'todas'>('pagadas');

  const sinDocumento = useMemo(() => (data ?? []).filter((c) => c.porFacturar).length, [data]);
  const filas = useMemo(() => {
    const term = normalizeText(query);
    return (data ?? []).filter((c) => {
      if (perfil !== 'todos' && c.perfil !== perfil) return false;
      if (estado === 'pagadas' && c.estado !== 'PAGADO') return false;
      if (doc === 'sin' && !c.porFacturar) return false;
      if (doc === 'con' && !c.documentoFolio) return false;
      return !term || normalizeText(`${c.codigo} ${c.nombre ?? ''} ${c.email ?? ''} ${c.extraNombre}`).includes(term);
    });
  }, [data, query, perfil, doc, estado]);

  const metricas = useMemo(() => {
    const pagadas = (data ?? []).filter((c) => c.estado === 'PAGADO');
    const monto = pagadas.reduce((suma, c) => suma + c.monto, 0);
    const pasarela = pagadas.reduce((suma, c) => suma + (c.costoPasarela ?? 0), 0);
    const perfiles = new Set(pagadas.map((c) => `${c.perfil}-${c.duenoId}`)).size;
    return { cantidad: pagadas.length, monto, pasarela, perfiles };
  }, [data]);

  if (isError) {
    return (
      <div className="notice notice-error" role="alert">
        <p><UiIcon name="alert" /> No se pudieron cargar las compras de extras: {mensajeDeError(error)}</p>
        <button type="button" className="ghost-button" onClick={() => void refetch()}>Reintentar</button>
      </div>
    );
  }

  const documento = (c: CompraExtra) => (c.documentoFolio
    ? <span className="status-pill tone-green">{c.documentoTipo === 'FACTURA' ? 'Factura' : 'Boleta'} · {c.documentoFolio}</span>
    : c.porFacturar ? <span className="status-pill tone-red">{c.documentoSolicitado === 'FACTURA' ? 'Pidió factura' : 'Pendiente'}</span> : <span className="status-pill tone-gray">—</span>);
  const vigencia = (c: CompraExtra) => (c.vigenciaDesde && c.vigenciaHasta
    ? `${formatDate(c.vigenciaDesde)} al ${formatDate(c.vigenciaHasta)}` : c.periodo ?? '—');
  const vacio = data?.length
    ? 'No hay compras de extras con estos filtros.'
    : 'Todavía no hay compras en la Tiendita. Cuando un perfil compre un destacado, un reel o un cupo, aparece aquí.';

  return (
    <>
      <div className="metric-grid compact">
        <MetricCard label="Extras vendidos" value={metricas.cantidad} tone="amber" iconName="upload"
          description={`${metricas.perfiles} ${metricas.perfiles === 1 ? 'perfil compró' : 'perfiles compraron'}`} />
        <MetricCard label="Monto acumulado" value={formatMoney(metricas.monto)} tone="blue" iconName="wallet"
          description="Total pagado en la Tiendita, IVA incluido" />
        <MetricCard label="Comisión pasarela" value={formatMoney(metricas.pasarela)} tone="red" iconName="receipt"
          description="Retenido por Flow" />
        <MetricCard label="Sin boleta" value={sinDocumento} tone={sinDocumento ? 'violet' : 'green'} iconName="document"
          description={sinDocumento ? 'Emítela junto a lo demás del perfil' : 'Todo emitido'} />
      </div>

      <div className="notice"><UiIcon name="note" />Los extras se compran en la Tiendita RepuesTop. La boleta o factura se emite por perfil, junto con su plan, desde «Boletas pendientes».</div>

      <section className="table-shell">
        <div className="table-toolbar">
          <input className="input" type="search" placeholder="Buscar por código, perfil, correo o extra..." value={query}
            onChange={(e) => setQuery(e.target.value)} />
          <select className="select" value={perfil} onChange={(e) => setPerfil(e.target.value as typeof perfil)} aria-label="Perfil">
            <option value="todos">Todos los perfiles</option>
            {(Object.keys(ETIQUETA_PERFIL) as PerfilCuenta[]).map((p) => <option key={p} value={p}>{ETIQUETA_PERFIL[p]}</option>)}
          </select>
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)} aria-label="Estado del pago">
            <option value="pagadas">Solo pagadas</option>
            <option value="todas">Todas (con pendientes y rechazadas)</option>
          </select>
          <div className="module-tabs" style={{ marginLeft: 'auto' }}>
            {([['todas', 'Todas'], ['sin', `Sin documento (${sinDocumento})`], ['con', 'Con documento']] as const).map(([valor, label]) => (
              <button key={valor} type="button" className={doc === valor ? 'active' : ''} onClick={() => setDoc(valor)}>{label}</button>
            ))}
          </div>
        </div>
        {isMobile ? (
          <RecordList ariaLabel="Compras de extras" loading={isLoading}
            empty={<EmptyState icon="megaphone" title="Sin compras de extras" description={vacio} />}>
            {filas.map((c) => (
              <RecordCard key={c.id} title={c.extraNombre} subtitle={`${c.nombre ?? 'Sin nombre'} · ${ETIQUETA_PERFIL[c.perfil]}`}
                badge={<><span className={`status-pill ${estadoDe(c.estado)[1]}`}>{estadoDe(c.estado)[0]}</span>{documento(c)}</>}
                tone={c.porFacturar ? 'warning' : 'default'}
                meta={[
                  { label: 'Monto', value: formatMoney(c.monto) },
                  { label: 'Tipo', value: CATEGORIA[c.categoria] ?? c.categoria },
                  { label: 'Vigencia', value: vigencia(c) },
                  ...(usadoEn(c) ? [{ label: 'Usado en', value: usadoEn(c) ?? '', wide: true }] : []),
                  { label: 'Pagado', value: c.pagadoAt ? formatDateTimeLocal(c.pagadoAt) : '—' },
                  { label: 'Correo', value: c.email ?? '—', wide: true },
                ]}
                actions={c.porFacturar ? (
                  <button type="button" className="mb-action mb-action--primary" onClick={onBoletas}><UiIcon name="receipt" />Emitir boleta</button>
                ) : c.documentoFolio ? (
                  <button type="button" className="mb-action" onClick={() => void verDocumento(c.id)}><UiIcon name="fileCheck" />Ver documento</button>
                ) : undefined} />
            ))}
          </RecordList>
        ) : (
          <table className="wide-table">
            <thead>
              <tr>
                <th>Código</th><th>Fecha</th><th>Perfil</th><th>Extra</th><th>Tipo</th><th>Vigencia</th>
                <th>Monto</th><th>Pasarela</th><th>Método</th><th>Estado</th><th>Documento</th><th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={12}><div className="empty-state">Cargando compras…</div></td></tr>
              ) : filas.length ? filas.map((c) => (
                <tr key={c.id}>
                  <td>{c.codigo}</td>
                  <td>{formatDateTimeLocal(c.pagadoAt ?? c.createdAt)}</td>
                  <td>
                    <strong>{c.nombre ?? 'Sin nombre'}</strong>
                    <small style={{ display: 'block', color: '#64748b' }}>{ETIQUETA_PERFIL[c.perfil]} · {c.email ?? 'sin correo'}</small>
                  </td>
                  <td>
                    {c.extraNombre}{c.cantidad > 1 ? ` ×${c.cantidad}` : ''}
                    {usadoEn(c) && <small style={{ display: 'block', color: '#64748b' }}>{usadoEn(c)}</small>}
                    {c.carrito && <small style={{ display: 'block', color: '#94a3b8' }}>Carrito {c.carrito}</small>}
                  </td>
                  <td>{CATEGORIA[c.categoria] ?? c.categoria}</td>
                  <td>{vigencia(c)}</td>
                  <td className="value-cell">{formatMoney(c.monto)}</td>
                  <td>{c.costoPasarela == null ? '—' : formatMoney(c.costoPasarela)}</td>
                  <td>{c.metodoPago ?? '—'}</td>
                  <td><span className={`status-pill ${estadoDe(c.estado)[1]}`}>{estadoDe(c.estado)[0]}</span></td>
                  <td>{documento(c)}</td>
                  <td>
                    <div className="action-cell">
                      {c.documentoFolio ? (
                        <button className="action-button neutral" type="button" onClick={() => void verDocumento(c.id)} title="Ver la boleta o factura emitida">
                          <UiIcon name="fileCheck" />
                        </button>
                      ) : null}
                      {c.porFacturar ? (
                        <button className="action-button issue" type="button" onClick={onBoletas} title="Emitir la boleta con todo lo pendiente del perfil">
                          <UiIcon name="receipt" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={12}><div className="empty-state">{vacio}</div></td></tr>
              )}
            </tbody>
          </table>
        )}
        <div className="table-footer compact-footer"><span>{filas.length} registros mostrados</span></div>
      </section>
    </>
  );
}
