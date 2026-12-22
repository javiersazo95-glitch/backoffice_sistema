import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@/api/vehicleClaims';
import type { VehicleClaim, VehicleClaimFilter, VehicleClaimStatus } from '@/api/vehicleClaims';
import { estadoHttpDe, mensajeDeError } from '@/api/client';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { useIsMobile } from '@/hooks/useIsMobile';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';

type Decision = 'aprobar' | 'rechazar';

const STATUS_META: Record<VehicleClaimStatus, { label: string; pill: string; icon: string }> = {
  ESPERANDO_RESPUESTA: { label: 'Esperando respuesta', pill: 'tone-blue', icon: 'clock' },
  POR_REVISAR: { label: 'Por revisar', pill: 'tone-amber', icon: 'alert' },
  APROBADO: { label: 'Aprobado', pill: 'tone-green', icon: 'check' },
  RECHAZADO: { label: 'Rechazado', pill: 'tone-red', icon: 'shieldX' },
  CANCELADO: { label: 'Cancelado', pill: 'tone-blue', icon: 'close' },
};

const WAITING_HELP = 'Podrás decidir cuando responda quien tiene el auto o se cumplan las 48 h.';

/** Un estado que este panel no conoce se muestra tal cual y no habilita ninguna decisión. */
function metaOf(c: VehicleClaim) {
  return STATUS_META[c.estado] ?? { label: c.estado, pill: 'tone-blue', icon: 'info' };
}

