import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ETIQUETA_PERFIL,
  actualizarPeticionReel,
  getPeticionesReel,
  type EstadoReel,
  type PeticionReel,
  type PerfilCuenta,
} from '@/api/pedidosCuenta';
import { mensajeDeError } from '@/api/client';
import { LARGO_TITULO_REEL, esEnlaceYoutube } from '@/api/reels';
import ReelsPublicados from './ReelsPublicados';
import { ALERTA_REELS_KEY } from '@/hooks/useAlertaReels';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import PageHeader from '@/components/shared/PageHeader';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import MetricCard from '@/components/shared/MetricCard';
import Notice from '@/components/shared/Notice';
import Badge from '@/components/shared/Badge';
import Modal from '@/components/shared/Modal';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { EmptyState, RecordCard, RecordList } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useIsMobile';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { abrirFichaAutomotora, abrirFichaTaller, abrirFichaTienda } from '@/utils/fichas';

const ESTADO: Record<EstadoReel, [string, string]> = {
  NUEVA: ['Nueva', 'amber'],
  EN_PRODUCCION: ['En producción', 'blue'],
  POR_APROBAR: ['Por aprobar', 'violet'],
  PUBLICADA: ['Publicada', 'green'],
  CANCELADA: ['Cancelada', 'red'],
};
const ORDEN: EstadoReel[] = ['NUEVA', 'EN_PRODUCCION', 'POR_APROBAR', 'PUBLICADA', 'CANCELADA'];
const ABIERTAS: EstadoReel[] = ['NUEVA', 'EN_PRODUCCION', 'POR_APROBAR'];

/** Días desde el pago: lo que lleva esperando el perfil. */
function espera(p: PeticionReel) {
  if (!p.pagadoAt) return '—';
  const dias = Math.floor((Date.now() - new Date(p.pagadoAt).getTime()) / 86_400_000);
  return dias <= 0 ? 'Hoy' : dias === 1 ? '1 día' : `${dias} días`;
}

/** La ficha del perfil que compró, en otra pestaña. Un comprador no tiene ficha en Confianza. */
function abrirPerfil(p: PeticionReel) {
  if (p.fichaId == null) return;
  if (p.perfil === 'TIENDA') abrirFichaTienda(p.fichaId);
  else if (p.perfil === 'TALLER') abrirFichaTaller(p.fichaId);
  else if (p.perfil === 'AUTOMOTORA') abrirFichaAutomotora(p.fichaId);
}

