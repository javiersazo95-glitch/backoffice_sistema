import { useState } from 'react';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { getPurchases } from '@/api/buyers';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import MetricCard from '@/components/shared/MetricCard';
import Pagination from '@/components/shared/Pagination';
import { FilterSheet, FilterTrigger } from '@/components/mobile';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useIsMobile } from '@/hooks/useIsMobile';
import { countActiveFilters } from '@/utils/filters';
import { normalizeOrderNumber } from '@/utils/orderNumber';
import type { PurchaseFilter } from '@/types/buyer';
import PurchasesTable from './PurchasesTable';
import { ORDER_STATUS_OPTIONS } from './status';

const TOTALES: PurchaseFilter[] = [{}, { estado: 'PAGADO' }, { estado: 'EN_MEDIACION' }, { estado: 'CANCELADO' }];

/** El número se muestra «4827 1936 00» pero se guarda sin espacios. */
const textoDeBusqueda = (texto: string) => normalizeOrderNumber(texto) || (/^[\d\s]+$/.test(texto) ? texto.replace(/\s/g, '') : texto);

/** Todas las compras del sistema, las más nuevas primero. */
export default function PurchasesView() {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [sheetOpen, setSheetOpen] = useState(false);
  const q = textoDeBusqueda(useDebouncedValue(search.trim()));

  const filtro: PurchaseFilter = {
    search: q || undefined, estado: estado || undefined, startDate: startDate || undefined, endDate: endDate || undefined, page, size,
  };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['buyers', 'compras', filtro],
    queryFn: () => getPurchases(filtro),
    placeholderData: keepPreviousData,
  });
  const totales = useQueries({
    queries: TOTALES.map((f) => ({
      queryKey: ['buyers', 'compras-total', f],
      queryFn: async () => (await getPurchases({ ...f, page: 0, size: 1 })).totalElements,
      staleTime: 60_000,
    })),
  }).map((consulta) => consulta.data ?? '—');

  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(0);
  };
  const activeFilters = countActiveFilters({ startDate, endDate, estado });

  const estadoSelect = (
    <select className="select" value={estado} onChange={(e) => update(setEstado)(e.target.value)} aria-label="Estado del pedido">
      <option value="">Todas las compras</option>
      {ORDER_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  return (
    <>
      {isError && <QueryErrorNotice error={error} what="las compras" onRetry={refetch} />}

      <section className="metric-grid compact seller-metric-grid">
        <MetricCard label="Compras" value={totales[0] ?? '—'} tone="blue" iconName="cart" description="Todas, sin contar las que nunca se pagaron." />
        <MetricCard label="Esperan a la tienda" value={totales[1] ?? '—'} tone="amber" iconName="clock" description="Pagadas y aún sin preparar." />
        <MetricCard label="En mediación" value={totales[2] ?? '—'} tone="violet" iconName="scale" description="Con un mediador de RepuesTop." />
        <MetricCard label="Canceladas" value={totales[3] ?? '—'} tone="red" iconName="close" description="Compras anuladas." />
      </section>

      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header"><h2>Todas las compras</h2></div>

          {isMobile ? (
            <>
              <div className="mb-filter-row">
                <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                  placeholder="Buscar código, comprador…" aria-label="Buscar compras" />
                <FilterTrigger count={activeFilters} onClick={() => setSheetOpen(true)} />
              </div>
              <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtrar compras" activeCount={activeFilters}
                onClear={() => { setStartDate(''); setEndDate(''); setEstado(''); setPage(0); }}>
                <label>Desde<input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} /></label>
                <label>Hasta<input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} /></label>
                <label>Estado{estadoSelect}</label>
              </FilterSheet>
            </>
          ) : (
            <div className="seller-filter-bar">
              <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                placeholder="Buscar por código, comprador o tienda..." aria-label="Buscar compras" />
              <label className="seller-filter-date-label">
                <span>Desde</span>
                <input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} aria-label="Compras desde" />
              </label>
              <label className="seller-filter-date-label">
                <span>Hasta</span>
                <input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} aria-label="Compras hasta" />
              </label>
              {estadoSelect}
            </div>
          )}

          <div style={isPlaceholderData ? { opacity: 0.6 } : undefined} aria-busy={isPlaceholderData}>
            {isLoading ? <div className="panel-body">Cargando compras...</div> : data ? <PurchasesTable purchases={data.content} /> : null}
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
