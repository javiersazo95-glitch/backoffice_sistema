import { useState } from 'react';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { getBuyers } from '@/api/buyers';
import { resolveProfileImageUrl } from '@/api/client';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import MetricCard from '@/components/shared/MetricCard';
import Badge from '@/components/shared/Badge';
import EtiquetaPlan from '@/components/shared/EtiquetaPlan';
import UiIcon from '@/components/shared/UiIcon';
import Pagination from '@/components/shared/Pagination';
import { CardAvatar, EmptyState, FilterSheet, FilterTrigger, RecordCard, RecordList } from '@/components/mobile';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useIsMobile } from '@/hooks/useIsMobile';
import { countActiveFilters } from '@/utils/filters';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { abrirFichaComprador } from '@/utils/fichas';
import type { BuyerFilter, BuyerSummary } from '@/types/buyer';
import { BUYER_STATUS_OPTIONS, buyerBadge } from './status';

const nombreDe = (b: BuyerSummary) => b.nombre?.trim() || b.email;
const fotoDe = (b: BuyerSummary) => (b.userProfileUrl ? resolveProfileImageUrl(b.userProfileUrl) : null);

/** El servidor pagina, así que cada total se pide aparte (una fila basta para saber cuántas hay). */
const TOTALES: BuyerFilter[] = [{}, { plan: 'CON_PLAN' }, { plan: 'CANCELADO' }, { estado: 'SUSPENDIDA' }];

function EstadoCuenta({ buyer }: { buyer: BuyerSummary }) {
  return (
    <span className="insignias-cuenta">
      <Badge {...buyerBadge(buyer.estado)} />
      {buyer.bloqueada && <Badge text="Bloqueada por intentos" variant="red" />}
    </span>
  );
}

