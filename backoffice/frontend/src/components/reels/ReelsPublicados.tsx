import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { resolveProfileImageUrl, mensajeDeError } from '@/api/client';
import { ETIQUETA_PERFIL } from '@/api/pedidosCuenta';
import {
  LARGO_TITULO_REEL,
  agregarReel,
  buscarNegociosReel,
  cambiarReel,
  esEnlaceYoutube,
  getReelsPublicados,
  type NegocioReel,
  type ReelPublicado,
} from '@/api/reels';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import Badge from '@/components/shared/Badge';
import Modal from '@/components/shared/Modal';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { formatDate } from '@/utils/formatters';

const PUBLICADOS_KEY = ['reels', 'publicados'];

/** Dónde se está viendo ahora. */
function donde(r: ReelPublicado) {
  if (!r.visible) return 'No se muestra';
  if (!r.perfil) return 'Inicio de la web';
  return r.inicioHasta && new Date(r.inicioHasta) > new Date() ? `Su perfil y el inicio, hasta el ${formatDate(r.inicioHasta)}` : 'Su perfil';
}

function Agregar({ onListo }: { onListo: () => void }) {
  const queryClient = useQueryClient();
  const [deNegocio, setDeNegocio] = useState(false);
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [negocio, setNegocio] = useState<NegocioReel | null>(null);
  const [titulo, setTitulo] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    const espera = window.setTimeout(() => setBuscado(texto.trim()), 350);
    return () => window.clearTimeout(espera);
  }, [texto]);
  const resultados = useQuery({ queryKey: ['reels', 'negocios', buscado], queryFn: () => buscarNegociosReel(buscado), enabled: deNegocio && !negocio && buscado.length >= 2 });

  const guardar = useMutation({
    mutationFn: () => agregarReel({ usuarioId: deNegocio ? negocio!.usuarioId : null, titulo: titulo.trim() || null, link: link.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PUBLICADOS_KEY });
      showToast(deNegocio ? 'Reel agregado: ya se ve en su perfil y le avisamos.' : 'Reel agregado al inicio de la web.');
      onListo();
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo agregar el reel')),
  });
  const linkMalo = link.trim() !== '' && !esEnlaceYoutube(link);
  const listo = esEnlaceYoutube(link) && (!deNegocio || negocio !== null);

  return (
    <div className="reel-gestion">
      <div className="reel-campos">
        <label className={deNegocio ? undefined : 'reel-ancho'}>¿De quién es?
          <select className="select" value={deNegocio ? 'negocio' : 'repuestop'} onChange={(e) => { setDeNegocio(e.target.value === 'negocio'); setNegocio(null); }}>
            <option value="repuestop">RepuesTop: inicio de la web</option>
            <option value="negocio">Un negocio: su perfil</option>
          </select>
        </label>
        {deNegocio && (negocio ? (
          <div className="reel-elegido">
            <span><strong>{negocio.nombre}</strong> · {ETIQUETA_PERFIL[negocio.perfil]}{negocio.comuna ? `, ${negocio.comuna}` : ''}</span>
            <button type="button" className="secondary-button" onClick={() => setNegocio(null)}>Cambiar</button>
          </div>
        ) : (
          <label>Nombre del negocio
            <input className="input" type="search" value={texto} placeholder="Escribe al menos 2 letras" onChange={(e) => setTexto(e.target.value)} />
          </label>
        ))}
        {deNegocio && !negocio && buscado.length >= 2 && (
          <div className="reel-ancho reel-resultados" aria-live="polite">
            {resultados.isLoading ? <span className="row-sub">Buscando…</span>
              : resultados.isError ? <span className="row-sub">No se pudo buscar. Intenta nuevamente.</span>
                : resultados.data?.length ? resultados.data.map((n) => (
                  <button key={n.usuarioId} type="button" className="secondary-button" onClick={() => setNegocio(n)}>
                    {n.nombre} · {ETIQUETA_PERFIL[n.perfil]}{n.comuna ? `, ${n.comuna}` : ''}
                  </button>
                )) : <span className="row-sub">Ningún negocio aprobado con ese nombre.</span>}
          </div>
        )}
        <label>Título
          <input className="input" value={titulo} maxLength={LARGO_TITULO_REEL} placeholder="Conócenos" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label>Enlace de YouTube
          <input className="input" type="url" value={link} placeholder="https://www.youtube.com/shorts/…" aria-invalid={linkMalo} onChange={(e) => setLink(e.target.value)} />
        </label>
      </div>
      {linkMalo && <p className="row-sub reel-error" role="alert">Pega el enlace de YouTube. Los de Instagram o TikTok no se pueden mostrar aquí.</p>}
      <div className="reel-acciones">
        <button type="button" className="primary-button" disabled={!listo || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Agregando…' : 'Agregar reel'}
        </button>
      </div>
    </div>
  );
}

/** Los reels que se están mostrando: los de cada negocio en su perfil y los de RepuesTop en el inicio de la web. */
export default function ReelsPublicados() {
  const queryClient = useQueryClient();
  const [agregando, setAgregando] = useState(false);
  const { data = [], isLoading, isError, error, refetch } = useQuery({ queryKey: PUBLICADOS_KEY, queryFn: getReelsPublicados });
  const cambiar = useMutation({
    mutationFn: (r: ReelPublicado) => cambiarReel(r.id, { visible: !r.visible }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: PUBLICADOS_KEY });
      showToast(r.visible ? 'El reel se muestra de nuevo.' : 'El reel ya no se muestra.');
    },
    onError: (e) => showToast(mensajeDeError(e, 'No se pudo cambiar el reel')),
  });

  return (
    <>
      <section className="seller-layout">
        <article className="panel">
          <div className="panel-header">
            <h2>Reels publicados</h2>
            <button type="button" className="primary-button" onClick={() => setAgregando(true)}><UiIcon name="plus" /> Agregar reel</button>
          </div>
          {isError ? <QueryErrorNotice error={error} what="los reels publicados" onRetry={refetch} />
            : isLoading ? <div className="panel-body">Cargando reels...</div>
              : data.length === 0 ? <div className="panel-body"><span className="row-sub">Aún no hay reels. Agrega los de RepuesTop para que la franja del inicio aparezca.</span></div>
                : (
                  <ul className="reel-publicados">
                    {data.map((r) => (
                      <li key={r.id} className={r.visible ? undefined : 'is-oculto'}>
                        <img src={resolveProfileImageUrl(r.imagenUrl) ?? undefined} alt="" loading="lazy" />
                        <div>
                          <strong>{r.titulo}</strong>
                          <span>{r.nombre ?? 'Negocio sin nombre'}{r.perfil ? ` · ${ETIQUETA_PERFIL[r.perfil]}` : ''}</span>
                          <Badge text={donde(r)} variant={r.visible ? 'green' : ''} />
                          <span className="row-sub">{formatDate(r.publicadoAt)}{r.compraId ? ' · Comprado' : ''}</span>
                          <span className="reel-acciones">
                            <a className="secondary-button" href={r.link} target="_blank" rel="noopener noreferrer">Ver</a>
                            <button type="button" className="secondary-button" disabled={cambiar.isPending} onClick={() => cambiar.mutate(r)}>{r.visible ? 'Ocultar' : 'Mostrar'}</button>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
        </article>
      </section>
      {/* En el cuerpo de la página: el contenedor de las secciones encierra lo fijo y no taparía toda la pantalla. */}
      {agregando && createPortal(
        <Modal isOpen onClose={() => setAgregando(false)} title="Agregar un reel" wide><Agregar onListo={() => setAgregando(false)} /></Modal>,
        document.body,
      )}
    </>
  );
}
