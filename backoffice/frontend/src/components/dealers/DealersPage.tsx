import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDealerTracking, type DealerTracking } from '@/api/dealers';
import { resolveProfileImageUrl } from '@/api/client';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import PageHeader from '@/components/shared/PageHeader';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import MetricCard from '@/components/shared/MetricCard';
import Notice from '@/components/shared/Notice';
import Badge from '@/components/shared/Badge';
import EtiquetaPlan from '@/components/shared/EtiquetaPlan';
import UiIcon from '@/components/shared/UiIcon';
import Pagination from '@/components/shared/Pagination';
import { CardAvatar, EmptyState, FilterSheet, FilterTrigger, RecordCard, RecordList } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useIsMobile';
import { countActiveFilters } from '@/utils/filters';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { PAGE_SIZES } from '@/utils/constants';
import { FILTROS_PLAN, TODOS_LOS_PLANES, pasaFiltroPlan } from '@/utils/etiquetaPlan';
import { abrirFichaAutomotora } from '@/utils/fichas';
import { WORKSHOP_STATUS_OPTIONS, getWorkshopStatusLabel, getWorkshopStatusTone } from '@/components/workshops/status';
import type { DealerProfileTab } from './DealerProfile';

const ALL = 'Todos';

function location(fila: DealerTracking) {
  return [fila.automotora.comuna, fila.automotora.region].filter(Boolean).join(', ') || 'Sin ubicación';
}

function logo(fila: DealerTracking) {
  const url = fila.automotora.logoUrl ?? fila.userProfileUrl;
  return url ? resolveProfileImageUrl(url) : null;
}