function Gestion({ peticion, onListo }: { peticion: PeticionReel; onListo: () => void }) {
  const queryClient = useQueryClient();
  const [estado, setEstado] = useState<EstadoReel>(peticion.estado);
  const [notas, setNotas] = useState(peticion.notas ?? '');
  const [link, setLink] = useState(peticion.link ?? '');
  const [titulo, setTitulo] = useState(peticion.titulo ?? '');
  const publica = estado === 'PUBLICADA';
  // Se publica con el de YouTube, que es el que se puede ver dentro de RepuesTop.
  const linkOk = !link.trim() || (publica ? esEnlaceYoutube(link) : /^https:\/\/\S+\.\S+/.test(link.trim()));
  const listo = linkOk && (estado !== 'PUBLICADA' || link.trim() !== '');

  const guardar = useMutation({
    mutationFn: () => actualizarPeticionReel(peticion.id, { estado, notas: notas.trim() || null, link: link.trim() || null, titulo: titulo.trim() || null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reels'] });
      void queryClient.invalidateQueries({ queryKey: ALERTA_REELS_KEY });
      showToast(estado === 'PUBLICADA' && peticion.estado !== 'PUBLICADA'
        ? 'Reel publicado: le avisamos al perfil.' : 'Petición actualizada.');
      onListo();
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo guardar la petición')),
  });

  return (
    <div className="reel-gestion">
      <section className="metric-grid compact">
        <MetricCard label="Perfil" value={peticion.nombre ?? 'Sin nombre'} tone="blue" iconName="store"
          description={`${ETIQUETA_PERFIL[peticion.perfil]} · ${peticion.email ?? 'sin correo'}`} />
        <MetricCard label="Pagó" value={formatCurrency(peticion.monto)} tone="green" iconName="wallet"
          description={`${peticion.extraNombre}${peticion.cantidad > 1 ? ` ×${peticion.cantidad}` : ''} · ${peticion.metodoPago ?? 'Flow'}`} />
        <MetricCard label="Esperando" value={espera(peticion)} tone="amber" iconName="clock"
          description={peticion.pagadoAt ? `Pagado el ${formatDateTime(peticion.pagadoAt)}` : 'Sin fecha de pago'} />
      </section>

      <div className="reel-solicitud">
        <strong>Lo que pidió</strong>
        <p>{peticion.solicitud?.trim() || 'No dejó indicaciones al comprar: coordina con el perfil qué quiere mostrar.'}</p>
        {peticion.vigenciaDesde && peticion.vigenciaHasta ? (
          <span className="row-sub">Debe estar visible del {formatDate(peticion.vigenciaDesde)} al {formatDate(peticion.vigenciaHasta)}.</span>
        ) : peticion.periodo ? <span className="row-sub">Se vende {peticion.periodo}.</span> : null}
      </div>

      <div className="reel-campos">
        <label>Estado
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value as EstadoReel)}>
            {ORDEN.map((e) => <option key={e} value={e}>{ESTADO[e][0]}</option>)}
          </select>
        </label>
        <label>{publica ? 'Enlace de YouTube (obligatorio)' : 'Enlace del reel (opcional)'}
          <input className="input" type="url" value={link} placeholder="https://www.youtube.com/shorts/…" onChange={(e) => setLink(e.target.value)}
            style={!linkOk ? { borderColor: '#dc2626' } : undefined} />
        </label>
        {publica && (
          <label className="reel-ancho">Título en su perfil
            <input className="input" value={titulo} maxLength={LARGO_TITULO_REEL} placeholder="Conócenos" onChange={(e) => setTitulo(e.target.value)} />
          </label>
        )}
        <label className="reel-ancho">Notas del equipo
          <textarea className="textarea" rows={3} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)}
            placeholder="Guion, fecha de grabación, lo que conversaron con el perfil…" />
        </label>
      </div>
      {!linkOk && <p className="row-sub" role="alert" style={{ color: '#dc2626', margin: 0 }}>{publica ? 'Pega el enlace de YouTube: así el reel se ve en su perfil.' : 'El enlace debe empezar con https://'}</p>}
      {estado === 'PUBLICADA' && peticion.estado !== 'PUBLICADA' && (
        <p className="row-sub" style={{ margin: 0 }}><UiIcon name="bell" /> Al guardar, el reel aparece en su perfil y le avisamos.</p>
      )}
      {peticion.responsable && (
        <p className="row-sub" style={{ margin: 0 }}>Último cambio de {peticion.responsable}{peticion.actualizadaAt ? ` el ${formatDateTime(peticion.actualizadaAt)}` : ''}.</p>
      )}

      <div className="reel-acciones">
        {peticion.fichaId != null && (
          <button type="button" className="secondary-button" onClick={() => abrirPerfil(peticion)}><UiIcon name="users" /> Ver ficha del perfil</button>
        )}
        <button type="button" className="primary-button" disabled={!listo || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </div>
  );
}

/**
 * Pestaña «Peticiones de reel» de Vendedores y talleres: los perfiles que ya pagaron un reel en la Tiendita, con lo que pidieron
 * y lo que pagaron, para que el equipo los produzca y lleve en qué va cada uno.
 */
