import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as comunidadApi from '@/api/comunidad';
import type { ComunidadTipo } from '@/api/comunidad';
import Badge from '@/components/shared/Badge';
import DetailRow from '@/components/shared/DetailRow';
import AuthedImage from '@/components/shared/AuthedImage';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import UiIcon from '@/components/shared/UiIcon';
import { formatDateTime } from '@/utils/formatters';

/** Mismo tope que ComunidadBackofficeService.MAX_MOTIVO: el motivo le llega a quien escribio. */
const MAX_MOTIVO = 300;

export const PERFIL_COMUNIDAD: Record<string, string> = { COMPRADOR: 'Comprador', TIENDA: 'Tienda', TALLER: 'Taller' };
export const ESTADO_COMUNIDAD: Record<string, { label: string; tone: string }> = {
  VISIBLE: { label: 'Visible', tone: 'green' },
  OCULTA: { label: 'Oculta', tone: 'red' },
  ELIMINADA: { label: 'Eliminada por su autor', tone: '' },
};

function mensajeDe(err: unknown, porDefecto: string) {
  return (err as { response?: { data?: { message?: string } } }).response?.data?.message || porDefecto;
}

const NOMBRE: Record<ComunidadTipo, string> = { publicacion: 'publicación', comentario: 'comentario', venta: 'aviso de venta' };

type Accion = 'ocultar' | 'suspender' | null;

interface Props {
  tipo: ComunidadTipo;
  contenidoId: number;
}

