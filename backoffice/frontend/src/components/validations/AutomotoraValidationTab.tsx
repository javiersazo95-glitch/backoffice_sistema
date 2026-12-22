import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@/api/dealers';
import type { DealerAction, DealerRecord, DealerStatus } from '@/api/dealers';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import CapturerAvatar from '@/components/capturers/CapturerAvatar';
import { useIsMobile } from '@/hooks/useIsMobile';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';

type StatusFilter = 'TODOS' | DealerStatus;
/** Las decisiones que piden un motivo para la automotora. */
type NotedAction = Extract<DealerAction, 'corregir' | 'rechazar' | 'suspender'>;

const STATUS_META: Record<DealerStatus, { label: string; pill: string; icon: string }> = {
  SIN_SOLICITUD: { label: 'Sin solicitud', pill: 'tone-blue', icon: 'clock' },
  PENDIENTE: { label: 'Pendiente', pill: 'tone-amber', icon: 'clock' },
  POR_CORREGIR: { label: 'Por corregir', pill: 'tone-blue', icon: 'refresh' },
  APROBADO: { label: 'Aprobada', pill: 'tone-green', icon: 'check' },
  RECHAZADO: { label: 'Rechazada', pill: 'tone-red', icon: 'shieldX' },
  SUSPENDIDO: { label: 'Suspendida', pill: 'tone-red', icon: 'alert' },
};

const DOCUMENTS = [
  { label: 'Cédula del representante', tipo: 'identidad', field: 'documentoIdentidadNombre' },
  { label: 'Inicio de actividades (SII)', tipo: 'inicio-actividades', field: 'inicioActividadesNombre' },
  { label: 'Patente municipal', tipo: 'patente-municipal', field: 'patenteMunicipalNombre' },
] as const;

const NOTED: Record<NotedAction, { title: string; label: string; help: string; confirm: string; danger: boolean }> = {
  corregir: {
    title: 'Solicitar corrección',
    label: 'Observaciones o correcciones solicitadas:',
    help: 'La automotora recibirá estas observaciones y podrá reenviar su expediente corregido.',
    confirm: 'Enviar solicitud',
    danger: false,
  },
  rechazar: {
    title: 'Rechazar expediente',
    label: 'Motivo del rechazo:',
    help: 'El expediente quedará rechazado y la automotora recibirá el motivo. No podrá publicar vehículos.',
    confirm: 'Confirmar rechazo',
    danger: true,
  },
  suspender: {
    title: 'Suspender automotora',
    label: 'Motivo de la suspensión:',
    help: 'Sus avisos activos quedarán pausados y no podrá publicar ni reactivarlos hasta que se la reactive.',
    confirm: 'Confirmar suspensión',
    danger: true,
  },
};

const SUCCESS: Record<DealerAction, string> = {
  aprobar: '✓ Automotora aprobada: ya puede publicar sus vehículos.',
  corregir: 'Corrección solicitada a la automotora.',
  rechazar: 'Expediente rechazado.',
  suspender: 'Automotora suspendida: sus avisos quedaron pausados.',
  reactivar: '✓ Automotora reactivada.',
};

function statusOf(d: DealerRecord): DealerStatus {
  return d.estado in STATUS_META ? d.estado : 'PENDIENTE';
}