export default function ReelRequestsPage() {
  const isMobile = useIsMobile();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['reels', 'peticiones'], queryFn: getPeticionesReel, refetchInterval: 30_000 });
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState<'abiertas' | 'todas' | EstadoReel>('abiertas');
  const [perfil, setPerfil] = useState<'todos' | PerfilCuenta>('todos');
  const [abierta, setAbierta] = useState<number | null>(null);

  const peticiones = useMemo(() => data ?? [], [data]);
  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return peticiones.filter((p) => {
      if (estado === 'abiertas' && !ABIERTAS.includes(p.estado)) return false;
      if (estado !== 'abiertas' && estado !== 'todas' && p.estado !== estado) return false;
      if (perfil !== 'todos' && p.perfil !== perfil) return false;
      return !q || [p.codigo, p.nombre, p.email, p.extraNombre, p.solicitud, p.responsable].some((v) => (v ?? '').toLowerCase().includes(q));
    });
  }, [peticiones, search, estado, perfil]);

  const metricas = useMemo(() => {
    const abiertas = peticiones.filter((p) => ABIERTAS.includes(p.estado));
    return {
      nuevas: peticiones.filter((p) => p.estado === 'NUEVA').length,
      enCurso: peticiones.filter((p) => p.estado === 'EN_PRODUCCION' || p.estado === 'POR_APROBAR').length,
      publicadas: peticiones.filter((p) => p.estado === 'PUBLICADA').length,
      monto: peticiones.filter((p) => p.estado !== 'CANCELADA').reduce((s, p) => s + p.monto, 0),
      montoAbierto: abiertas.reduce((s, p) => s + p.monto, 0),
    };
  }, [peticiones]);
  const seleccionada = peticiones.find((p) => p.id === abierta) ?? null;
  const badge = (p: PeticionReel) => <Badge text={ESTADO[p.estado][0]} variant={ESTADO[p.estado][1]} />;

  return (
    <>
      <PageHeader
        title="Peticiones de reel"
        description="Los perfiles que pagaron un reel en la Tiendita: qué pidieron, cuánto pagaron y en qué va su producción."
        actions={<AreaHomeShortcut />}
      />
      {isError && <QueryErrorNotice error={error} what="las peticiones de reel" onRetry={refetch} />}

      <section className="metric-grid compact seller-metric-grid">
        <MetricCard label="Nuevas" value={metricas.nuevas} tone="amber" iconName="video" description="Pagadas y sin tomar por el equipo." />
        <MetricCard label="En curso" value={metricas.enCurso} tone="blue" iconName="clock" description="En producción o esperando la aprobación del perfil." />
        <MetricCard label="Publicadas" value={metricas.publicadas} tone="green" iconName="check" description="Con su enlace entregado al perfil." />
        <MetricCard label="Pagado en reels" value={formatCurrency(metricas.monto)} tone="violet" iconName="wallet"
          description={`${formatCurrency(metricas.montoAbierto)} en peticiones por entregar.`} />
      </section>

      <Notice>
        Atiende primero lo que lleva más días esperando. Al publicarlo con su enlace de YouTube, aparece en su perfil y le avisamos.
      </Notice>

      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header"><h2>Solicitudes</h2></div>
          <div className="seller-filter-bar">
            <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, perfil, correo, lo que pidió o responsable..." aria-label="Buscar peticiones" />
            <select className="select" value={perfil} onChange={(e) => setPerfil(e.target.value as typeof perfil)} aria-label="Perfil">
              <option value="todos">Todos los perfiles</option>
              {(Object.keys(ETIQUETA_PERFIL) as PerfilCuenta[]).map((p) => <option key={p} value={p}>{ETIQUETA_PERFIL[p]}</option>)}
            </select>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)} aria-label="Estado">
              <option value="abiertas">Por entregar</option>
              <option value="todas">Todas</option>
              {ORDEN.map((e) => <option key={e} value={e}>{ESTADO[e][0]}</option>)}
            </select>
          </div>

          {isLoading ? (
            <div className="panel-body">Cargando peticiones...</div>
          ) : isMobile ? (
            <RecordList ariaLabel="Peticiones de reel"
              empty={<EmptyState icon="video" title="Sin peticiones" description={peticiones.length ? 'No hay peticiones con estos filtros.' : 'Cuando un perfil pague un reel en la Tiendita, aparece aquí.'} />}>
              {filtradas.map((p) => (
                <RecordCard key={p.id} title={p.nombre ?? 'Sin nombre'} subtitle={`${ETIQUETA_PERFIL[p.perfil]} · ${p.extraNombre}`} badge={badge(p)}
                  tone={p.estado === 'NUEVA' ? 'warning' : 'default'}
                  meta={[
                    { label: 'Pagó', value: formatCurrency(p.monto) },
                    { label: 'Esperando', value: espera(p) },
                    { label: 'Código', value: p.codigo },
                    { label: 'Responsable', value: p.responsable ?? '—' },
                    { label: 'Pidió', value: p.solicitud ?? '—', wide: true },
                  ]}
                  onPress={() => setAbierta(p.id)}
                  actions={<button type="button" className="mb-action mb-action--primary" onClick={() => setAbierta(p.id)}><UiIcon name="edit" />Gestionar</button>} />
              ))}
            </RecordList>
          ) : (
            <div className="table-wrap">
              <table className="workshop-table">
                <thead>
                  <tr>
                    <th>Código</th><th>Perfil</th><th>Reel</th><th>Lo que pidió</th><th>Pagó</th><th>Pagado</th>
                    <th>Esperando</th><th>Estado</th><th>Responsable</th><th className="col-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradas.length ? filtradas.map((p) => (
                    <tr key={p.id} className={p.estado === 'NUEVA' ? 'reel-fila-nueva' : undefined}>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{p.codigo}</strong></td>
                      <td>
                        <strong>{p.nombre ?? 'Sin nombre'}</strong>
                        <span className="row-sub" style={{ display: 'block' }}>{ETIQUETA_PERFIL[p.perfil]} · {p.email ?? 'sin correo'}</span>
                      </td>
                      <td>{p.extraNombre}{p.cantidad > 1 ? ` ×${p.cantidad}` : ''}{p.periodo ? <span className="row-sub" style={{ display: 'block' }}>{p.periodo}</span> : null}</td>
                      <td style={{ maxWidth: 260 }}><span className="reel-pidio">{p.solicitud ?? <span className="row-sub">Sin indicaciones</span>}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{formatCurrency(p.monto)}</strong><span className="row-sub" style={{ display: 'block' }}>{p.metodoPago ?? 'Flow'}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{p.pagadoAt ? formatDate(p.pagadoAt) : '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{ABIERTAS.includes(p.estado) ? espera(p) : '—'}</td>
                      <td>
                        {badge(p)}
                        {p.link ? <a className="row-sub" style={{ display: 'block' }} href={p.link} target="_blank" rel="noopener noreferrer">Ver reel</a> : null}
                      </td>
                      <td>{p.responsable ?? <span className="row-sub">Sin tomar</span>}</td>
                      <td className="col-actions">
                        <div className="seller-actions">
                          <button className="row-action" type="button" onClick={() => setAbierta(p.id)} aria-label="Gestionar la petición" title="Gestionar la petición">
                            <UiIcon name="edit" />
                          </button>
                          {p.fichaId != null && (
                            <button className="row-action" type="button" onClick={() => abrirPerfil(p)} aria-label="Ver ficha del perfil" title="Ver ficha del perfil">
                              <UiIcon name="users" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan={10}><span className="row-sub">{peticiones.length ? 'No hay peticiones con estos filtros.' : 'Cuando un perfil pague un reel en la Tiendita, aparece aquí.'}</span></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          {!isLoading && <div className="table-footer compact-footer"><span>{filtradas.length} {filtradas.length === 1 ? 'petición' : 'peticiones'}</span></div>}
        </article>
        <ReelsPublicados />
      </section>

      <Modal isOpen={seleccionada !== null} onClose={() => setAbierta(null)} title={seleccionada ? `Reel ${seleccionada.codigo}` : 'Reel'} wide>
        {seleccionada && <Gestion key={seleccionada.id} peticion={seleccionada} onListo={() => setAbierta(null)} />}
      </Modal>
    </>
  );
}
