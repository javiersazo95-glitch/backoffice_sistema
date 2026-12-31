import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { getBuyerProfile, getPurchases } from '@/api/buyers';
import { mensajeDeError, resolveProfileImageUrl } from '@/api/client';
import AccesoCuenta from '@/components/shared/AccesoCuenta';
import Badge from '@/components/shared/Badge';
import BotonVolver from '@/components/shared/BotonVolver';
import EtiquetaPlan, { AvisoCancelacionPlan } from '@/components/shared/EtiquetaPlan';
import Pagination from '@/components/shared/Pagination';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { useAuth } from '@/context/AuthContext';
import { hasBackofficePermission } from '@/hooks/usePermissions';
import { abrirFichaTienda } from '@/utils/fichas';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { formatOrderNumber } from '@/utils/orderNumber';
import type { BuyerProfileData, BuyerSuspension } from '@/types/buyer';
import BuyerActionModal from './BuyerActionModal';
import PurchasesTable from './PurchasesTable';
import { buyerBadge, mediationBadge, suspensionVigente, ticketBadge } from './status';

export const BUYER_PROFILE_TABS = ['resumen', 'compras', 'mediaciones', 'reportes', 'soporte', 'plan'] as const;
export type BuyerProfileTab = (typeof BUYER_PROFILE_TABS)[number];

const LISTADO = '/confianza/sellers?tab=compradores';
const POR_PAGINA = 5;

function SectionHeader({ icon, title, tone = 'blue' }: { icon: string; title: string; tone?: 'blue' | 'violet' | 'red' }) {
  return (
    <div className="seller-profile-section-header">
      <span className={`seller-profile-section-icon ${tone}`}><UiIcon name={icon} /></span>
      <h3>{title}</h3>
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

/** Tabla de la ficha con sus páginas: los registros ya llegaron todos con ella. */
function TablaFicha<T>({ encabezados, filas, vacio, children }: { encabezados: string[]; filas: T[]; vacio: string; children: (fila: T) => ReactNode }) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(POR_PAGINA);
  if (!filas.length) return <Empty text={vacio} />;
  return (
    <>
      <div className="table-wrap" style={{ overflowX: 'auto' }}>
        <table className="wide-table seller-profile-table sin-columna-fija" style={{ tableLayout: 'auto', minWidth: 640 }}>
          <thead><tr>{encabezados.map((e) => <th key={e}>{e}</th>)}</tr></thead>
          <tbody>{filas.slice(page * size, (page + 1) * size).map(children)}</tbody>
        </table>
      </div>
      {filas.length > POR_PAGINA && (
        <Pagination currentPage={page} totalPages={Math.ceil(filas.length / size)} totalItems={filas.length} pageSize={size}
          onPageChange={setPage} onPageSizeChange={(n) => { setSize(n); setPage(0); }} />
      )}
    </>
  );
}

function Compras({ id }: { id: number }) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(POR_PAGINA);
  // Sin estado, el servidor deja fuera las compras que nunca se pagaron.
  const filtro = { compradorId: id, page, size };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['buyers', 'compras', filtro],
    queryFn: () => getPurchases(filtro),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      {isError && <QueryErrorNotice error={error} what="sus compras" onRetry={refetch} />}
      {isLoading && <Empty text="Cargando sus compras…" />}
      {data && <PurchasesTable purchases={data.content} sinComprador empty="Este comprador aún no compra." />}
      {data && data.totalElements > 0 && (
        <Pagination currentPage={data.currentPage} totalPages={data.totalPages} totalItems={data.totalElements} pageSize={data.pageSize}
          onPageChange={setPage} onPageSizeChange={(n) => { setSize(n); setPage(0); }} />
      )}
    </>
  );
}

function estadoSuspension(s: BuyerSuspension): { text: string; variant: string } {
  if (s.levantadaAt) return { text: 'Levantada', variant: 'green' };
  return suspensionVigente(s) ? { text: 'Vigente', variant: 'red' } : { text: 'Terminó', variant: '' };
}