function formatDate(value?: string | null): string {
  if (!value) return 'Sin fecha';
  const d = new Date(value);
  return isNaN(d.getTime()) ? 'Sin fecha' : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Qué se puede decidir sobre un expediente según su estado. */
function actionsFor(status: DealerStatus): DealerAction[] {
  switch (status) {
    case 'PENDIENTE':
    case 'POR_CORREGIR':
      return ['aprobar', 'corregir', 'rechazar'];
    case 'APROBADO':
      return ['suspender'];
    case 'SUSPENDIDO':
      return ['reactivar'];
    case 'RECHAZADO':
      return ['aprobar'];
    default:
      return [];
  }
}

/**
 * Validación de automotoras: las cuentas que publican sus vehículos en la Comunidad con la etiqueta «Automotora». Una
 * automotora solo publica mientras está aprobada; suspenderla pausa sus avisos.
 */
export default function AutomotoraValidationTab() {
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<DealerRecord | null>(null);
  const [decision, setDecision] = useState<{ target: DealerRecord; action: NotedAction } | null>(null);
  const [notes, setNotes] = useState('');

  const query = useQuery({ queryKey: ['dealer-validations'], queryFn: api.listDealers });
  const dealers = useMemo(() => query.data ?? [], [query.data]);

  const mutation = useMutation({
    mutationFn: ({ id, action, notas }: { id: number; action: DealerAction; notas?: string }) => api.decideDealer(id, action, notas || ''),
    onSuccess: (_, { action }) => {
      qc.invalidateQueries({ queryKey: ['dealer-validations'] });
      showToast(SUCCESS[action]);
      setDecision(null);
      setDetail(null);
      setNotes('');
    },
    onError: (error: unknown) => {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showToast(message || 'No se pudo registrar la decisión.');
    },
  });

  const metrics = useMemo(() => ({
    total: dealers.length,
    pendientes: dealers.filter((d) => statusOf(d) === 'PENDIENTE').length,
    porCorregir: dealers.filter((d) => statusOf(d) === 'POR_CORREGIR').length,
    aprobadas: dealers.filter((d) => statusOf(d) === 'APROBADO').length,
    rechazadas: dealers.filter((d) => statusOf(d) === 'RECHAZADO').length,
    suspendidas: dealers.filter((d) => statusOf(d) === 'SUSPENDIDO').length,
  }), [dealers]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return dealers.filter((d) => {
      if (statusFilter !== 'TODOS' && statusOf(d) !== statusFilter) return false;
      if (!term) return true;
      return [d.nombreFantasia, d.razonSocial, d.rutEmpresa, d.responsable, d.email, d.comuna, d.region, String(d.id)]
        .some((value) => (value || '').toLowerCase().includes(term));
    });
  }, [dealers, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const run = (target: DealerRecord, action: DealerAction) => {
    if (action === 'corregir' || action === 'rechazar' || action === 'suspender') {
      setDetail(null);
      setDecision({ target, action });
      setNotes('');
    } else {
      if (action === 'aprobar' && !window.confirm(`¿Aprobar a ${target.nombreFantasia}? Podrá publicar sus vehículos desde ahora.`)) return;
      mutation.mutate({ id: target.id, action });
    }
  };

  const filterButton = (value: StatusFilter, label: string, count: number) => (
    <button type="button" className={statusFilter === value ? 'primary-button' : 'secondary-button'} onClick={() => { setStatusFilter(value); setPage(1); }}>
      {label} ({count})
    </button>
  );

  const statusPill = (d: DealerRecord) => {
    const meta = STATUS_META[statusOf(d)];
    return (
      <span className={`status-pill ${meta.pill}`} style={{ gap: 5, cursor: d.notasRevision ? 'help' : 'default' }} title={d.notasRevision ? `Observación: ${d.notasRevision}` : undefined}>
        <UiIcon name={meta.icon} style={{ width: 13, height: 13 }} />
        {meta.label}
      </span>
    );
  };

  const loadedDocs = (d: DealerRecord) => DOCUMENTS.filter((doc) => d[doc.field]).length;

  return (
    <div className="ad-validation-workspace">
      <div className="metric-grid compact publicidad-metric-grid">
        <div className="metric-card">
          <div className="metric-icon amber"><UiIcon name="clock" /></div>
          <div><h3>Pendientes</h3><strong>{metrics.pendientes}</strong><p className="metric-description">Por revisar acreditación</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon blue"><UiIcon name="refresh" /></div>
          <div><h3>Por corregir</h3><strong>{metrics.porCorregir}</strong><p className="metric-description">Esperando correcciones</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon green"><UiIcon name="check" /></div>
          <div><h3>Aprobadas</h3><strong>{metrics.aprobadas}</strong><p className="metric-description">Publican como automotora</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon red"><UiIcon name="shieldX" /></div>
          <div><h3>Rechazadas o suspendidas</h3><strong>{metrics.rechazadas + metrics.suspendidas}</strong><p className="metric-description">No pueden publicar</p></div>
        </div>
      </div>

      <div className="notice">
        <p>
          <UiIcon name="info" />
          <span>
            Una <strong>automotora solo publica sus vehículos mientras está aprobada</strong>: revisa la cédula del representante, el inicio de actividades y la patente municipal. Suspenderla pausa todos sus avisos; al reactivarla, ella decide cuáles vuelve a publicar.
          </span>
        </p>
      </div>

      <section className="table-shell">
        <div className="table-toolbar mb-toolbar" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            type="search"
            placeholder="Buscar por automotora, razón social, RUT, responsable, comuna…"
            style={{ flex: 1, minWidth: 220 }}
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
          />
          <div className="caja-filter-buttons" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {filterButton('TODOS', 'Todas', metrics.total)}
            {filterButton('PENDIENTE', 'Pendientes', metrics.pendientes)}
            {filterButton('POR_CORREGIR', 'Por corregir', metrics.porCorregir)}
            {filterButton('APROBADO', 'Aprobadas', metrics.aprobadas)}
            {filterButton('RECHAZADO', 'Rechazadas', metrics.rechazadas)}
            {filterButton('SUSPENDIDO', 'Suspendidas', metrics.suspendidas)}
          </div>
        </div>

        {isMobile ? (
          query.isError ? (
            <EmptyState tone="error" icon="alert" title="Error al cargar" description="No se pudieron cargar los expedientes de automotoras." />
          ) : (
            <RecordList
              loading={query.isLoading}
              ariaLabel="Expedientes de automotoras"
              empty={<EmptyState icon="building" title="Sin expedientes" description="No se encontraron automotoras con los filtros aplicados." />}
            >
              {paged.map((d) => {
                const status = statusOf(d);
                return (
                  <RecordCard
                    key={d.id}
                    leading={<CapturerAvatar nombre={d.nombreFantasia} fotoPerfil={d.logoUrl} size={40} background="#0a2149" />}
                    title={d.nombreFantasia}
                    subtitle={`${d.rutEmpresa || 'Sin RUT'} · ${d.responsable || 'Sin responsable'}`}
                    badge={statusPill(d)}
                    tone={status === 'RECHAZADO' || status === 'SUSPENDIDO' ? 'danger' : status === 'PENDIENTE' ? 'warning' : 'default'}
                    meta={[
                      { label: 'Razón social', value: d.razonSocial || '—' },
                      { label: 'Documentos', value: `${loadedDocs(d)} / ${DOCUMENTS.length}` },
                      { label: 'Ubicación', value: `${d.comuna || '—'} · ${d.region || 'Chile'}` },
                      { label: 'Avisos activos', value: String(d.avisosActivos ?? 0) },
                      { label: 'Enviado', value: formatDate(d.submittedAt) },
                      { label: 'Correo', value: d.email || '—' },
                      ...(d.notasRevision ? [{ label: 'Observación', value: d.notasRevision, wide: true }] : []),
                    ]}
                    onPress={() => setDetail(d)}
                    actions={(
                      <button type="button" className="mb-action" onClick={() => setDetail(d)}>
                        <UiIcon name="eye" />
                        Expediente
                      </button>
                    )}
                  />
                );
              })}
            </RecordList>
          )
        ) : (
          <table className="wide-table">
            <thead>
              <tr>
                <th>Automotora</th>
                <th>Responsable</th>
                <th>Ubicación</th>
                <th style={{ textAlign: 'center' }}>Documentos</th>
                <th style={{ textAlign: 'center' }}>Avisos activos</th>
                <th style={{ textAlign: 'center' }}>Estado</th>
                <th>Enviado</th>
                <th style={{ width: 170, textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading ? (
                <tr><td colSpan={8}><div className="empty-state">Cargando expedientes de automotoras…</div></td></tr>
              ) : query.isError ? (
                <tr><td colSpan={8}><div className="empty-state error">Error al cargar los expedientes de automotoras.</div></td></tr>
              ) : paged.length > 0 ? (
                paged.map((d) => {
                  const actions = actionsFor(statusOf(d));
                  return (
                    <tr key={d.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <CapturerAvatar nombre={d.nombreFantasia} fotoPerfil={d.logoUrl} size={36} background="#0a2149" />
                          <div className="ad-table-title-cell">
                            <div className="ad-table-title-main">{d.nombreFantasia}</div>
                            <div className="ad-table-title-sub">{d.razonSocial || 'Sin razón social'} · {d.rutEmpresa || 'Sin RUT'}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, color: '#334155' }}>{d.responsable || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{d.email || '—'}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>{d.comuna || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{d.region || 'Chile'}</div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`status-pill ${loadedDocs(d) === DOCUMENTS.length ? 'tone-green' : 'tone-amber'}`}>{loadedDocs(d)} / {DOCUMENTS.length}</span>
                      </td>
                      <td style={{ textAlign: 'center', fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>{d.avisosActivos ?? 0}</td>
                      <td style={{ textAlign: 'center' }}>{statusPill(d)}</td>
                      <td><div style={{ fontSize: 12, color: '#334155' }}>{formatDate(d.submittedAt)}</div></td>
                      <td>
                        <div className="action-cell" style={{ justifyContent: 'center' }}>
                          <button className="action-button issue" type="button" onClick={() => setDetail(d)} title="Ver expediente completo"><UiIcon name="eye" /></button>
                          {actions.includes('aprobar') && (
                            <button className="action-button success" type="button" disabled={mutation.isPending} onClick={() => run(d, 'aprobar')} title="Aprobar automotora"><UiIcon name="check" /></button>
                          )}
                          {actions.includes('corregir') && (
                            <button className="action-button warning" type="button" disabled={mutation.isPending} onClick={() => run(d, 'corregir')} title="Solicitar corrección"><UiIcon name="refresh" /></button>
                          )}
                          {actions.includes('rechazar') && (
                            <button className="action-button delete" type="button" disabled={mutation.isPending} onClick={() => run(d, 'rechazar')} title="Rechazar expediente"><UiIcon name="shieldX" /></button>
                          )}
                          {actions.includes('suspender') && (
                            <button className="action-button delete" type="button" disabled={mutation.isPending} onClick={() => run(d, 'suspender')} title="Suspender automotora"><UiIcon name="alert" /></button>
                          )}
                          {actions.includes('reactivar') && (
                            <button className="action-button success" type="button" disabled={mutation.isPending} onClick={() => run(d, 'reactivar')} title="Reactivar automotora"><UiIcon name="refresh" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={8}><div className="empty-state">No se encontraron automotoras con los filtros aplicados.</div></td></tr>
              )}
            </tbody>
          </table>
        )}

        <div className="table-footer">
          <span>Mostrando <strong>{paged.length}</strong> de <strong>{filtered.length}</strong> automotoras</span>
          <div className="table-pager">
            <span style={{ fontSize: 12, color: '#64748b' }}>Página {currentPage} de {totalPages}</span>
            <div className="pagination subtle">
              <button type="button" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Página anterior">‹</button>
              <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} aria-label="Página siguiente">›</button>
            </div>
            <select className="input" style={{ padding: '3px 8px', fontSize: 12, width: 'auto' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} aria-label="Tamaño de página">
              <option value={10}>10 por pág.</option>
              <option value={25}>25 por pág.</option>
              <option value={50}>50 por pág.</option>
            </select>
          </div>
        </div>
      </section>

      {detail && (() => {
        const status = statusOf(detail);
        const actions = actionsFor(status);
        return (
          <div className="modal-backdrop" onClick={() => setDetail(null)}>
            <div className="modal-panel" style={{ width: 'min(720px, 96%)', maxHeight: 'min(90vh, 900px)' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <CapturerAvatar nombre={detail.nombreFantasia} fotoPerfil={detail.logoUrl} size={46} background="#0a2149" />
                  <div className="modal-title-block">
                    <h2>Expediente de automotora</h2>
                    <p>Expediente #{detail.id} &bull; {detail.nombreFantasia}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`status-pill ${STATUS_META[status].pill}`}>{STATUS_META[status].label}</span>
                  <button className="icon-button" type="button" onClick={() => setDetail(null)} aria-label="Cerrar"><UiIcon name="close" /></button>
                </div>
              </div>

              <div style={{ padding: 20, display: 'grid', gap: 18 }}>
                {detail.notasRevision && (
                  <div className="ad-appeal-banner">
                    <UiIcon name="alert" />
                    <div>
                      <strong style={{ display: 'block', fontSize: 13.5, marginBottom: 2 }}>Última observación registrada:</strong>
                      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>{detail.notasRevision}</p>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                  <div className="ad-modal-detail-card">
                    <h4><UiIcon name="building" /> La empresa</h4>
                    <dl className="ad-modal-detail-list">
                      <div className="ad-modal-detail-row"><dt>Nombre de fantasía:</dt><dd>{detail.nombreFantasia}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Razón social:</dt><dd>{detail.razonSocial || 'No informada'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>RUT:</dt><dd>{detail.rutEmpresa || 'No informado'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Giro:</dt><dd>{detail.giro || 'No informado'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Dirección:</dt><dd>{detail.direccion || 'No informada'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Comuna / Región:</dt><dd>{detail.comuna || '—'}, {detail.region || 'Chile'}</dd></div>
                    </dl>
                  </div>
                  <div className="ad-modal-detail-card">
                    <h4><UiIcon name="user" /> Contacto y actividad</h4>
                    <dl className="ad-modal-detail-list">
                      <div className="ad-modal-detail-row"><dt>Responsable:</dt><dd>{detail.responsable || 'No informado'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Correo de la cuenta:</dt><dd>{detail.email || '—'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Celular:</dt><dd>{detail.telefono || 'No informado'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Avisos activos:</dt><dd>{detail.avisosActivos ?? 0}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Enviado:</dt><dd>{formatDate(detail.submittedAt)}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Última revisión:</dt><dd>{formatDate(detail.reviewedAt)}</dd></div>
                    </dl>
                  </div>
                </div>

                <div>
                  <h4 style={{ fontSize: 13.5, fontWeight: 700, color: '#1e293b', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <UiIcon name="document" /> Documentación legal
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                    {DOCUMENTS.map((doc) => {
                      const name = detail[doc.field];
                      return (
                        <div key={doc.tipo} style={{ display: 'grid', gap: 6, padding: 12, borderRadius: 9, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                          <strong style={{ color: '#334155' }}>{doc.label}</strong>
                          <span style={{ color: name ? '#16a34a' : '#94a3b8' }}>{name || 'No cargado'}</span>
                          {name && (
                            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                              <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => void api.viewDealerDocument(detail.id, doc.tipo).catch((error: unknown) => showToast(error instanceof Error ? error.message : `No se pudo ver ${doc.label.toLowerCase()}.`))}>
                                <UiIcon name="eye" style={{ width: 13, height: 13 }} /> Ver
                              </button>
                              <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => void api.downloadDealerDocument(detail.id, doc.tipo, name).catch(() => showToast(`No se pudo descargar ${doc.label.toLowerCase()}.`))}>
                                <UiIcon name="download" style={{ width: 13, height: 13 }} /> Descargar
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button className="secondary-button" type="button" onClick={() => setDetail(null)}>Cerrar</button>
                {actions.includes('corregir') && (
                  <button className="secondary-button" type="button" style={{ color: '#d97706', borderColor: '#fed7aa' }} onClick={() => run(detail, 'corregir')}>
                    <UiIcon name="refresh" style={{ width: 15, height: 15 }} /> Solicitar corrección
                  </button>
                )}
                {actions.includes('rechazar') && (
                  <button className="secondary-button" type="button" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => run(detail, 'rechazar')}>
                    <UiIcon name="shieldX" style={{ width: 15, height: 15 }} /> Rechazar
                  </button>
                )}
                {actions.includes('suspender') && (
                  <button className="secondary-button" type="button" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => run(detail, 'suspender')}>
                    <UiIcon name="alert" style={{ width: 15, height: 15 }} /> Suspender
                  </button>
                )}
                {actions.includes('reactivar') && (
                  <button className="primary-button" type="button" disabled={mutation.isPending} onClick={() => run(detail, 'reactivar')}>
                    <UiIcon name="refresh" style={{ width: 16, height: 16 }} /> Reactivar automotora
                  </button>
                )}
                {actions.includes('aprobar') && (
                  <button className="primary-button" type="button" disabled={mutation.isPending} onClick={() => run(detail, 'aprobar')}>
                    <UiIcon name="check" style={{ width: 16, height: 16 }} /> Aprobar automotora
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {decision && (() => {
        const copy = NOTED[decision.action];
        return (
          <div className="modal-backdrop" onClick={() => setDecision(null)}>
            <div className="modal-panel" style={{ width: 'min(560px, 95%)' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title-block">
                  <h2 style={{ color: copy.danger ? '#b91c1c' : '#b45309' }}>{copy.title}</h2>
                  <p>Expediente #{decision.target.id} &bull; {decision.target.nombreFantasia}</p>
                </div>
                <button className="icon-button" type="button" onClick={() => setDecision(null)} aria-label="Cerrar"><UiIcon name="close" /></button>
              </div>

              <div style={{ padding: 20, display: 'grid', gap: 16 }}>
                <div style={{ padding: '12px 14px', background: copy.danger ? '#fef2f2' : '#fffbeb', border: `1px solid ${copy.danger ? '#fee2e2' : '#fde68a'}`, borderRadius: 8, color: copy.danger ? '#991b1b' : '#92400e', fontSize: 12.5, lineHeight: 1.45 }}>
                  {copy.help}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#1e293b', marginBottom: 6 }}>{copy.label}</label>
                  <textarea className="input" rows={4} style={{ width: '100%', resize: 'vertical' }} placeholder="Detalla el motivo: la automotora lo verá en la app y por correo…" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>

              <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button className="secondary-button" type="button" onClick={() => setDecision(null)} disabled={mutation.isPending}>Cancelar</button>
                <button
                  className="primary-button"
                  type="button"
                  style={{ background: copy.danger ? '#dc2626' : '#d97706', borderColor: copy.danger ? '#b91c1c' : '#b45309' }}
                  onClick={() => mutation.mutate({ id: decision.target.id, action: decision.action, notas: notes.trim() })}
                  disabled={mutation.isPending || !notes.trim()}
                >
                  {mutation.isPending ? 'Guardando…' : copy.confirm}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
