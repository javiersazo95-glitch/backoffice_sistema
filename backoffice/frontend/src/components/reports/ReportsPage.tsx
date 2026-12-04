import { useState, useMemo } from 'react';
import { fetchAllPages } from '@/utils/pagination';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import { useQuery } from '@tanstack/react-query';
import * as reportsApi from '@/api/reports';
import MetricCard from '@/components/shared/MetricCard';
import Badge from '@/components/shared/Badge';
import Pagination from '@/components/shared/Pagination';
import Modal from '@/components/shared/Modal';
import DetailRow from '@/components/shared/DetailRow';
import { formatDateTime } from '@/utils/formatters';
import { PAGE_SIZES } from '@/utils/constants';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import FounderSellerName from '@/components/shared/FounderSellerName';
import UiIcon from '@/components/shared/UiIcon';
import type { FallaReportType, OpinionReportType, ReportObjectType, ReportResponse } from '@/types/report';
import OpinionModerationPanel from './OpinionModerationPanel';
import FallaModerationPanel from './FallaModerationPanel';
import ComunidadModerationPanel from './ComunidadModerationPanel';
import ComunidadPublicacionesPanel from './ComunidadPublicacionesPanel';
import ComunidadConcursosPanel from './ComunidadConcursosPanel';
import { useIsMobile } from '@/hooks/useIsMobile';
import { RecordCard, RecordList, EmptyState, FilterSheet, FilterTrigger } from '@/components/mobile';
import { countActiveFilters } from '@/utils/filters';

const OBJECT_TYPE_META: Record<ReportObjectType, { label: string; tone: string }> = {
  ANUNCIO: { label: 'Anuncio', tone: 'blue' },
  PRODUCTO: { label: 'Producto', tone: 'violet' },
  TIENDA: { label: 'Tienda', tone: 'green' },
  TALLER: { label: 'Taller', tone: 'blue' },
  NECESIDAD_COMPRA: { label: 'Búsqueda de repuestos', tone: 'violet' },
  CHAT_COTIZACION: { label: 'Chat de cotización', tone: 'amber' },
  OPINION_PRODUCTO: { label: 'Opinión de producto', tone: 'orange' },
  OPINION_TIENDA: { label: 'Opinión de tienda', tone: 'red' },
  TALLER_OPINION: { label: 'Opinión de taller', tone: 'red' },
  FALLA: { label: 'Falla', tone: 'amber' },
  FALLA_COMENTARIO: { label: 'Comentario de falla', tone: 'amber' },
  COMUNIDAD_PUBLICACION: { label: 'Publicación de comunidad', tone: 'violet' },
  COMUNIDAD_COMENTARIO: { label: 'Comentario de comunidad', tone: 'violet' },
  OTRO: { label: 'Otro', tone: '' },
};

/** Tipo de cuenta en la tarjeta: el backend también envía TALLER (aunque el tipo solo declare dos), y no se rotula como vendedor. */
function accountTypeLabel(type: string): string {
  return type === 'COMPRADOR' ? 'Comprador' : type === 'TALLER' ? 'Taller' : 'Vendedor';
}

function reportObjectType(report: ReportResponse): ReportObjectType {
  const tipo = report.tipoObjeto ?? (report.conversacionId ? 'CHAT_COTIZACION' : 'OTRO');
  // Un tipo que el backoffice todavia no conoce se muestra como "Otro" en vez de romper la fila.
  return tipo in OBJECT_TYPE_META ? tipo : 'OTRO';
}

/** Reportes sobre la opinion de un comprador: se moderan desde el detalle (ocultar / restaurar). */
function opinionReportType(report: ReportResponse): OpinionReportType | null {
  const tipo = reportObjectType(report);
  return (tipo === 'OPINION_PRODUCTO' || tipo === 'OPINION_TIENDA' || tipo === 'TALLER_OPINION') && report.objetoId != null ? tipo : null;
}

/** Reportes sobre una falla automotriz o uno de sus comentarios: se moderan desde el detalle. */
function fallaReportType(report: ReportResponse): FallaReportType | null {
  const tipo = reportObjectType(report);
  return (tipo === 'FALLA' || tipo === 'FALLA_COMENTARIO') && report.objetoId != null ? tipo : null;
}