/** Ficha del comprador: su cuenta y plan, lo que ha comprado, sus casos y las acciones sobre su cuenta. */
export default function BuyerProfile({ id, initialTab = 'resumen' }: { id: number; initialTab?: BuyerProfileTab }) {
  const [tab, setTab] = useState<BuyerProfileTab>(initialTab);
  const [accion, setAccion] = useState<'suspender' | 'reactivar' | null>(null);
  const tabsRef = useRef<HTMLElement>(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const veSoporte = hasBackofficePermission(user, 'SOPORTE');
  const clave = ['buyers', 'ficha', id];
  const { data, isLoading, error, refetch } = useQuery({ queryKey: clave, queryFn: () => getBuyerProfile(id) });

  const nombre = data ? data.cuenta.nombre?.trim() || data.cuenta.email : '';
  useEffect(() => {
    if (nombre) document.title = `${nombre} · RepuesTop`;
  }, [nombre]);

  if (!data) {
    return (
      <>
        <BotonVolver listado={LISTADO} />
        {isLoading ? <p className="row-sub">Cargando el comprador…</p> : (
          <>
            <p className="row-sub" role="alert">{mensajeDeError(error, 'No se pudo cargar la ficha del comprador.')}</p>
            <button className="secondary-button" type="button" onClick={() => void refetch()}>Reintentar</button>
          </>
        )}
      </>
    );
  }

  const { cuenta, resumen, mediaciones, reportes, tickets, suspensiones } = data;
  const foto = cuenta.userProfileUrl ? resolveProfileImageUrl(cuenta.userProfileUrl) : null;
  const vigente = suspensiones.find(suspensionVigente);
  const tabs: Array<{ key: BuyerProfileTab; label: string }> = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'compras', label: `Compras (${resumen.pedidos})` },
    { key: 'mediaciones', label: `Mediaciones (${mediaciones.length})` },
    { key: 'reportes', label: `Reportes (${reportes.length})` },
    { key: 'soporte', label: `Soporte (${tickets.length})` },
    { key: 'plan', label: 'Plan y acceso' },
  ];

  // En el teléfono las pestañas quedan bajo la tarjeta y no caben todas: hay que llevar la vista hasta ahí.
  const verAcceso = () => {
    setTab('plan');
    tabsRef.current?.lastElementChild?.scrollIntoView({ block: 'center', inline: 'end' });
  };

  const terminar = (ficha: BuyerProfileData) => {
    showToast(accion === 'suspender' ? 'Comprador suspendido.' : 'Comprador reactivado.');
    setAccion(null);
    queryClient.setQueryData(clave, ficha);
    void queryClient.invalidateQueries({ queryKey: ['buyers', 'lista'] });
    void queryClient.invalidateQueries({ queryKey: ['buyers', 'total'] });
  };

  return (
    <div className="seller-profile-pagina">
      <div className="seller-profile-modal seller-profile-modal--pagina">
        <div className="seller-profile-barra">
          <div className="seller-profile-breadcrumbs">
            <a href={`${import.meta.env.BASE_URL}confianza/sellers?tab=compradores`}>Compradores</a>
            <UiIcon name="arrowRight" />
            <strong>{nombre}</strong>
          </div>
          <BotonVolver listado={LISTADO} />
        </div>
        <div className="seller-profile-layout">
          <aside className="seller-profile-sidebar">
            <div className="seller-profile-card">
              <div className={`seller-profile-avatar logo-${cuenta.id % 8}`}>
                {foto ? <img src={foto} alt={nombre} /> : nombre.substring(0, 2).toUpperCase()}
              </div>
              <h2>{nombre}</h2>
              <span className="seller-profile-id">Comprador #{cuenta.id}</span>
              <div className="seller-profile-subinfo">
                <span><UiIcon name="mail" /> {cuenta.email}</span>
                {cuenta.telefono && <span><UiIcon name="smartphone" /> Teléfono: {cuenta.telefono}</span>}
              </div>
              <div className="seller-profile-badges">
                <Badge {...buyerBadge(cuenta.estado)} />
                {cuenta.bloqueada && <Badge text="Bloqueada por intentos" variant="red" />}
                <EtiquetaPlan plan={cuenta.plan} />
              </div>
            </div>

            <div className="seller-profile-quick-panel">
              <SectionHeader icon="lock" title="Acceso de la cuenta" />
              <p className="row-sub" style={{ margin: '0 0 8px' }}>{cuenta.bloqueada ? 'Bloqueada por intentos fallidos: necesita una contraseña nueva.' : 'Reinicia su contraseña si no puede entrar.'}</p>
              <button className="secondary-button" type="button" onClick={verAcceso}><UiIcon name="lock" /> Ver acceso y contraseña</button>
            </div>

            {cuenta.estado !== 'INACTIVA' && (
              <div className="seller-profile-quick-panel">
                <SectionHeader icon="shield" title="Suspensión" tone="red" />
                {cuenta.estado === 'SUSPENDIDA' ? (
                  <>
                    <p className="row-sub" style={{ margin: '0 0 8px' }}>
                      No puede comprar ni cotizar{vigente ? (vigente.hasta ? ` hasta el ${formatDate(vigente.hasta)}` : ', sin fecha de término') : ''}.
                      {vigente?.motivo ? ` Motivo: ${vigente.motivo}` : ''}
                    </p>
                    <button className="secondary-button" type="button" onClick={() => setAccion('reactivar')}>Reactivar comprador</button>
                  </>
                ) : (
                  <button className="secondary-button" type="button" onClick={() => setAccion('suspender')}>Suspender comprador</button>
                )}
              </div>
            )}

            <div className="seller-profile-footer-info">
              <span>Ingreso el {cuenta.createdAt ? formatDate(cuenta.createdAt) : 'sin fecha'}</span>
            </div>
          </aside>

          <main className="seller-profile-main">
            <AvisoCancelacionPlan plan={cuenta.plan} />

            <section className="seller-profile-metric-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              <InfoStat className="seller-profile-metric-stat" label="Pedidos" value={resumen.pedidos} sub={`En ${resumen.tiendas} ${resumen.tiendas === 1 ? 'tienda' : 'tiendas'}`} />
              <InfoStat className="seller-profile-metric-stat" label="Gasto" value={formatCurrency(resumen.gasto)} sub="Pagado menos lo devuelto" />
              <InfoStat className="seller-profile-metric-stat" label="Mediaciones" value={cuenta.mediaciones} sub="Casos con una tienda" />
              <InfoStat className="seller-profile-metric-stat" label="Reportes" value={cuenta.reportes} sub="Recibidos de otras personas" />
            </section>

            <section className="seller-profile-content-grid">
              <div className="seller-profile-panel activity-panel" style={{ gridArea: 'auto', gridColumn: '1 / -1' }}>
                <nav ref={tabsRef} className="module-tabs ficha-comprador-tabs" style={{ margin: '0 0 14px' }} aria-label="Ficha del comprador">
                  {tabs.map((item) => (
                    <button key={item.key} type="button" className={tab === item.key ? 'active' : ''} aria-pressed={tab === item.key} onClick={() => setTab(item.key)}>
                      {item.label}
                    </button>
                  ))}
                </nav>

                {tab === 'resumen' && (
                  <div className="seller-profile-additional-grid">
                    <InfoStat label="Promedio por compra" value={formatCurrency(resumen.promedio)} />
                    <InfoStat label="Tiendas distintas" value={resumen.tiendas} />
                    <InfoStat label="Pedidos cancelados" value={resumen.cancelados} />
                    <InfoStat label="Devuelto" value={formatCurrency(resumen.reembolsado)} />
                    <InfoStat label="Primera compra" value={resumen.primeraCompra ? formatDate(resumen.primeraCompra) : 'Aún no compra'} />
                    <InfoStat label="Última compra" value={resumen.ultimaCompra ? formatDate(resumen.ultimaCompra) : 'Aún no compra'} />
                    <InfoStat label="Autos en su Garage" value={resumen.vehiculos} />
                  </div>
                )}

                {tab === 'compras' && <Compras id={id} />}

                {tab === 'mediaciones' && (
                  <TablaFicha key="mediaciones" filas={mediaciones} vacio="Este comprador no tiene mediaciones." encabezados={['Caso', 'Tienda', 'Pedido', 'Estado', 'Fecha']}>
                    {(m) => (
                      <tr key={m.id}>
                        <td>
                          <Link className="profile-inline-link" to={`/confianza/mediations/${m.id}`}>{m.externalId || `#${m.id}`}</Link>
                          <div className="row-sub">{m.titulo || 'Sin título'}</div>
                        </td>
                        <td>{m.proveedorId ? <button type="button" className="profile-inline-link" onClick={() => abrirFichaTienda(m.proveedorId!)}>{m.tienda || 'Ver tienda'}</button> : m.tienda || '—'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{m.pedido ? formatOrderNumber(m.pedido) : '—'}</td>
                        <td><Badge {...mediationBadge(m.estado)} /></td>
                        <td style={{ whiteSpace: 'nowrap' }}>{m.fecha ? formatDate(m.fecha) : '—'}</td>
                      </tr>
                    )}
                  </TablaFicha>
                )}

                {tab === 'reportes' && (
                  <>
                    <TablaFicha key="reportes" filas={reportes} vacio="Nadie ha reportado a este comprador." encabezados={['ID', 'Reportante', 'Objeto', 'Motivo', 'Descripción', 'Fecha']}>
                      {(r) => (
                        <tr key={r.id}>
                          <td style={{ whiteSpace: 'nowrap' }}><strong>{r.idExterno || `#${r.id}`}</strong></td>
                          <td><strong>{r.reportanteName}</strong><div className="row-sub">{r.reportanteEmail}</div></td>
                          <td>{r.objetoTitulo || r.tipoObjeto || '—'}</td>
                          <td>{r.motivo}</td>
                          <td>{r.descripcion || '—'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.fechaCreacion)}</td>
                        </tr>
                      )}
                    </TablaFicha>
                    {reportes.length > 0 && <Link className="profile-inline-link" to="/confianza/reports">Ir a Reportes <UiIcon name="arrowRight" /></Link>}
                  </>
                )}

                {tab === 'soporte' && (
                  <>
                    <TablaFicha key="soporte" filas={tickets} vacio="Este comprador no ha escrito a soporte." encabezados={['Ticket', 'Asunto', 'Pedido', 'Estado', 'Fecha']}>
                      {(t) => (
                        <tr key={t.id}>
                          <td style={{ whiteSpace: 'nowrap' }}><strong>{t.externalId || `#${t.id}`}</strong></td>
                          <td>{t.reason || '—'}{t.lastMessage ? <div className="row-sub">{t.lastMessage}</div> : null}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{t.orderId ? formatOrderNumber(t.orderId) : '—'}</td>
                          <td><Badge {...ticketBadge(t.status)} /></td>
                          <td style={{ whiteSpace: 'nowrap' }}>{formatDate(t.createdAt)}</td>
                        </tr>
                      )}
                    </TablaFicha>
                    {tickets.length > 0 && veSoporte && <Link className="profile-inline-link" to="/soporte/tickets">Ir a Tickets <UiIcon name="arrowRight" /></Link>}
                  </>
                )}

                {tab === 'plan' && (
                  <div style={{ display: 'grid', gap: 18 }}>
                    <div>
                      <SectionHeader icon="crown" title="Plan" tone="violet" />
                      {cuenta.plan ? <EtiquetaPlan plan={cuenta.plan} /> : <span className="row-sub">Sin información de su plan.</span>}
                    </div>
                    <div>
                      <SectionHeader icon="lock" title="Acceso de la cuenta" />
                      <AccesoCuenta usuarioId={cuenta.id} nombre={nombre} />
                    </div>
                    <div>
                      <SectionHeader icon="shieldX" title="Historial de suspensiones" tone="red" />
                      <TablaFicha filas={suspensiones} vacio="Nunca ha sido suspendido." encabezados={['Motivo', 'Desde', 'Hasta', 'Por', 'Estado']}>
                        {(s) => (
                          <tr key={`${s.origen}-${s.desde}`}>
                            <td>{s.motivo || '—'}<div className="row-sub">{s.origen === 'MEDIACION' ? 'Desde una mediación' : 'Desde su ficha'}</div></td>
                            <td style={{ whiteSpace: 'nowrap' }}>{s.desde ? formatDate(s.desde) : '—'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{s.hasta ? formatDate(s.hasta) : 'Sin término'}</td>
                            <td style={{ overflowWrap: 'anywhere' }}>{s.por || '—'}</td>
                            <td>
                              <Badge {...estadoSuspension(s)} />
                              {s.levantadaAt && <div className="row-sub">{formatDate(s.levantadaAt)}{s.levantadaPor ? `, ${s.levantadaPor}` : ''}{s.levantadaMotivo ? `: ${s.levantadaMotivo}` : ''}</div>}
                            </td>
                          </tr>
                        )}
                      </TablaFicha>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </main>
        </div>
      </div>

      {accion && <BuyerActionModal accion={accion} id={id} nombre={nombre} onClose={() => setAccion(null)} onDone={terminar} />}
    </div>
  );
}