function formatDate(value: string | null, withTime = false): string {
  if (!value) return 'Sin fecha';
  // Una fecha sin hora se lee como UTC y en Chile caería en el día anterior.
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (isNaN(d.getTime())) return 'Sin fecha';
  const day = { day: '2-digit', month: 'short', year: 'numeric' } as const;
  return withTime
    ? d.toLocaleString('es-CL', { ...day, hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-CL', day);
}

function timeLeft(value: string, now: number): string {
  const minutes = Math.ceil((new Date(value).getTime() - now) / 60_000);
  if (isNaN(minutes)) return 'Sin plazo informado';
  if (minutes <= 0) return 'Plazo vencido';
  if (minutes < 60) return `Quedan ${minutes} min`;
  const rest = minutes % 60;
  return `Quedan ${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

const SIGNATURE_META: Record<string, { label: string; pill: string }> = {
  VALIDA: { label: 'Firma válida', pill: 'tone-green' },
  SIN_FIRMA: { label: 'Sin firma electrónica', pill: 'tone-red' },
  DESCONOCIDA: { label: 'Firma no reconocida', pill: 'tone-amber' },
  PRUEBA: { label: 'Certificado de prueba', pill: 'tone-blue' },
};

function vehicleLabel(c: VehicleClaim): string {
  return [c.marca, c.modelo, c.anio].filter(Boolean).join(' ') || 'Auto sin datos';
}

/** Qué contestó quien tiene el auto o, si aún no contesta, cuánto le queda. */
function answerOf(c: VehicleClaim, now: number): { label: string; pill: string } {
  if (c.verificacion) return { label: 'No aplica', pill: 'tone-blue' };
  if (c.respuesta === 'ENTREGA') return { label: 'Entrega el auto', pill: 'tone-green' };
  if (c.respuesta === 'DISPUTA') return { label: 'Dice que es suyo', pill: 'tone-red' };
  if (c.estado === 'ESPERANDO_RESPUESTA') return { label: timeLeft(c.respondeHasta, now), pill: 'tone-blue' };
  return { label: 'No respondió', pill: 'tone-amber' };
}

const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

async function openCertificate(c: VehicleClaim) {
  try {
    await api.viewVehicleClaimCertificate(c.id);
  } catch (error) {
    const status = estadoHttpDe(error);
    showToast(status === 404 ? 'Este reclamo no tiene certificado.'
      : status !== null ? 'No se pudo abrir el certificado.'
        : mensajeDeError(error, 'No se pudo abrir el certificado.'));
  }
}

function Plate({ value, large = false }: { value: string; large?: boolean }) {
  return (
    <span style={{ display: 'inline-block', flexShrink: 0, padding: large ? '6px 14px' : '3px 9px', border: '2px solid #1e293b', borderRadius: 6, background: '#fff', color: '#0f172a', fontWeight: 800, fontSize: large ? 20 : 13.5, letterSpacing: 1.5, whiteSpace: 'nowrap' }}>
      {value}
    </span>
  );
}

function VerifiedPill() {
  return (
    <span className="status-pill tone-green" style={{ gap: 4 }} title="Esta cuenta ya acreditó ser dueña del auto">
      <UiIcon name="shieldCheck" style={{ width: 12, height: 12 }} /> Dueño verificado
    </span>
  );
}

function RobberyPill() {
  return (
    <span className="status-pill tone-red" style={{ gap: 4 }} title="El certificado menciona un encargo por robo">
      <UiIcon name="alert" style={{ width: 12, height: 12 }} /> Encargo por robo
    </span>
  );
}

const ROBBERY_HELP = 'El certificado menciona un encargo por robo o es anterior a uno rechazado por eso. Compruébalo en autoseguro.gob.cl antes de decidir.';

/**
 * Reclamos de patente: alguien dice ser dueño de un auto que ya está en el Garage de otra cuenta. Quien lo tiene hoy
 * dispone de 48 h para responder; después el equipo revisa el certificado y decide si el auto cambia de Garage.
 */
export default function PatenteValidationTab() {
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<VehicleClaimFilter>('ABIERTAS');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [decision, setDecision] = useState<{ target: VehicleClaim; action: Decision } | null>(null);
  const [notes, setNotes] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const openQuery = useQuery({ queryKey: ['vehicle-claims', 'ABIERTAS'], queryFn: () => api.listVehicleClaims('ABIERTAS') });
  const closedQuery = useQuery({ queryKey: ['vehicle-claims', 'RESUELTAS'], queryFn: () => api.listVehicleClaims('RESUELTAS') });
  const query = filter === 'ABIERTAS' ? openQuery : closedQuery;
  const claims = query.data;
  const detail = [...(openQuery.data ?? []), ...(closedQuery.data ?? [])].find((c) => c.id === detailId) ?? null;

  const mutation = useMutation({
    mutationFn: ({ id, action, notas }: { id: number; action: Decision; notas: string }) => (
      action === 'aprobar' ? api.approveVehicleClaim(id) : api.rejectVehicleClaim(id, notas)
    ),
    onSuccess: (result, { action }) => {
      showToast(result.verificacion
        ? (action === 'aprobar' ? '✓ Dueño verificado.' : 'Verificación rechazada.')
        : action === 'aprobar' ? '✓ Reclamo aprobado: el auto cambió de Garage.' : 'Reclamo rechazado: el auto sigue donde estaba.');
      setDecision(null);
      setDetailId(null);
      setNotes('');
    },
    onError: (error: unknown) => showToast(mensajeDeError(error, 'No se pudo registrar la decisión.')),
    // También al fallar: el caso pudo cambiar de estado mientras se revisaba.
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['vehicle-claims'] }); },
  });

  const count = (data: VehicleClaim[] | undefined, status?: VehicleClaimStatus) => (
    data ? String(status ? data.filter((c) => c.estado === status).length : data.length) : '—'
  );

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const plateTerm = compact(term);
    return (claims ?? [])
      .filter((c) => !term
        || (plateTerm !== '' && compact(c.patente).includes(plateTerm))
        || [vehicleLabel(c), c.solicitante.nombre, c.solicitante.email, c.actual.nombre, c.actual.email, String(c.id)]
          .some((value) => (value || '').toLowerCase().includes(term)))
      // Primero lo que ya se puede decidir; el resto conserva el orden del servidor.
      .sort((a, b) => Number(b.estado === 'POR_REVISAR') - Number(a.estado === 'POR_REVISAR'));
  }, [claims, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const emptyText = searchTerm.trim()
    ? 'Ningún reclamo coincide con la búsqueda.'
    : filter === 'ABIERTAS' ? 'No hay reclamos de patente abiertos.' : 'Aún no hay reclamos resueltos.';

  const decide = (target: VehicleClaim, action: Decision) => {
    setNotes('');
    setDecision({ target, action });
  };
  const closeDecision = () => { if (!mutation.isPending) setDecision(null); };

  const filterButton = (value: VehicleClaimFilter, label: string, total: string) => (
    <button type="button" className={filter === value ? 'primary-button' : 'secondary-button'} aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>
      {label} ({total})
    </button>
  );

  const statusPill = (c: VehicleClaim) => {
    const meta = metaOf(c);
    return (
      <span className={`status-pill ${meta.pill}`} style={{ gap: 5 }}>
        <UiIcon name={meta.icon} style={{ width: 13, height: 13 }} />
        {meta.label}
      </span>
    );
  };

  const answerPill = (c: VehicleClaim) => {
    const answer = answerOf(c, now);
    return <span className={`status-pill ${answer.pill}`}>{answer.label}</span>;
  };

  return (
    <div className="ad-validation-workspace">
      <div className="metric-grid compact publicidad-metric-grid">
        <div className="metric-card">
          <div className="metric-icon amber"><UiIcon name="alert" /></div>
          <div><h3>Por revisar</h3><strong>{count(openQuery.data, 'POR_REVISAR')}</strong><p className="metric-description">Listos para decidir</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon blue"><UiIcon name="clock" /></div>
          <div><h3>Esperando respuesta</h3><strong>{count(openQuery.data, 'ESPERANDO_RESPUESTA')}</strong><p className="metric-description">Dentro de las 48 h</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon green"><UiIcon name="check" /></div>
          <div><h3>Aprobados</h3><strong>{count(closedQuery.data, 'APROBADO')}</strong><p className="metric-description">El auto cambió de Garage</p></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon red"><UiIcon name="shieldX" /></div>
          <div><h3>Rechazados</h3><strong>{count(closedQuery.data, 'RECHAZADO')}</strong><p className="metric-description">El auto siguió donde estaba</p></div>
        </div>
      </div>

      <div className="notice">
        <p>
          <UiIcon name="info" />
          <span>
            Alguien dice ser dueño de un auto que <strong>ya está en el Garage de otra cuenta</strong>. Quien lo tiene hoy dispone de 48 h para responder; luego revisa el certificado y decide. También llegan los <strong>certificados de dueño cuya firma no se validó sola o que mencionan un encargo por robo</strong>.
          </span>
        </p>
      </div>

      <section className="table-shell">
        <div className="table-toolbar mb-toolbar" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="input"
            type="search"
            placeholder="Buscar por patente, auto, nombre o correo…"
            aria-label="Buscar reclamos de patente"
            style={{ flex: 1, minWidth: 220 }}
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
          />
          <div className="caja-filter-buttons" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {filterButton('ABIERTAS', 'Abiertas', count(openQuery.data))}
            {filterButton('RESUELTAS', 'Resueltas', count(closedQuery.data))}
          </div>
        </div>

        {isMobile ? (
          query.isError ? (
            <EmptyState tone="error" icon="alert" title="Error al cargar" description="No se pudieron cargar los reclamos de patente." />
          ) : (
            <RecordList
              loading={query.isLoading}
              ariaLabel="Reclamos de patente"
              empty={<EmptyState icon="shieldCheck" title="Sin reclamos" description={emptyText} />}
            >
              {paged.map((c) => (
                <RecordCard
                  key={c.id}
                  title={<Plate value={c.patente} />}
                  subtitle={vehicleLabel(c)}
                  badge={statusPill(c)}
                  tone={c.estado === 'POR_REVISAR' ? 'warning' : 'default'}
                  meta={[
                    { label: 'La reclama', value: c.solicitante.nombre || c.solicitante.email },
                    { label: 'La tiene hoy', value: c.verificacion ? 'La misma cuenta (verifica su auto)' : `${c.actual.nombre || c.actual.email}${c.actual.verificado ? ' (verificado)' : ''}` },
                    ...(c.certificadoEncargo ? [{ label: 'Alerta', value: 'Encargo por robo' }] : []),
                    { label: 'Respuesta', value: answerOf(c, now).label },
                    { label: 'Creado', value: formatDate(c.creadoAt) },
                  ]}
                  onPress={() => setDetailId(c.id)}
                  actions={(
                    <button type="button" className="mb-action" onClick={() => setDetailId(c.id)}>
                      <UiIcon name="eye" />
                      Ver caso
                    </button>
                  )}
                />
              ))}
            </RecordList>
          )
        ) : (
          <table className="wide-table">
            <thead>
              <tr>
                <th>Patente y auto</th>
                <th>La reclama</th>
                <th>La tiene hoy</th>
                <th style={{ textAlign: 'center' }}>Respuesta</th>
                <th style={{ textAlign: 'center' }}>Estado</th>
                <th>Creado</th>
                <th style={{ width: 170, textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading ? (
                <tr><td colSpan={7}><div className="empty-state">Cargando reclamos de patente…</div></td></tr>
              ) : query.isError ? (
                <tr><td colSpan={7}><div className="empty-state error">Error al cargar los reclamos de patente.</div></td></tr>
              ) : paged.length > 0 ? (
                paged.map((c) => {
                  const open = c.estado === 'POR_REVISAR' || c.estado === 'ESPERANDO_RESPUESTA';
                  const blocked = c.estado !== 'POR_REVISAR';
                  return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ display: 'grid', gap: 5, justifyItems: 'start' }}>
                          <Plate value={c.patente} />
                          <div className="ad-table-title-sub">{vehicleLabel(c)}</div>
                          {c.certificadoEncargo && <RobberyPill />}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>{c.solicitante.nombre || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{c.solicitante.email}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>{c.verificacion ? 'La misma cuenta' : c.actual.nombre || '—'}</div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{c.verificacion ? 'Verifica que es suyo' : c.actual.email}</div>
                        {c.actual.verificado && <div style={{ marginTop: 4 }}><VerifiedPill /></div>}
                      </td>
                      <td style={{ textAlign: 'center' }}>{answerPill(c)}</td>
                      <td style={{ textAlign: 'center' }}>{statusPill(c)}</td>
                      <td><div style={{ fontSize: 12, color: '#334155' }}>{formatDate(c.creadoAt)}</div></td>
                      <td>
                        <div className="action-cell" style={{ justifyContent: 'center' }}>
                          <button className="action-button issue" type="button" onClick={() => setDetailId(c.id)} title="Ver caso completo" aria-label="Ver caso completo"><UiIcon name="eye" /></button>
                          {open && (
                            <>
                              <button className="action-button success" type="button" disabled={blocked || mutation.isPending} onClick={() => decide(c, 'aprobar')} title={blocked ? WAITING_HELP : 'Aprobar reclamo'} aria-label="Aprobar reclamo"><UiIcon name="check" /></button>
                              <button className="action-button delete" type="button" disabled={blocked || mutation.isPending} onClick={() => decide(c, 'rechazar')} title={blocked ? WAITING_HELP : 'Rechazar reclamo'} aria-label="Rechazar reclamo"><UiIcon name="shieldX" /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={7}><div className="empty-state">{emptyText}</div></td></tr>
              )}
            </tbody>
          </table>
        )}

        <div className="table-footer">
          <span>Mostrando <strong>{paged.length}</strong> de <strong>{filtered.length}</strong> reclamos</span>
          <div className="table-pager">
            <span style={{ fontSize: 12, color: '#64748b' }}>Página {currentPage} de {totalPages}</span>
            <div className="pagination subtle">
              <button type="button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} aria-label="Página anterior">‹</button>
              <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)} aria-label="Página siguiente">›</button>
            </div>
            <select className="input" style={{ padding: '3px 8px', fontSize: 12, width: 'auto' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} aria-label="Tamaño de página">
              <option value={10}>10 por pág.</option>
              <option value={25}>25 por pág.</option>
              <option value={50}>50 por pág.</option>
            </select>
          </div>
        </div>
      </section>

      {detail && !decision && (() => {
        const open = detail.estado === 'POR_REVISAR' || detail.estado === 'ESPERANDO_RESPUESTA';
        const blocked = detail.estado !== 'POR_REVISAR';
        const signature = detail.certificadoFirma ? SIGNATURE_META[detail.certificadoFirma] : undefined;
        return (
          <div className="modal-backdrop" onClick={() => setDetailId(null)}>
            <div className="modal-panel" role="dialog" aria-modal="true" aria-label={`Reclamo de la patente ${detail.patente}`} style={{ width: 'min(720px, 96%)', maxHeight: 'min(90vh, 900px)' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flexWrap: 'wrap' }}>
                  <Plate value={detail.patente} large={!isMobile} />
                  <div className="modal-title-block">
                    <h2>{vehicleLabel(detail)}</h2>
                    <p>{detail.verificacion ? 'Verificación de dueño' : 'Reclamo'} #{detail.id} &bull; {formatDate(detail.creadoAt, true)}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!isMobile && statusPill(detail)}
                  <button className="icon-button" type="button" onClick={() => setDetailId(null)} aria-label="Cerrar"><UiIcon name="close" /></button>
                </div>
              </div>

              <div style={{ padding: 20, display: 'grid', gap: 18 }}>
                {isMobile && <div>{statusPill(detail)}</div>}
                {detail.certificadoEncargo && (
                  <div role="alert" style={{ padding: '12px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, color: '#991b1b', fontSize: 13, lineHeight: 1.45 }}>
                    <strong>Encargo por robo.</strong> {ROBBERY_HELP}
                  </div>
                )}
                {detail.notas && (
                  <div className="ad-appeal-banner">
                    <UiIcon name="alert" />
                    <div>
                      <strong style={{ display: 'block', fontSize: 13.5, marginBottom: 2 }}>Motivo registrado:</strong>
                      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.notas}</p>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                  <div className="ad-modal-detail-card">
                    <h4><UiIcon name="user" /> {detail.verificacion ? 'Pide verificar su auto' : 'La reclama'}</h4>
                    <dl className="ad-modal-detail-list">
                      <div className="ad-modal-detail-row"><dt>Nombre:</dt><dd>{detail.solicitante.nombre || '—'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Correo:</dt><dd style={{ overflowWrap: 'anywhere' }}>{detail.solicitante.email}</dd></div>
                    </dl>
                  </div>
                  {!detail.verificacion && <div className="ad-modal-detail-card">
                    <h4><UiIcon name="home" /> La tiene hoy en su Garage</h4>
                    <dl className="ad-modal-detail-list">
                      <div className="ad-modal-detail-row"><dt>Nombre:</dt><dd>{detail.actual.nombre || '—'}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Correo:</dt><dd style={{ overflowWrap: 'anywhere' }}>{detail.actual.email}</dd></div>
                      <div className="ad-modal-detail-row"><dt>Propiedad:</dt><dd>{detail.actual.verificado ? <VerifiedPill /> : 'Sin verificar'}</dd></div>
                    </dl>
                  </div>}
                </div>

                {!detail.verificacion && <div className="ad-modal-detail-card">
                  <h4><UiIcon name="message" /> Respuesta de quien la tiene</h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12.5, color: '#64748b' }}>
                    {answerPill(detail)}
                    <span>{detail.respuesta ? formatDate(detail.respondidaAt, true) : `Plazo: ${formatDate(detail.respondeHasta, true)}`}</span>
                  </div>
                  {detail.respuestaDetalle && (
                    <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.45, color: '#334155', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.respuestaDetalle}</p>
                  )}
                </div>}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: 12, borderRadius: 9, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12.5 }}>
                  <div>
                    <strong style={{ display: 'block', color: '#334155' }}>Certificado del auto</strong>
                    <span style={{ color: '#64748b' }}>Fecha: {formatDate(detail.certificadoFecha)}{detail.certificadoFolio ? ` · Folio ${detail.certificadoFolio}` : ''}</span>
                    <span style={{ display: 'block', color: '#64748b' }}>Antes de aprobar, comprueba el folio en registrocivil.cl.</span>
                    {signature && <div style={{ marginTop: 6 }}><span className={`status-pill ${signature.pill}`}>{signature.label}</span></div>}
                  </div>
                  <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => void openCertificate(detail)}>
                    <UiIcon name="eye" style={{ width: 13, height: 13 }} /> Ver certificado
                  </button>
                </div>

                {detail.estado === 'ESPERANDO_RESPUESTA' && (
                  <div className="notice"><p><UiIcon name="clock" /><span>{WAITING_HELP}</span></p></div>
                )}
                {!open && <span style={{ fontSize: 12.5, color: '#64748b' }}>Resuelto: {formatDate(detail.resueltoAt, true)}</span>}
              </div>

              <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button className="secondary-button" type="button" onClick={() => setDetailId(null)}>Cerrar</button>
                {open && (
                  <>
                    <button className="secondary-button" type="button" style={{ color: '#dc2626', borderColor: '#fecaca' }} disabled={blocked} title={blocked ? WAITING_HELP : undefined} onClick={() => decide(detail, 'rechazar')}>
                      <UiIcon name="shieldX" style={{ width: 15, height: 15 }} /> Rechazar
                    </button>
                    <button className="primary-button" type="button" disabled={blocked} title={blocked ? WAITING_HELP : undefined} onClick={() => decide(detail, 'aprobar')}>
                      <UiIcon name="check" style={{ width: 16, height: 16 }} /> Aprobar
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {decision && (() => {
        const { target, action } = decision;
        const rejecting = action === 'rechazar';
        const claimant = target.solicitante.nombre || target.solicitante.email;
        const holder = target.actual.nombre || target.actual.email;
        return (
          <div className="modal-backdrop" onClick={closeDecision}>
            <div className="modal-panel" role="dialog" aria-modal="true" aria-label={rejecting ? 'Rechazar reclamo' : 'Aprobar reclamo'} style={{ width: 'min(560px, 95%)' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title-block">
                  <h2 style={{ color: rejecting ? '#b91c1c' : '#15803d' }}>{target.verificacion ? (rejecting ? 'Rechazar verificación' : 'Aprobar verificación') : rejecting ? 'Rechazar reclamo' : 'Aprobar reclamo'}</h2>
                  <p>{target.patente} &bull; {vehicleLabel(target)}</p>
                </div>
                <button className="icon-button" type="button" onClick={closeDecision} disabled={mutation.isPending} aria-label="Cerrar"><UiIcon name="close" /></button>
              </div>

              <div style={{ padding: 20, display: 'grid', gap: 16 }}>
                <div style={{ padding: '12px 14px', background: rejecting ? '#fef2f2' : '#f0fdf4', border: `1px solid ${rejecting ? '#fee2e2' : '#bbf7d0'}`, borderRadius: 8, color: rejecting ? '#991b1b' : '#166534', fontSize: 13, lineHeight: 1.45 }}>
                  {target.verificacion
                    ? (rejecting ? <><strong>{claimant}</strong> no quedará como dueño verificado.</> : <><strong>{claimant}</strong> quedará como dueño verificado y podrá vender o traspasar el auto.</>)
                    : rejecting
                    ? <>El auto se queda en el Garage de <strong>{holder}</strong>.</>
                    : <>El auto pasa al Garage de <strong>{claimant}</strong> con su historial. <strong>{holder}</strong> dejará de tenerlo.</>}
                </div>
                {!rejecting && target.certificadoEncargo && (
                  <div role="alert" style={{ padding: '12px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, color: '#991b1b', fontSize: 12.5, lineHeight: 1.45 }}>
                    {ROBBERY_HELP}
                  </div>
                )}
                {!rejecting && target.actual.verificado && (
                  <div style={{ padding: '12px 14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, color: '#92400e', fontSize: 12.5, lineHeight: 1.45 }}>
                    Ojo: {holder} ya es dueño verificado de este auto.
                  </div>
                )}
                {rejecting && (
                  <div>
                    <label htmlFor="patente-motivo" style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#1e293b', marginBottom: 6 }}>Motivo del rechazo (obligatorio):</label>
                    <textarea id="patente-motivo" className="input" rows={4} maxLength={500} style={{ width: '100%', resize: 'vertical' }} placeholder="Ej.: el certificado no corresponde a esta patente." value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                )}
              </div>

              <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button className="secondary-button" type="button" onClick={closeDecision} disabled={mutation.isPending}>Cancelar</button>
                <button
                  className="primary-button"
                  type="button"
                  style={rejecting ? { background: '#dc2626', borderColor: '#b91c1c' } : undefined}
                  onClick={() => mutation.mutate({ id: target.id, action, notas: notes.trim() })}
                  disabled={mutation.isPending || (rejecting && !notes.trim())}
                >
                  {mutation.isPending ? 'Guardando…' : rejecting ? 'Confirmar rechazo' : 'Confirmar aprobación'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
