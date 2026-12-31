import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { decideDealer, downloadDealerDocument, getDealerPapers, getDealerProfile, viewDealerDocument, viewDealerPaper, type DealerDocumentType, type DealerTracking } from '@/api/dealers';
import { ETIQUETA_PERFIL } from '@/api/pedidosCuenta';
import { resolveProfileImageUrl } from '@/api/client';
import AccesoCuenta from '@/components/shared/AccesoCuenta';
import Badge from '@/components/shared/Badge';
import EtiquetaPlan, { AvisoCancelacionPlan } from '@/components/shared/EtiquetaPlan';
import BotonVolver from '@/components/shared/BotonVolver';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { getWorkshopStatusLabel, getWorkshopStatusTone } from '@/components/workshops/status';

export type DealerProfileTab = 'flota' | 'papeles' | 'reportes' | 'tiendita';

const LISTADO = '/confianza/sellers?tab=automotoras';
const PAGINA = 6;

const ESTADO_AVISO: Record<string, [string, string]> = {
  ACTIVO: ['Publicado', 'green'],
  PAUSADO: ['Pausado', 'amber'],
  VENDIDO: ['Vendido', 'blue'],
};

const DOCUMENTOS: Array<{ tipo: DealerDocumentType; etiqueta: string; campo: 'documentoIdentidadNombre' | 'inicioActividadesNombre' | 'patenteMunicipalNombre' }> = [
  { tipo: 'identidad', etiqueta: 'Identidad / RUT', campo: 'documentoIdentidadNombre' },
  { tipo: 'inicio-actividades', etiqueta: 'Inicio de actividades (SII)', campo: 'inicioActividadesNombre' },
  { tipo: 'patente-municipal', etiqueta: 'Patente municipal', campo: 'patenteMunicipalNombre' },
];

function SectionHeader({ icon, title, count, tone = 'blue' }: { icon: string; title: string; count?: string; tone?: 'blue' | 'violet' | 'red' | 'green' | 'amber' }) {
  return (
    <div className="seller-profile-section-header">
      <span className={`seller-profile-section-icon ${tone}`}><UiIcon name={icon} /></span>
      <h3>{title}</h3>
      {count ? <span className="seller-profile-section-count">{count}</span> : null}
    </div>
  );
}

function InfoStat({ label, value, sub, className = '' }: { label: string; value: string | number; sub?: string; className?: string }) {
  return (
    <div className={`seller-profile-info-stat ${className}`.trim()}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub ? <small>{sub}</small> : null}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="row-sub" style={{ padding: '12px 0' }}>{text}</p>;
}