/** Pestaña "Automotoras" de Vendedores y talleres: el mismo seguimiento que tiendas y talleres, para cada automotora. */
export default function DealersPage() {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(ALL);
  const [plan, setPlan] = useState<string>(TODOS_LOS_PLANES);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['dealers', 'seguimiento'], queryFn: getDealerTracking });
  const dealers = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = startDate ? new Date(startDate).getTime() : null;
    const to = endDate ? new Date(endDate).getTime() + 86_400_000 : null;
    return dealers.filter((d) => {
      const a = d.automotora;
      if (status !== ALL && a.estado !== status) return false;
      if (!pasaFiltroPlan(d.plan, plan)) return false;
      if (q && ![a.nombreFantasia, a.razonSocial, a.rutEmpresa, a.responsable, a.email, a.comuna, a.region]
        .some((v) => (v ?? '').toLowerCase().includes(q))) return false;
      if (from != null || to != null) {
        const created = new Date(d.createdAt ?? a.submittedAt ?? '').getTime();
        if (Number.isNaN(created)) return false;
        if (from != null && created < from) return false;
        if (to != null && created > to) return false;
      }
      return true;
    });
  }, [dealers, search, status, plan, startDate, endDate]);

  const pageSize = PAGE_SIZES.SELLERS;
  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const paged = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const metrics = {
    accredited: dealers.filter((d) => d.automotora.estado === 'APROBADO').length,
    inProcess: dealers.filter((d) => d.automotora.estado === 'PENDIENTE' || d.automotora.estado === 'POR_CORREGIR').length,
    ads: dealers.reduce((total, d) => total + d.avisosActivos, 0),
    sold: dealers.reduce((total, d) => total + d.vendidos, 0),
    reports: dealers.reduce((total, d) => total + d.reportes, 0),
  };

  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(0);
  };
  const open = (fila: DealerTracking, tab?: DealerProfileTab) => abrirFichaAutomotora(fila.automotora.id, tab);
  const activeFilters = countActiveFilters({ startDate, endDate, status, plan }, { status: ALL, plan: TODOS_LOS_PLANES });

  const statusSelect = (
    <select className="select" value={status} onChange={(e) => update(setStatus)(e.target.value)} aria-label="Estado de la automotora">
      <option value={ALL}>Todas las automotoras</option>
      {WORKSHOP_STATUS_OPTIONS.filter((o) => o.value !== 'SIN_SOLICITUD').map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );

  const planSelect = (
    <select className="select" value={plan} onChange={(e) => update(setPlan)(e.target.value)} aria-label="Plan de la automotora">
      {FILTROS_PLAN.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  );

  return (
    <>
      <PageHeader
        title="Gestión de automotoras"
        description="Seguimiento de cada automotora: su acreditación, la flota que publica, lo que vende, los reportes que recibe y lo que compra en la Tiendita."
        actions={<AreaHomeShortcut />}
      />
      {isError && <QueryErrorNotice error={error} what="las automotoras" onRetry={refetch} />}

      <section className="metric-grid compact seller-metric-grid">
        <MetricCard label="Automotoras acreditadas" value={metrics.accredited} tone="green" iconName="users" description="Con la acreditación aprobada: publican como automotora." />
        <MetricCard label="En proceso" value={metrics.inProcess} tone="amber" iconName="clipboard" description="Con la acreditación en revisión o por corregir." />
        <MetricCard label="Avisos activos" value={metrics.ads} tone="blue" iconName="store" description={`${metrics.sold} ${metrics.sold === 1 ? 'auto vendido' : 'autos vendidos'} en la plataforma.`} />
        <MetricCard label="Reportes" value={metrics.reports} tone="red" iconName="flag" description="Reportes registrados contra automotoras." />
      </section>

      <Notice>
        Esta vista es de seguimiento: reúne por automotora su expediente, los avisos de autos que publica y cómo le va, los reportes que recibió y sus compras en la Tiendita. La acreditación se decide en Validaciones.
      </Notice>

      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header"><h2>Listado de automotoras</h2></div>

          {isMobile ? (
            <>
              <div className="mb-filter-row">
                <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                  placeholder="Buscar automotora, RUT, comuna…" aria-label="Buscar automotoras" />
                <FilterTrigger count={activeFilters} onClick={() => setSheetOpen(true)} />
              </div>
              <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtrar automotoras" activeCount={activeFilters}
                onClear={() => { setStartDate(''); setEndDate(''); setStatus(ALL); setPlan(TODOS_LOS_PLANES); setPage(0); }}>
                <label>Desde<input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} /></label>
                <label>Hasta<input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} /></label>
                <label>Estado{statusSelect}</label>
                <label>Plan{planSelect}</label>
              </FilterSheet>
            </>
          ) : (
            <div className="seller-filter-bar seller-filter-bar--plan">
              <input className="input" type="search" maxLength={100} value={search} onChange={(e) => update(setSearch)(e.target.value)}
                placeholder="Buscar por automotora, razón social, RUT, responsable o comuna..." />
              <label className="seller-filter-date-label">
                <span>Desde</span>
                <input className="input" type="date" value={startDate} onChange={(e) => update(setStartDate)(e.target.value)} aria-label="Fecha inicio" />
              </label>
              <label className="seller-filter-date-label">
                <span>Hasta</span>
                <input className="input" type="date" value={endDate} onChange={(e) => update(setEndDate)(e.target.value)} aria-label="Fecha fin" />
              </label>
              {statusSelect}
              {planSelect}
            </div>
          )}

          {isLoading ? (
            <div className="panel-body">Cargando automotoras...</div>
          ) : isMobile ? (
            <RecordList ariaLabel="Listado de automotoras"
              empty={<EmptyState icon="store" title="Sin automotoras" description="No hay automotoras que coincidan con la búsqueda." />}>
              {paged.map((fila) => (
                <RecordCard
                  key={fila.automotora.id}
                  leading={<CardAvatar src={logo(fila)} name={fila.automotora.nombreFantasia} />}
                  title={fila.automotora.nombreFantasia}
                  subtitle={`${fila.automotora.rutEmpresa ?? 'Sin RUT'} · ${location(fila)}`}
                  badge={<Badge text={getWorkshopStatusLabel(fila.automotora.estado)} variant={getWorkshopStatusTone(fila.automotora.estado)} />}
                  meta={[
                    ...(fila.plan ? [{ label: 'Plan', value: <EtiquetaPlan plan={fila.plan} />, wide: true }] : []),
                    { label: 'Avisos activos', value: fila.avisosActivos },
                    { label: 'Vendidos', value: fila.vendidos },
                    { label: 'Reportes', value: fila.reportes },
                    { label: 'Tiendita', value: fila.comprasTiendita ? formatCurrency(fila.montoTiendita) : '—' },
                    { label: 'Ingreso', value: fila.createdAt ? formatDate(fila.createdAt) : 'Sin fecha' },
                  ]}
                  onPress={() => open(fila)}
                  ariaLabel={`Automotora ${fila.automotora.nombreFantasia}`}
                  actions={(
                    <>
                      <button type="button" className="mb-action" onClick={() => open(fila)}><UiIcon name="users" />Ficha</button>
                      {fila.reportes > 0 && (
                        <button type="button" className="mb-action mb-action--danger" onClick={() => open(fila, 'reportes')}><UiIcon name="flag" />Reportes</button>
                      )}
                    </>
                  )}
                />
              ))}
            </RecordList>
          ) : (
            <div className="table-wrap">
              <table className="workshop-table">
                <thead>
                  <tr>
                    <th>Automotora</th><th>RUT</th><th>Comuna</th><th>Estado</th><th>Plan</th><th>Avisos activos</th><th>Pausados</th>
                    <th>Vendidos</th><th>Reportes</th><th>Tiendita</th><th>Ingreso</th><th className="col-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.length ? paged.map((fila) => (
                    <tr key={fila.automotora.id}>
                      <td>
                        <span className="seller-cell">
                          <span className="seller-logo logo-blue">
                            {logo(fila) ? <img src={logo(fila) ?? undefined} alt={fila.automotora.nombreFantasia} />
                              : fila.automotora.nombreFantasia.substring(0, 2).toUpperCase()}
                          </span>
                          <span>
                            <strong>{fila.automotora.nombreFantasia}</strong>
                            {fila.automotora.razonSocial ? <span className="row-sub" style={{ display: 'block' }}>{fila.automotora.razonSocial}</span> : null}
                          </span>
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fila.automotora.rutEmpresa ?? '—'}</td>
                      <td>{fila.automotora.comuna || 'Sin comuna'}</td>
                      <td><Badge text={getWorkshopStatusLabel(fila.automotora.estado)} variant={getWorkshopStatusTone(fila.automotora.estado)} /></td>
                      <td><EtiquetaPlan plan={fila.plan} /></td>
                      <td>{fila.avisosActivos}</td>
                      <td>{fila.avisosPausados}</td>
                      <td>{fila.vendidos}</td>
                      <td>{fila.reportes}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {fila.comprasTiendita ? <>{formatCurrency(fila.montoTiendita)}<span className="row-sub" style={{ display: 'block' }}>{fila.comprasTiendita} {fila.comprasTiendita === 1 ? 'compra' : 'compras'}</span></> : '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fila.createdAt ? formatDate(fila.createdAt) : 'Sin fecha'}</td>
                      <td className="col-actions">
                        <div className="seller-actions" aria-label={`Acciones de ${fila.automotora.nombreFantasia}`}>
                          <button className="row-action" type="button" onClick={() => open(fila)} aria-label="Ver ficha de la automotora" title="Ver ficha de la automotora">
                            <UiIcon name="users" />
                          </button>
                          {fila.reportes > 0 && (
                            <button className="row-action account-lock-action" type="button" onClick={() => open(fila, 'reportes')}
                              aria-label="Ver reportes de la automotora" title="Ver reportes de la automotora">
                              <UiIcon name="flag" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={12}><span className="row-sub">No hay automotoras que coincidan con la búsqueda.</span></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && totalPages > 0 && isMobile && (
            <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} />
          )}

          {!isLoading && totalPages > 0 && !isMobile && (
            <div className="pagination">
              <span>Mostrando {currentPage * pageSize + 1} a {Math.min((currentPage + 1) * pageSize, filtered.length)} de {filtered.length} automotoras</span>
              <div className="page-buttons">
                <button className="page-button page-prev" type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 0} aria-label="Pagina anterior">
                  <UiIcon name="arrowRight" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i).map((index) => (
                  <button key={index} className={`page-button ${index === currentPage ? 'active' : ''}`} type="button" onClick={() => setPage(index)}>
                    {index + 1}
                  </button>
                ))}
                <button className="page-button" type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages - 1} aria-label="Pagina siguiente">
                  <UiIcon name="arrowRight" />
                </button>
              </div>
            </div>
          )}
        </article>
      </section>
    </>
  );
}