/** Listado de compradores: se busca, filtra y pagina en el servidor. */
export default function BuyersView() {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState('');
  const [plan, setPlan] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [sheetOpen, setSheetOpen] = useState(false);
  const q = useDebouncedValue(search.trim());

  const filtro: BuyerFilter = {
    search: q || undefined, estado: estado || undefined, plan: plan || undefined,
    startDate: startDate || undefined, endDate: endDate || undefined, page, size,
  };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['buyers', 'lista', filtro],
    queryFn: () => getBuyers(filtro),
    placeholderData: keepPreviousData,
  });
  const totales = useQueries({
    queries: TOTALES.map((f) => ({
      queryKey: ['buyers', 'total', f],
      queryFn: async () => (await getBuyers({ ...f, page: 0, size: 1 })).totalElements,
      staleTime: 60_000,
    })),
  }).map((consulta) => consulta.data ?? '—');

  const buyers = data?.content ?? [];
  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(0);
  };
  const activeFilters = countActiveFilters({ startDate, endDate, estado, plan });

  const estadoSelect = (
    <select className="select" value={estado} onChange={(e) => update(setEstado)(e.target.value)} aria-label="Estado de la cuenta">
      <option value="">Todas las cuentas</option>
      {BUYER_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
  const planSelect = (
    <select className="select" value={plan} onChange={(e) => update(setPlan)(e.target.value)} aria-label="Plan del comprador">
      <option value="">Todos los planes</option>
      <option value="CON_PLAN">Con plan</option>
      <option value="GRATIS">Gratis</option>
      <option value="CANCELADO">Cancelados</option>
    </select>
  );

  return (
    <>
      {isError && <QueryErrorNotice error={error} what="los compradores" onRetry={refetch} />}

      <section className="metric-grid compact seller-metric-grid">
        <MetricCard label="Compradores" value={totales[0] ?? '—'} tone="blue" iconName="users" description="Cuentas de comprador registradas." />
        <MetricCard label="Con plan" value={totales[1] ?? '—'} tone="green" iconName="crown" description="Tienen un plan pagado o en sus días gratis." />
        <MetricCard label="Cancelaron su plan" value={totales[2] ?? '—'} tone="amber" iconName="clock" description="Aún lo usan o ya pasaron al Gratis." />
        <MetricCard label="Suspendidos" value={totales[3] ?? '—'} tone="red" iconName="shieldX" description="No pueden comprar ni cotizar." />
      </section>

      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header"><h2>Listado de compradores</h2></div>

          {isMobile ? (
            <>
              <div className="mb-filter-row">
                <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                  placeholder="Buscar nombre, correo…" aria-label="Buscar compradores" />
                <FilterTrigger count={activeFilters} onClick={() => setSheetOpen(true)} />
              </div>
              <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtrar compradores" activeCount={activeFilters}
                onClear={() => { setStartDate(''); setEndDate(''); setEstado(''); setPlan(''); setPage(0); }}>
                <label>Desde<input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} /></label>
                <label>Hasta<input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} /></label>
                <label>Estado{estadoSelect}</label>
                <label>Plan{planSelect}</label>
              </FilterSheet>
            </>
          ) : (
            <div className="seller-filter-bar seller-filter-bar--plan">
              <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                placeholder="Buscar por nombre, correo o teléfono..." aria-label="Buscar compradores" />
              <label className="seller-filter-date-label">
                <span>Desde</span>
                <input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} aria-label="Ingreso desde" />
              </label>
              <label className="seller-filter-date-label">
                <span>Hasta</span>
                <input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} aria-label="Ingreso hasta" />
              </label>
              {estadoSelect}
              {planSelect}
            </div>
          )}

          <div style={isPlaceholderData ? { opacity: 0.6 } : undefined} aria-busy={isPlaceholderData}>
            {isLoading ? (
              <div className="panel-body">Cargando compradores...</div>
            ) : isError && !data ? null : isMobile ? (
              <RecordList ariaLabel="Listado de compradores"
                empty={<EmptyState icon="users" title="Sin compradores" description="No hay compradores que coincidan con la búsqueda." />}>
                {buyers.map((b) => (
                  <RecordCard
                    key={b.id}
                    leading={<CardAvatar src={fotoDe(b)} name={nombreDe(b)} />}
                    title={nombreDe(b)}
                    subtitle={b.email}
                    badge={<EstadoCuenta buyer={b} />}
                    badgePlacement={b.bloqueada ? 'below' : 'aside'}
                    meta={[
                      ...(b.plan ? [{ label: 'Plan', value: <EtiquetaPlan plan={b.plan} />, wide: true }] : []),
                      { label: 'Pedidos', value: b.pedidos },
                      { label: 'Gasto', value: formatCurrency(b.gasto) },
                      { label: 'Última compra', value: b.ultimaCompra ? formatDate(b.ultimaCompra) : 'Aún no compra' },
                      { label: 'Ingreso', value: b.createdAt ? formatDate(b.createdAt) : 'Sin fecha' },
                      { label: 'Reportes', value: b.reportes },
                      { label: 'Mediaciones', value: b.mediaciones },
                    ]}
                    onPress={() => abrirFichaComprador(b.id)}
                    ariaLabel={`Comprador ${nombreDe(b)}`}
                    actions={(
                      <>
                        <button type="button" className="mb-action" onClick={() => abrirFichaComprador(b.id)}><UiIcon name="users" />Ficha</button>
                        <button type="button" className="mb-action" onClick={() => abrirFichaComprador(b.id, 'compras')}><UiIcon name="cart" />Compras</button>
                      </>
                    )}
                  />
                ))}
              </RecordList>
            ) : (
              <div className="table-wrap">
                <table className="workshop-table compradores-table">
                  <thead>
                    <tr>
                      <th>Comprador</th><th>Plan</th><th>Estado</th><th>Pedidos</th><th>Gasto</th><th>Última compra</th>
                      <th>Reportes</th><th>Mediaciones</th><th>Ingreso</th><th className="col-actions">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buyers.length ? buyers.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <span className="seller-cell">
                            <span className="seller-logo logo-blue">
                              {fotoDe(b) ? <img src={fotoDe(b) ?? undefined} alt="" /> : nombreDe(b).substring(0, 2).toUpperCase()}
                            </span>
                            <span>
                              <strong>{nombreDe(b)}</strong>
                              <span className="row-sub" style={{ display: 'block' }}>{b.email}</span>
                            </span>
                          </span>
                        </td>
                        <td><EtiquetaPlan plan={b.plan} /></td>
                        <td><EstadoCuenta buyer={b} /></td>
                        <td>{b.pedidos}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatCurrency(b.gasto)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{b.ultimaCompra ? formatDate(b.ultimaCompra) : '—'}</td>
                        <td>{b.reportes}</td>
                        <td>{b.mediaciones}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{b.createdAt ? formatDate(b.createdAt) : 'Sin fecha'}</td>
                        <td className="col-actions">
                          <div className="seller-actions" aria-label={`Acciones de ${nombreDe(b)}`}>
                            <button className="row-action" type="button" onClick={() => abrirFichaComprador(b.id)} aria-label="Ver ficha del comprador" title="Ver ficha del comprador">
                              <UiIcon name="users" />
                            </button>
                            <button className="row-action" type="button" onClick={() => abrirFichaComprador(b.id, 'compras')} aria-label="Ver sus compras" title="Ver sus compras">
                              <UiIcon name="cart" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={10}><span className="row-sub">No hay compradores que coincidan con la búsqueda.</span></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {data && data.totalElements > 0 && (
            <Pagination currentPage={data.currentPage} totalPages={data.totalPages} totalItems={data.totalElements} pageSize={data.pageSize}
              onPageChange={setPage} onPageSizeChange={(n) => { setSize(n); setPage(0); }} />
          )}
        </article>
      </section>
    </>
  );
}