/** Reportes sobre la Comunidad: ocultar, restaurar, destacar o suspender al autor desde el detalle. */
function comunidadReportType(report: ReportResponse): 'publicacion' | 'comentario' | null {
  const tipo = reportObjectType(report);
  if (report.objetoId == null) return null;
  return tipo === 'COMUNIDAD_PUBLICACION' ? 'publicacion' : tipo === 'COMUNIDAD_COMENTARIO' ? 'comentario' : null;
}

const isModerable = (report: ReportResponse) =>
  !!(opinionReportType(report) || fallaReportType(report) || comunidadReportType(report));
const moderationLabel = (report: ReportResponse) =>
  opinionReportType(report) ? 'Moderar opinión'
    : fallaReportType(report) ? 'Moderar falla'
      : comunidadReportType(report) ? 'Moderar comunidad' : null;

export default function ReportsPage() {
  // La bandeja de reportes y, aparte, todas las publicaciones de la comunidad.
  const [vista, setVista] = useState<'reportes' | 'comunidad' | 'concursos'>('reportes');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [objectTypeFilter, setObjectTypeFilter] = useState('');
  const [responsibleFilter, setResponsibleFilter] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isMobile = useIsMobile();

  // Consulta para obtener la totalidad de reportes y extraer la lista única de nombres
  const { data: allReportsData } = useQuery({
    queryKey: ['all-reports-names'],
    queryFn: () => fetchAllPages((page, size) => reportsApi.getReports({ page, size })),
  });

  const reportsList = allReportsData?.content ?? [];

  const storeNames = useMemo(() => {
    const names = new Set<string>();
    reportsList.forEach((r) => {
      if (r.reportanteType === 'VENDEDOR') names.add(r.reportanteName);
      if (r.reportadoType === 'VENDEDOR') names.add(r.reportadoName);
    });
    return Array.from(names).sort();
  }, [reportsList]);

  const buyerNames = useMemo(() => {
    const names = new Set<string>();
    reportsList.forEach((r) => {
      if (r.reportanteType === 'COMPRADOR') names.add(r.reportanteName);
      if (r.reportadoType === 'COMPRADOR') names.add(r.reportadoName);
    });
    return Array.from(names).sort();
  }, [reportsList]);

  const responsibleOptions = useMemo(() => {
    if (typeFilter === 'VENDEDOR') return storeNames;
    if (typeFilter === 'COMPRADOR') return buyerNames;
    return Array.from(new Set([...storeNames, ...buyerNames])).sort();
  }, [typeFilter, storeNames, buyerNames]);

  // Mapear los filtros anidados a los parámetros de backend
  const reporterTypeParam = useMemo(() => {
    if (originFilter === 'REPORTANTE') {
      if (typeFilter === 'VENDEDOR') return 'VENDEDOR';
      if (typeFilter === 'COMPRADOR') return 'COMPRADOR';
    }
    if (originFilter === 'REPORTADO') {
      if (typeFilter === 'VENDEDOR') return 'COMPRADOR';
      if (typeFilter === 'COMPRADOR') return 'VENDEDOR';
    }
    if (typeFilter === 'VENDEDOR') return 'VENDEDOR';
    if (typeFilter === 'COMPRADOR') return 'COMPRADOR';
    return undefined;
  }, [originFilter, typeFilter]);

  const searchParam = useMemo(() => {
    if (responsibleFilter && responsibleFilter !== 'ALL') {
      return responsibleFilter;
    }
    return search || undefined;
  }, [responsibleFilter, search]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['reports', searchParam, reporterTypeParam, objectTypeFilter, page],
    queryFn: () =>
      reportsApi.getReports({
        search: searchParam,
        reporterType: reporterTypeParam,
        objectType: objectTypeFilter || undefined,
        page,
        size: PAGE_SIZES.MEDIATIONS,
      }),
  });

  const { data: summary } = useQuery({
    queryKey: ['reports-summary'],
    queryFn: reportsApi.getReportsSummary,
  });

  const reports = data?.content ?? [];
  const selectedReport = reports.find((r) => r.id === selectedReportId);

  const handleOpenDetail = (id: number) => {
    setSelectedReportId(id);
    setIsDetailOpen(true);
  };

  const objectTypeSelect = (
    <select
      className="select"
      value={objectTypeFilter}
      onChange={(e) => {
        setObjectTypeFilter(e.target.value);
        setPage(0);
      }}
      aria-label="Contenido reportado"
    >
      <option value="">Todo el contenido</option>
      <option value="ANUNCIO">Anuncios</option>
      <option value="PRODUCTO">Productos</option>
      <option value="TIENDA">Tiendas</option>
      <option value="TALLER">Talleres</option>
      <option value="NECESIDAD_COMPRA">Búsquedas de repuestos</option>
      <option value="CHAT_COTIZACION">Chats de cotización</option>
      <option value="OPINION_PRODUCTO">Opiniones de producto</option>
      <option value="OPINION_TIENDA">Opiniones de tienda</option>
      <option value="TALLER_OPINION">Opiniones de taller</option>
      <option value="FALLA">Fallas</option>
      <option value="FALLA_COMENTARIO">Comentarios de falla</option>
      <option value="COMUNIDAD_PUBLICACION">Publicaciones de comunidad</option>
      <option value="COMUNIDAD_COMENTARIO">Comentarios de comunidad</option>
    </select>
  );
  const originSelect = (
    <select
      className="select"
      value={originFilter}
      onChange={(e) => {
        setOriginFilter(e.target.value);
        setTypeFilter('');
        setResponsibleFilter('');
        setPage(0);
      }}
      aria-label="Origen del reporte"
    >
      <option value="">Seleccione origen...</option>
      <option value="ALL">Todos</option>
      <option value="REPORTANTE">Reportante</option>
      <option value="REPORTADO">Reportado</option>
    </select>
  );
  const typeSelect = (
    <select
      className="select"
      value={typeFilter}
      onChange={(e) => {
        setTypeFilter(e.target.value);
        setResponsibleFilter('');
        setPage(0);
      }}
      disabled={!originFilter}
      aria-label="Tipo de reporte"
    >
      <option value="">Seleccione tipo...</option>
      <option value="ALL">Todos</option>
      <option value="VENDEDOR">Vendedor</option>
      <option value="COMPRADOR">Comprador</option>
    </select>
  );
  const responsibleSelect = (
    <select
      className="select"
      value={responsibleFilter}
      onChange={(e) => {
        setResponsibleFilter(e.target.value);
        setPage(0);
      }}
      disabled={!originFilter || !typeFilter}
      aria-label="Responsable del reporte"
    >
      <option value="">Seleccione responsable...</option>
      <option value="ALL">Todos</option>
      {responsibleOptions.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );

  const activeFilterCount = countActiveFilters({ objectTypeFilter, originFilter, typeFilter, responsibleFilter });

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Gestión Comunidad</h1>
          <p>Gestión de reportes enviados desde la aplicación sobre anuncios, productos, tiendas, chats de cotización, opiniones de compradores, fallas automotrices y la comunidad</p>
        </div>
        <div className="header-actions">
          <AreaHomeShortcut />
        </div>
      </div>
      <div role="tablist" aria-label="Vista" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button type="button" role="tab" aria-selected={vista === 'reportes'} className={vista === 'reportes' ? 'primary-button' : 'secondary-button'} onClick={() => setVista('reportes')}>
          Reportes
        </button>
        <button type="button" role="tab" aria-selected={vista === 'comunidad'} className={vista === 'comunidad' ? 'primary-button' : 'secondary-button'} onClick={() => setVista('comunidad')}>
          Publicaciones de la comunidad
        </button>
        <button type="button" role="tab" aria-selected={vista === 'concursos'} className={vista === 'concursos' ? 'primary-button' : 'secondary-button'} onClick={() => setVista('concursos')}>
          Concursos
        </button>
      </div>
      {vista === 'comunidad' ? <ComunidadPublicacionesPanel /> : vista === 'concursos' ? <ComunidadConcursosPanel /> : (
      <>
      {isError && <QueryErrorNotice error={error} what="los reportes" onRetry={refetch} />}

      <section className="metric-grid compact reports-metric-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <MetricCard
          label="Total reportes"
          value={summary?.totalReportes ?? 0}
          tone="violet"
          iconName="flag"
          description="Total de reportes registrados en la plataforma"
        />
        <MetricCard
          label="Por compradores"
          value={summary?.reportesCompradores ?? 0}
          tone="blue"
          iconName="users"
          description="Reportes emitidos por compradores hacia vendedores"
        />
        <MetricCard
          label="Por vendedores"
          value={summary?.reportesVendedores ?? 0}
          tone="amber"
          iconName="users"
          description="Reportes emitidos por vendedores hacia compradores"
        />
      </section>

      <section className="metric-grid compact reports-metric-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <MetricCard label="Anuncios" value={summary?.reportesAnuncios ?? 0} tone="blue" iconName="megaphone" description="Publicaciones publicitarias reportadas" />
        <MetricCard label="Productos" value={summary?.reportesProductos ?? 0} tone="violet" iconName="cube" description="Repuestos reportados desde su detalle" />
        <MetricCard label="Tiendas" value={summary?.reportesTiendas ?? 0} tone="green" iconName="home" description="Perfiles de tienda reportados" />
        <MetricCard label="Chats de cotización" value={summary?.reportesChatsCotizacion ?? 0} tone="amber" iconName="message" description="Conversaciones de cotización reportadas" />
      </section>

      <div className="panel">
        <div className="panel-header">
          <h2>Lista de Reportes</h2>
          <span className="panel-count">{data?.totalElements ?? 0}</span>
        </div>

        {isMobile ? (
          <>
            <div className="mb-filter-row">
              <input
                type="search"
                className="input"
                placeholder="Buscar motivo o descripción…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setResponsibleFilter('');
                  setPage(0);
                }}
                aria-label="Buscar reportes"
              />
              <FilterTrigger count={activeFilterCount} onClick={() => setFiltersOpen(true)} />
            </div>
            <FilterSheet
              open={filtersOpen}
              onClose={() => setFiltersOpen(false)}
              title="Filtrar reportes"
              activeCount={activeFilterCount}
              onClear={() => {
                setObjectTypeFilter('');
                setOriginFilter('');
                setTypeFilter('');
                setResponsibleFilter('');
                setPage(0);
              }}
            >
              <label>Contenido reportado{objectTypeSelect}</label>
              <label>Origen{originSelect}</label>
              <label>Tipo{typeSelect}</label>
              <label>Responsable{responsibleSelect}</label>
            </FilterSheet>
          </>
        ) : (
        <div
          className="seller-filter-bar"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(220px, 2fr) repeat(4, minmax(140px, 1fr))',
            gap: '16px',
            alignItems: 'center',
            padding: '14px 18px',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            background: 'transparent'
          }}
        >
          <input
            type="search"
            className="input"
            placeholder="Buscar por motivo o descripción..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setResponsibleFilter('');
              setPage(0);
            }}
          />
          {objectTypeSelect}
          {originSelect}
          {typeSelect}
          {responsibleSelect}
        </div>
        )}

        {isLoading ? (
          <div className="panel-body">Cargando reportes...</div>
        ) : isMobile ? (
          <>
            <RecordList
              ariaLabel="Lista de reportes"
              empty={<EmptyState icon="flag" title="Sin reportes" description="No se encontraron reportes con estos filtros." />}
            >
              {reports.map((report) => {
                const meta = OBJECT_TYPE_META[reportObjectType(report)];
                return (
                  <RecordCard
                    key={report.id}
                    title={report.motivo}
                    subtitle={`${report.idExterno || `#${report.id}`} · ${formatDateTime(report.fechaCreacion)}`}
                    badge={<Badge text={meta.label} variant={meta.tone} />}
                    meta={[
                      {
                        label: 'Reportante',
                        value: (
                          <>
                            <FounderSellerName name={report.reportanteName} founder={report.reportanteType === 'VENDEDOR' && report.reportanteFounder} />
                            <small className="mb-meta-sub">{accountTypeLabel(report.reportanteType)}</small>
                          </>
                        ),
                      },
                      {
                        label: 'Reportado',
                        value: (
                          <>
                            <FounderSellerName name={report.reportadoName} founder={report.reportadoType === 'VENDEDOR' && report.reportadoFounder} />
                            <small className="mb-meta-sub">{accountTypeLabel(report.reportadoType)}</small>
                          </>
                        ),
                      },
                      ...(report.objetoTitulo ? [{ label: 'Contenido', value: report.objetoTitulo, wide: true }] : []),
                      ...(report.descripcion ? [{ label: 'Descripción', value: <span className="mb-clamp-3">{report.descripcion}</span>, wide: true }] : []),
                    ]}
                    onPress={() => handleOpenDetail(report.id)}
                    actions={(
                      <button type="button" className="mb-action mb-action--primary" onClick={() => handleOpenDetail(report.id)}>
                        <UiIcon name={isModerable(report) ? 'shieldX' : 'eye'} />
                        {moderationLabel(report) ?? 'Ver detalle'}
                      </button>
                    )}
                  />
                );
              })}
            </RecordList>
            <Pagination
              currentPage={page}
              totalPages={data?.totalPages ?? 0}
              totalItems={data?.totalElements ?? 0}
              pageSize={PAGE_SIZES.MEDIATIONS}
              onPageChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 180 }}>ID</th>
                    <th>Origen</th>
                    <th>Contenido</th>
                    <th>Reportante</th>
                    <th>Reportado</th>
                    <th>Motivo</th>
                    <th>Descripción</th>
                    <th>Fecha</th>
                    <th style={{ width: 120, minWidth: 120 }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '24px' }}>
                        No se encontraron reportes.
                      </td>
                    </tr>
                  ) : (
                    reports.map((report) => (
                      <tr key={report.id}>
                        <td style={{ whiteSpace: 'nowrap' }}><strong>{report.idExterno || `#${report.id}`}</strong></td>
                        <td>
                          <Badge
                            text={OBJECT_TYPE_META[reportObjectType(report)].label}
                            variant={OBJECT_TYPE_META[reportObjectType(report)].tone}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 150 }}>
                            <strong>{report.objetoTitulo || OBJECT_TYPE_META[reportObjectType(report)].label}</strong>
                            {(report.objetoId || report.conversacionId) && (
                              <span>#{report.objetoId ?? report.conversacionId}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <strong>
                              <FounderSellerName
                                name={report.reportanteName}
                                founder={report.reportanteType === 'VENDEDOR' && report.reportanteFounder}
                              />
                            </strong>
                            <span>{report.reportanteEmail}</span>
                            <Badge
                              text={report.reportanteType}
                              variant={report.reportanteType === 'COMPRADOR' ? 'blue' : 'amber'}
                            />
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <strong>
                              <FounderSellerName
                                name={report.reportadoName}
                                founder={report.reportadoType === 'VENDEDOR' && report.reportadoFounder}
                              />
                            </strong>
                            <span>{report.reportadoEmail}</span>
                            <Badge
                              text={report.reportadoType}
                              variant={report.reportadoType === 'COMPRADOR' ? 'blue' : 'amber'}
                            />
                          </div>
                        </td>
                        <td>
                          <strong>{report.motivo}</strong>
                        </td>
                        <td>
                          <span
                            style={{
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              maxWidth: 300,
                            }}
                          >
                            {report.descripcion}
                          </span>
                        </td>
                        <td>{formatDateTime(report.fechaCreacion)}</td>
                        <td>
                          <button
                            className="row-action"
                            onClick={() => handleOpenDetail(report.id)}
                            title={moderationLabel(report) ?? 'Ver Detalle'}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              // 19-oct: los colores eran de un tema oscuro y en el claro el boton no se veia.
                              background: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              borderRadius: '6px',
                              padding: '6px 12px',
                              color: '#1d4ed8',
                              whiteSpace: 'nowrap',
                              minWidth: 96,
                              cursor: 'pointer',
                              fontWeight: 500,
                            }}
                          >
                            {isModerable(report) ? 'Moderar' : 'Detalle'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={page}
              totalPages={data?.totalPages ?? 0}
              totalItems={data?.totalElements ?? 0}
              pageSize={PAGE_SIZES.MEDIATIONS}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      </>
      )}

      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title="Detalle del Reporte"
        wide
      >
        {selectedReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="mb-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div className="panel" style={{ padding: 16 }}>
                <h3 style={{ marginTop: 0, marginBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 6 }}>
                  Reportante (Quién reporta)
                </h3>
                <DetailRow
                  label="Nombre"
                  value={<FounderSellerName name={selectedReport.reportanteName} founder={selectedReport.reportanteType === 'VENDEDOR' && selectedReport.reportanteFounder} />}
                />
                <DetailRow label="Email" value={selectedReport.reportanteEmail} />
                <DetailRow
                  label="Tipo"
                  value={
                    <Badge
                      text={selectedReport.reportanteType}
                      variant={selectedReport.reportanteType === 'COMPRADOR' ? 'blue' : 'amber'}
                    />
                  }
                />
              </div>

              <div className="panel" style={{ padding: 16 }}>
                <h3 style={{ marginTop: 0, marginBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 6 }}>
                  Reportado (Hacia quién)
                </h3>
                <DetailRow
                  label="Nombre"
                  value={<FounderSellerName name={selectedReport.reportadoName} founder={selectedReport.reportadoType === 'VENDEDOR' && selectedReport.reportadoFounder} />}
                />
                <DetailRow label="Email" value={selectedReport.reportadoEmail} />
                <DetailRow
                  label="Tipo"
                  value={
                    <Badge
                      text={selectedReport.reportadoType}
                      variant={selectedReport.reportadoType === 'COMPRADOR' ? 'blue' : 'amber'}
                    />
                  }
                />
              </div>
            </div>

            <div className="panel" style={{ padding: 16 }}>
              <h3 style={{ marginTop: 0, marginBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 6 }}>
                Detalles de la Denuncia
              </h3>
              <DetailRow label="ID de Reporte" value={selectedReport.idExterno || `#${selectedReport.id}`} />
              <DetailRow label="Fecha del Reporte" value={formatDateTime(selectedReport.fechaCreacion)} />
              <DetailRow
                label="Origen"
                value={OBJECT_TYPE_META[reportObjectType(selectedReport)].label}
              />
              {selectedReport.objetoTitulo && (
                <DetailRow label="Contenido reportado" value={selectedReport.objetoTitulo} />
              )}
              {selectedReport.objetoId && (
                <DetailRow label="ID del contenido" value={String(selectedReport.objetoId)} />
              )}
              <DetailRow label="Motivo" value={selectedReport.motivo} />
              {selectedReport.conversacionId && (
                <DetailRow label="Conversación ID" value={String(selectedReport.conversacionId)} />
              )}
              <div style={{ marginTop: 12 }}>
                <strong>Descripción:</strong>
                <p
                  style={{
                    background: '#f1f5f9',
                    border: '1px solid #e2e8f0',
                    padding: 12,
                    borderRadius: 4,
                    marginTop: 6,
                    whiteSpace: 'pre-wrap',
                    color: '#0f172a',
                  }}
                >
                  {selectedReport.descripcion}
                </p>
              </div>
            </div>

            {(() => {
              const fallaTipo = fallaReportType(selectedReport);
              return fallaTipo && selectedReport.objetoId != null ? (
                <FallaModerationPanel tipo={fallaTipo} objetoId={selectedReport.objetoId} />
              ) : null;
            })()}

            {(() => {
              const comunidadTipo = comunidadReportType(selectedReport);
              return comunidadTipo && selectedReport.objetoId != null ? (
                <ComunidadModerationPanel tipo={comunidadTipo} contenidoId={selectedReport.objetoId} />
              ) : null;
            })()}

            {(() => {
              const opinionTipo = opinionReportType(selectedReport);
              return opinionTipo && selectedReport.objetoId != null ? (
                <OpinionModerationPanel tipo={opinionTipo} opinionId={selectedReport.objetoId} />
              ) : null;
            })()}
          </div>
        )}
      </Modal>
    </>
  );
}