/** Moderacion de una publicacion o comentario de la Comunidad: ocultar, restaurar, destacar y suspender al autor. */
export default function ComunidadModerationPanel({ tipo, contenidoId }: Props) {
  const queryClient = useQueryClient();
  const queryKey = ['comunidad-moderation', tipo, contenidoId] as const;
  const [accion, setAccion] = useState<Accion>(null);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Al cambiar de contenido se descarta lo que se estaba escribiendo para el anterior.
  useEffect(() => {
    setAccion(null);
    setMotivo('');
    setError(null);
  }, [tipo, contenidoId]);

  const { data: contenido, isLoading, isError, error: errorCarga, refetch } = useQuery({
    queryKey,
    queryFn: () => comunidadApi.getContenido(tipo, contenidoId),
  });

  const cambio = useMutation({
    mutationFn: async (hacer: () => Promise<unknown>) => hacer(),
    onSuccess: () => {
      setAccion(null);
      setMotivo('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['comunidad-publicaciones'] });
    },
    onError: (err) => setError(mensajeDe(err, 'No se pudo aplicar el cambio.')),
  });

  if (isLoading) return <div className="panel" style={{ padding: 16 }}>Cargando contenido...</div>;
  if (isError || !contenido) return <QueryErrorNotice error={errorCarga} what="el contenido reportado" onRetry={refetch} />;

  const ocupado = cambio.isPending;
  const eliminado = contenido.estado === 'ELIMINADA';
  const estado = ESTADO_COMUNIDAD[contenido.estado] ?? { label: contenido.estado, tone: '' };
  const texto = motivo.trim();

  const confirmar = () => {
    if (!texto) {
      setError('Indica el motivo: se le informa a quien escribió.');
      return;
    }
    if (accion === 'ocultar') {
      cambio.mutate(() => comunidadApi.ocultarContenido(tipo, contenidoId, texto));
    } else if (window.confirm(`¿Suspender a ${contenido.autorNombre}? No podrá publicar ni comentar en la comunidad.`)) {
      cambio.mutate(() => comunidadApi.suspenderAutor(contenido.autorId, true, texto));
    }
  };

  return (
    <div className="panel" style={{ padding: 16 }} data-testid="comunidad-moderation-panel">
      <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span>Moderar {NOMBRE[tipo]}</span>
        <span style={{ display: 'inline-flex', gap: 6 }}>
          {contenido.destacada && <Badge text="Destacada" variant="amber" />}
          <Badge text={estado.label} variant={estado.tone} />
        </span>
      </h3>

      <DetailRow label={tipo === 'comentario' ? 'En la publicación' : 'Título'} value={contenido.titulo || '—'} />
      <DetailRow
        label="Autor"
        value={(
          <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 2 }}>
            <strong>{contenido.autorNombre}</strong>
            {contenido.autorEmail && <span>{contenido.autorEmail}</span>}
            <span>
              {PERFIL_COMUNIDAD[contenido.perfil] ?? contenido.perfil}
              {contenido.autorSuspendido ? ' · suspendido en la comunidad' : ''}
            </span>
          </span>
        )}
      />
      <DetailRow label="Fecha" value={formatDateTime(contenido.creadoEn)} />
      <DetailRow label="Reportes recibidos" value={String(contenido.reportes)} />
      {contenido.revisadoPor && (
        <DetailRow
          label="Última revisión"
          value={`${contenido.revisadoPor}${contenido.revisadoEn ? ` · ${formatDateTime(contenido.revisadoEn)}` : ''}`}
        />
      )}
      {contenido.motivoRevision && <DetailRow label="Motivo" value={contenido.motivoRevision} />}

      <p style={{ background: '#f1f5f9', border: '1px solid #e2e8f0', padding: 12, borderRadius: 4, whiteSpace: 'pre-wrap', color: '#0f172a' }}>
        {contenido.texto}
      </p>

      {contenido.fotos.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {contenido.fotos.map((url, indice) => (
            <AuthedImage
              key={url}
              src={url}
              alt={`Foto ${indice + 1}`}
              fallbackSrc="/assets/repuestop-logo-cropped.jpg"
              style={{ width: 160, height: 120, objectFit: 'cover', borderRadius: 6 }}
            />
          ))}
        </div>
      )}

      {tipo === 'venta' && contenido.estado === 'OCULTA' && (
        <p>Está en pausa y su dueño no puede volver a publicarlo. Al permitirlo le avisamos, y lo publica él.</p>
      )}

      {error && (
        <div className="notice notice-error" role="alert" style={{ marginTop: 14 }}>
          <p><UiIcon name="alert" /> {error}</p>
        </div>
      )}

      {accion && (
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="comunidad-motivo" style={{ fontWeight: 700 }}>
            Motivo (se le informa a quien escribió):
          </label>
          <textarea
            id="comunidad-motivo"
            className="input"
            rows={3}
            maxLength={MAX_MOTIVO}
            style={{ width: '100%', resize: 'vertical' }}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            disabled={ocupado}
          />
          <small style={{ alignSelf: 'flex-end' }}>{motivo.length}/{MAX_MOTIVO}</small>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
        {accion ? (
          <>
            <button type="button" className="secondary-button" disabled={ocupado} onClick={() => { setAccion(null); setMotivo(''); setError(null); }}>
              Cancelar
            </button>
            <button type="button" className="danger-button" disabled={ocupado || !texto} onClick={confirmar}>
              <UiIcon name="shieldX" />
              <span>{accion === 'ocultar' ? 'Confirmar ocultamiento' : 'Confirmar suspensión'}</span>
            </button>
          </>
        ) : (
          <>
            {contenido.autorSuspendido ? (
              <button type="button" className="secondary-button" disabled={ocupado} onClick={() => cambio.mutate(() => comunidadApi.suspenderAutor(contenido.autorId, false))}>
                Levantar suspensión
              </button>
            ) : (
              <button type="button" className="secondary-button" disabled={ocupado} onClick={() => setAccion('suspender')}>
                Suspender autor
              </button>
            )}
            {tipo === 'publicacion' && contenido.estado === 'VISIBLE' && (
              <button type="button" className="secondary-button" disabled={ocupado} onClick={() => cambio.mutate(() => comunidadApi.destacarPublicacion(contenidoId, !contenido.destacada))}>
                {contenido.destacada ? 'Quitar destacado' : 'Destacar'}
              </button>
            )}
            {!eliminado && contenido.estado === 'OCULTA' && (
              <button type="button" className="primary-button" disabled={ocupado} onClick={() => cambio.mutate(() => comunidadApi.restaurarContenido(tipo, contenidoId))}>
                <UiIcon name="eye" />
                <span>{tipo === 'venta' ? 'Está bien, permitir publicarlo' : 'Restaurar'}</span>
              </button>
            )}
            {/* Visible y sin revisar: se puede dejar marcado como revisado para que los reportes no lo oculten. */}
            {contenido.estado === 'VISIBLE' && contenido.reportes > 0 && !contenido.revisadoPor && (
              <button type="button" className="primary-button" disabled={ocupado} onClick={() => cambio.mutate(() => comunidadApi.restaurarContenido(tipo, contenidoId))}>
                Está bien, dejar visible
              </button>
            )}
            {!eliminado && contenido.estado === 'VISIBLE' && (
              <button type="button" className="danger-button" disabled={ocupado} onClick={() => setAccion('ocultar')}>
                <UiIcon name="shieldX" />
                <span>Ocultar</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