function Paginas({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const totalPages = Math.ceil(total / PAGINA);
  if (totalPages <= 1) return null;
  return (
    <div className="pagination compact-pagination seller-profile-pagination">
      <span>Mostrando {page * PAGINA + 1} a {Math.min((page + 1) * PAGINA, total)} de {total}</span>
      <div className="page-buttons">
        <button className="page-button page-prev" type="button" onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Página anterior"><UiIcon name="arrowRight" /></button>
        {Array.from({ length: totalPages }, (_, i) => i).map((i) => (
          <button key={i} className={`page-button ${i === page ? 'active' : ''}`} type="button" onClick={() => onPage(i)}>{i + 1}</button>
        ))}
        <button className="page-button" type="button" onClick={() => onPage(page + 1)} disabled={page === totalPages - 1} aria-label="Página siguiente"><UiIcon name="arrowRight" /></button>
      </div>
    </div>
  );
}

/**
 * Ficha de la automotora (mismo diseño que la de tiendas y talleres): expediente, acreditación y suspensión, métricas de su
 * flota, documentos y su actividad: avisos de autos, reportes recibidos y compras en la Tiendita.
 */
export default function DealerProfile({ id, initialTab = 'flota', fallback }: { id: number; initialTab?: DealerProfileTab; fallback?: DealerTracking }) {
  const [tab, setTab] = useState<DealerProfileTab>(initialTab);
  const [page, setPage] = useState(0);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [accionError, setAccionError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({ queryKey: ['dealer-profile', id], queryFn: () => getDealerProfile(id) });
  const papelesQuery = useQuery({ queryKey: ['dealer-papers', id], queryFn: () => getDealerPapers(id) });
  const papeles = papelesQuery.data ?? [];
  const refrescar = () => {
    void queryClient.invalidateQueries({ queryKey: ['dealer-profile', id] });
    void queryClient.invalidateQueries({ queryKey: ['dealers'] });
  };
  const errorDe = (err: unknown, fallbackText: string) =>
    (err as { response?: { data?: { message?: string } } }).response?.data?.message || fallbackText;
  const suspender = useMutation({
    mutationFn: (texto: string) => decideDealer(id, 'suspender', texto),
    onSuccess: () => { setSuspendOpen(false); setMotivo(''); setAccionError(null); showToast('Automotora suspendida: sus avisos activos quedaron en pausa.'); refrescar(); },
    onError: (err) => setAccionError(errorDe(err, 'No se pudo suspender la automotora.')),
  });
  const reactivar = useMutation({
    mutationFn: () => decideDealer(id, 'reactivar'),
    onSuccess: () => { setAccionError(null); showToast('Automotora reactivada.'); refrescar(); },
    onError: (err) => setAccionError(errorDe(err, 'No se pudo reactivar la automotora.')),
  });

  const resumen = data?.resumen ?? fallback;
  if (!resumen) {
    return (
      <>
        <BotonVolver listado={LISTADO} />
        <p className="row-sub">{isError ? 'No se pudo cargar la ficha de la automotora.' : isLoading ? 'Cargando la automotora…' : 'Esa automotora no existe.'}</p>
      </>
    );
  }

  const a = resumen.automotora;
  const panel = data?.panel ?? null;
  const logo = a.logoUrl ?? resumen.userProfileUrl;
  const foto = logo ? resolveProfileImageUrl(logo) : null;
  const docsCargados = DOCUMENTOS.filter((d) => a[d.campo]).length;
  const flota = panel?.flota ?? [];
  const reportes = data?.reportes ?? [];
  const compras = data?.compras ?? [];
  const pagadas = compras.filter((c) => c.estado === 'PAGADO');
  const tabs: Array<{ key: DealerProfileTab; label: string; count: number }> = [
    { key: 'flota', label: 'Flota y avisos', count: flota.length },
    { key: 'papeles', label: 'Papeles de autos', count: papeles.length },
    { key: 'reportes', label: 'Reportes', count: reportes.length },
    { key: 'tiendita', label: 'Compras en la Tiendita', count: compras.length },
  ];
  const corte = <T,>(rows: T[]) => rows.slice(page * PAGINA, (page + 1) * PAGINA);
  const fallo = (accion: string, etiqueta: string) => (error: unknown) =>
    showToast(error instanceof Error ? error.message : `No se pudo ${accion} ${etiqueta.toLowerCase()}.`);

  return (
    <div className="seller-profile-pagina">
      <div className="seller-profile-modal seller-profile-modal--pagina">
        <div className="seller-profile-barra">
          <div className="seller-profile-breadcrumbs">
            <a href={`${import.meta.env.BASE_URL}confianza/sellers?tab=automotoras`}>Automotoras</a>
            <UiIcon name="arrowRight" />
            <strong>{a.nombreFantasia}</strong>
          </div>
          <BotonVolver listado={LISTADO} />
        </div>
        <div className="seller-profile-layout">
          <aside className="seller-profile-sidebar">
            <div className="seller-profile-card">
              <div className={`seller-profile-avatar logo-${a.id % 8}`}>
                {foto ? <img src={foto} alt={a.nombreFantasia} /> : a.nombreFantasia.substring(0, 2).toUpperCase()}
              </div>
              <h2>{a.nombreFantasia}</h2>
              <span className="seller-profile-id">Automotora #{a.id}</span>
              <div className="seller-profile-subinfo">
                {a.razonSocial && <span><UiIcon name="building" /> {a.razonSocial}</span>}
                <span><UiIcon name="users" /> RUT {a.rutEmpresa ?? 'sin dato'}</span>
                {a.giro && <span><UiIcon name="clipboard" /> Giro: {a.giro}</span>}
                <span><UiIcon name="home" /> {[a.direccion, a.comuna, a.region].filter(Boolean).join(', ') || 'Sin dirección'}</span>
                {a.email && <span><UiIcon name="mail" /> {a.email}</span>}
                {a.responsable && <span><UiIcon name="users" /> Responsable: {a.responsable}</span>}
                {a.telefono && <span><UiIcon name="smartphone" /> Teléfono: {a.telefono}</span>}
              </div>
              <div className="seller-profile-badges">
                <Badge text={getWorkshopStatusLabel(a.estado)} variant={getWorkshopStatusTone(a.estado)} />
                <Badge text={resumen.cuentaActiva ? 'Cuenta activa' : 'Cuenta inactiva'} variant={resumen.cuentaActiva ? 'green' : 'red'} />
                <EtiquetaPlan plan={resumen.plan} />
                {pagadas.length > 0 && <Badge text="Compra en la Tiendita" variant="violet" />}
              </div>
            </div>

            <div className="seller-profile-quick-panel">
              <SectionHeader icon="lock" title="Acceso de la cuenta" />
              <AccesoCuenta key={a.usuarioId} usuarioId={a.usuarioId} nombre={a.nombreFantasia} />
            </div>

            {(a.estado === 'APROBADO' || a.estado === 'SUSPENDIDO') && (
              <div className="seller-profile-quick-panel">
                <SectionHeader icon="shield" title="Suspensión" tone="red" />
                {a.estado === 'SUSPENDIDO' ? (
                  <>
                    <p className="row-sub">Suspendida: sus avisos activos quedaron en pausa y no puede publicar.{a.notasRevision ? ` Motivo: ${a.notasRevision}` : ''}</p>
                    <button className="secondary-button" type="button" disabled={reactivar.isPending}
                      onClick={() => { if (window.confirm('¿Levantar la suspensión de esta automotora?')) reactivar.mutate(); }}>
                      {reactivar.isPending ? 'Reactivando…' : 'Reactivar automotora'}
                    </button>
                  </>
                ) : suspendOpen ? (
                  <>
                    <label className="row-sub" htmlFor="dealer-suspend-reason">Motivo (se le informa a la automotora):</label>
                    <textarea id="dealer-suspend-reason" className="textarea" rows={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                    <button className="primary-button" type="button" disabled={suspender.isPending}
                      onClick={() => {
                        const texto = motivo.trim();
                        if (!texto) { setAccionError('Indica el motivo: se le informa a la automotora.'); return; }
                        if (!window.confirm('¿Suspender esta automotora? Sus avisos activos quedarán en pausa.')) return;
                        setAccionError(null);
                        suspender.mutate(texto);
                      }}>
                      {suspender.isPending ? 'Suspendiendo…' : 'Confirmar suspensión'}
                    </button>
                    <button className="secondary-button" type="button" onClick={() => { setSuspendOpen(false); setAccionError(null); }}>Cancelar</button>
                  </>
                ) : (
                  <button className="secondary-button" type="button" onClick={() => setSuspendOpen(true)}>Suspender automotora</button>
                )}
                {accionError && <p className="row-sub" role="alert" style={{ color: '#dc2626' }}>{accionError}</p>}
              </div>
            )}

            <div className="seller-profile-quick-panel">
              <SectionHeader icon="shield" title="Resumen rápido" tone="violet" />
              <InfoStat label="Reportes recibidos" value={resumen.reportes} />
              <InfoStat label="Avisos activos" value={resumen.avisosActivos} />
              <InfoStat label="Autos vendidos" value={resumen.vendidos} />
              <InfoStat label="Gastado en la Tiendita" value={formatCurrency(resumen.montoTiendita)} />
            </div>

            <div className="seller-profile-footer-info">
              <span>Ingreso el {resumen.createdAt ? formatDate(resumen.createdAt) : 'sin fecha'}</span>
              <strong>Última revisión: {resumen.ultimaActividad ? formatDate(resumen.ultimaActividad) : 'sin datos'}</strong>
            </div>
          </aside>

          <main className="seller-profile-main">
            {isError && <p className="row-sub">No se pudo cargar toda la ficha de la automotora.</p>}
            {isLoading && <p className="row-sub">Cargando ficha de la automotora...</p>}

            <AvisoCancelacionPlan plan={resumen.plan} />

            <section className="seller-profile-metric-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              <InfoStat className="seller-profile-metric-stat" label="Acreditación" value={getWorkshopStatusLabel(a.estado)}
                sub={a.reviewedAt ? `Revisada el ${formatDate(a.reviewedAt)}` : a.submittedAt ? `Enviada el ${formatDate(a.submittedAt)}` : 'Sin solicitud enviada'} />
              <InfoStat className="seller-profile-metric-stat" label="Avisos publicados" value={panel ? `${panel.cupos.avisos} / ${panel.cupos.avisosMax}` : resumen.avisosActivos}
                sub={panel ? `${panel.conteos.pausados} pausados · ${panel.conteos.sinPublicar} sin publicar` : `${resumen.avisosPausados} pausados`} />
              <InfoStat className="seller-profile-metric-stat" label="Vendidos" value={resumen.vendidos} sub="Autos marcados como vendidos" />
              <InfoStat className="seller-profile-metric-stat" label="Documentos" value={`${docsCargados} / ${DOCUMENTOS.length}`} sub="Cargados" />
            </section>

            <section className="seller-profile-metric-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              <InfoStat className="seller-profile-metric-stat" label="Vistas (30 días)" value={panel?.totales.vistas30d ?? '—'} sub={panel ? `${panel.totales.vistas7d} en 7 días` : undefined} />
              <InfoStat className="seller-profile-metric-stat" label="Favoritos" value={panel?.totales.favoritos ?? '—'} sub="Personas que guardaron sus avisos" />
              <InfoStat className="seller-profile-metric-stat" label="Ofertas recibidas" value={panel?.totales.ofertasRecibidas ?? '—'}
                sub={panel ? `${panel.totales.ofertasPorResponder} por responder` : undefined} />
              <InfoStat className="seller-profile-metric-stat" label="Mensajes" value={panel?.totales.mensajes ?? '—'}
                sub={panel ? `${panel.totales.mensajesSinLeer} sin leer · ${panel.totales.preguntasSinResponder} preguntas sin responder` : undefined} />
            </section>

            {a.notasRevision && a.estado !== 'SUSPENDIDO' && (
              <p className="row-sub"><strong>Notas de la revisión:</strong> {a.notasRevision}</p>
            )}

            <section className="seller-profile-content-grid">
              <div className="seller-profile-panel documents-panel" style={{ gridArea: 'auto', gridColumn: '1 / -1' }}>
                <SectionHeader icon="document" title="Documentos de la automotora" count={`${docsCargados}/${DOCUMENTOS.length}`} tone="amber" />
                {a.submittedAt && <p className="row-sub" style={{ margin: '0 0 8px' }}>Enviados el {formatDate(a.submittedAt)}.</p>}
                <div className="table-wrap" style={{ overflowX: 'auto' }}>
                  <table className="wide-table seller-profile-table" style={{ tableLayout: 'auto', minWidth: 560 }}>
                    <thead><tr><th>Documento</th><th>Archivo</th><th>Estado</th><th style={{ textAlign: 'right' }}>Acciones</th></tr></thead>
                    <tbody>
                      {DOCUMENTOS.map((doc) => {
                        const nombre = a[doc.campo];
                        return (
                          <tr key={doc.tipo}>
                            <td style={{ whiteSpace: 'normal' }}><strong>{doc.etiqueta}</strong><div className="row-sub">Obligatorio</div></td>
                            <td style={{ overflowWrap: 'anywhere', minWidth: 130 }}>{nombre || '—'}</td>
                            <td><Badge text={nombre ? 'Cargado' : 'Pendiente'} variant={nombre ? 'green' : 'amber'} /></td>
                            <td style={{ textAlign: 'right' }}>
                              {nombre ? (
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                  <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }}
                                    onClick={() => void viewDealerDocument(a.id, doc.tipo).catch(fallo('ver', doc.etiqueta))}>
                                    <UiIcon name="eye" style={{ width: 13, height: 13 }} /> Ver
                                  </button>
                                  <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }}
                                    onClick={() => void downloadDealerDocument(a.id, doc.tipo, nombre).catch(fallo('descargar', doc.etiqueta))}>
                                    <UiIcon name="download" style={{ width: 13, height: 13 }} /> Descargar
                                  </button>
                                </div>
                              ) : <span className="row-sub">Sin archivo</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="seller-profile-panel activity-panel" style={{ gridArea: 'auto', gridColumn: '1 / -1' }}>
                <nav className="module-tabs" style={{ margin: '0 0 14px' }} aria-label="Actividad de la automotora">
                  {tabs.map((item) => (
                    <button key={item.key} type="button" className={tab === item.key ? 'active' : ''} onClick={() => { setTab(item.key); setPage(0); }}>
                      {item.label} ({item.count})
                    </button>
                  ))}
                </nav>

                {tab === 'flota' && (data && !panel ? <Empty text="No se pudo armar la flota de esta automotora." />
                  : flota.length ? (
                    <div className="table-wrap" style={{ overflowX: 'auto' }}>
                      <table className="wide-table seller-profile-table" style={{ tableLayout: 'auto', minWidth: 640 }}>
                        <thead><tr><th>Vehículo</th><th>Aviso</th><th>Precio</th><th>Publicado</th><th>Interés</th><th>Ofertas y mensajes</th></tr></thead>
                        <tbody>
                          {corte(flota).map((auto) => {
                            const aviso = auto.aviso;
                            const estado: [string, string] = aviso ? ESTADO_AVISO[aviso.estado] ?? [aviso.estado, 'blue'] : ['Sin publicar', 'amber'];
                            return (
                              <tr key={`${auto.garageVehiculoId}-${aviso?.id ?? 'g'}`}>
                                <td style={{ minWidth: 150 }}>
                                  <strong>{auto.titulo}</strong>
                                  <div className="row-sub">{[auto.patente, auto.km != null ? `${auto.km.toLocaleString('es-CL')} km` : null, auto.combustible].filter(Boolean).join(' · ') || '—'}</div>
                                </td>
                                <td style={{ whiteSpace: 'nowrap' }}><Badge text={estado[0]} variant={estado[1]} />{aviso ? <div className="row-sub">Aviso #{aviso.id}</div> : null}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{aviso?.precio != null ? formatCurrency(aviso.precio) : '—'}{aviso?.modalidad === 'OFERTAS' ? <div className="row-sub">Recibe ofertas</div> : null}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{aviso?.publicadoEn ? formatDate(aviso.publicadoEn) : '—'}{aviso?.vendidoEn ? <div className="row-sub">Vendido {formatDate(aviso.vendidoEn)}</div> : null}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{aviso ? <>{aviso.vistas.toLocaleString('es-CL')} vistas<div className="row-sub">{aviso.favoritos} en favoritos</div></> : '—'}</td>
                                <td style={{ whiteSpace: 'nowrap' }}>{aviso ? <>{aviso.ofertasRecibidas} {aviso.ofertasRecibidas === 1 ? 'oferta' : 'ofertas'}{aviso.mejorOferta ? <div className="row-sub">Mejor: {formatCurrency(aviso.mejorOferta)}</div> : null}<div className="row-sub">{aviso.mensajes} mensajes</div></> : '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : <Empty text={isLoading ? 'Cargando la flota…' : 'Esta automotora aún no tiene vehículos en su flota.'} />)}

                {tab === 'papeles' && (papeles.length ? (
                  <div className="table-wrap" style={{ overflowX: 'auto' }}>
                    <table className="wide-table seller-profile-table" style={{ tableLayout: 'auto', minWidth: 640 }}>
                      <thead><tr><th>Patente</th><th>Declaración</th><th>Subido</th><th>Certificado</th><th style={{ textAlign: 'right' }}>Padrón</th></tr></thead>
                      <tbody>
                        {corte(papeles).map((p) => (
                          <tr key={p.id}>
                            <td style={{ whiteSpace: 'nowrap' }}><strong>{p.patente}</strong>{p.vigente ? null : <div className="row-sub">Reemplazado</div>}</td>
                            <td style={{ whiteSpace: 'normal' }}>{p.declaracion}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(p.subidoAt)}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{p.certificadoFecha ? <>{p.certificadoFecha.split('-').reverse().join('-')}{p.certificadoFolio ? <div className="row-sub">Folio {p.certificadoFolio}</div> : null}</> : 'No lo subió'}</td>
                            <td style={{ textAlign: 'right' }}>
                              <button className="secondary-button" type="button" style={{ padding: '5px 10px', fontSize: 12 }}
                                onClick={() => void viewDealerPaper(a.id, p.id).catch(fallo('ver', 'el padrón'))}>
                                <UiIcon name="eye" style={{ width: 13, height: 13 }} /> Ver {p.tipo === 'application/pdf' ? 'PDF' : 'foto'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty text={papelesQuery.isError ? 'No se pudieron cargar los papeles.' : papelesQuery.isLoading ? 'Cargando los papeles…' : 'Esta automotora aún no sube padrones.'} />)}

                {tab === 'reportes' && (reportes.length ? (
                  <div className="table-wrap">
                    <table className="wide-table seller-profile-table">
                      <thead><tr><th>ID</th><th>Reportante</th><th>Objeto</th><th>Motivo</th><th>Descripción</th><th>Fecha</th></tr></thead>
                      <tbody>
                        {corte(reportes).map((report) => (
                          <tr key={report.id}>
                            <td style={{ whiteSpace: 'nowrap' }}><strong>{report.idExterno || `#${report.id}`}</strong></td>
                            <td><strong>{report.reportanteName}</strong><div className="row-sub">{report.reportanteEmail}</div></td>
                            <td>{report.objetoTitulo || report.tipoObjeto || '—'}</td>
                            <td>{report.motivo}</td>
                            <td>{report.descripcion || '—'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(report.fechaCreacion)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty text="Esta automotora no tiene reportes." />)}

                {tab === 'tiendita' && (compras.length ? (
                  <div className="table-wrap">
                    <table className="wide-table seller-profile-table">
                      <thead><tr><th>Código</th><th>Extra</th><th>Vigencia</th><th>Monto</th><th>Estado</th><th>Boleta</th><th>Fecha</th></tr></thead>
                      <tbody>
                        {corte(compras).map((c) => (
                          <tr key={c.id}>
                            <td><strong>{c.codigo}</strong></td>
                            <td>{c.extraNombre}{c.cantidad > 1 ? ` ×${c.cantidad}` : ''}<div className="row-sub">{ETIQUETA_PERFIL[c.perfil]}</div></td>
                            <td>{c.vigenciaDesde && c.vigenciaHasta ? `${formatDate(c.vigenciaDesde)} al ${formatDate(c.vigenciaHasta)}` : c.periodo ?? '—'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatCurrency(c.monto)}</td>
                            <td><Badge text={c.estado === 'PAGADO' ? 'Pagado' : c.estado} variant={c.estado === 'PAGADO' ? 'green' : 'amber'} /></td>
                            <td>{c.documentoFolio ? `${c.documentoTipo === 'FACTURA' ? 'Factura' : 'Boleta'} ${c.documentoFolio}` : c.porFacturar ? 'Pendiente' : '—'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(c.pagadoAt ?? c.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty text="Esta automotora aún no compra en la Tiendita." />)}

                <Paginas page={page} total={tab === 'flota' ? flota.length : tab === 'papeles' ? papeles.length : tab === 'reportes' ? reportes.length : compras.length} onPage={setPage} />
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}
