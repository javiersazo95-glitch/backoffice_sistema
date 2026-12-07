import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { quitarBannerTienda, quitarFotoTienda, quitarPortadaTienda } from '@/api/sellers';
import { resolveProfileImageUrl } from '@/api/client';
import { showToast } from '@/components/layout/Toast';
import { useLista } from '@/hooks/useRemoteConfig';

const MIN_MOTIVO = 5;
const MAX_MOTIVO = 300;
const OTRO = 'otro';

/** Respaldo si el mantenedor aún no entrega la lista `MOTIVO_RETIRO_IMAGEN`. */
const MOTIVOS_RESPALDO = [
  'Muestra datos de contacto.',
  'No corresponde a la tienda.',
  'Imagen borrosa o cortada.',
  'Fotos o logos de terceros.',
  'Personas sin autorización.',
  'Contenido inapropiado.',
].map((etiqueta, orden) => ({
  valor: String(orden), etiqueta, orden, descripcion: null, esDefault: false, iconoUrl: null, color: null, metadata: null,
}));

const CAMPO = { width: '100%', boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff' } as const;

interface ImagenRetirableProps {
  sellerId: number;
  url: string;
  alt: string;
  proporcion: string;
  boton: string;
  avisoOk: string;
  retirar: (motivo: string) => Promise<void>;
}

/** Una imagen publicada sin revision previa, con su retiro: pide un motivo que la tienda vera. */
function ImagenRetirable({ sellerId, url, alt, proporcion, boton, avisoOk, retirar }: ImagenRetirableProps) {
  const queryClient = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const motivos = useLista('MOTIVO_RETIRO_IMAGEN', MOTIVOS_RESPALDO);
  // La tienda lee el texto: se envía la etiqueta, o lo escrito cuando es «Otro».
  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((opcion) => opcion.valor === elegido)?.etiqueta ?? '';

  const quitar = useMutation({
    mutationFn: () => retirar(motivo),
    onSuccess: () => {
      showToast(avisoOk);
      queryClient.invalidateQueries({ queryKey: ['seller', sellerId] });
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      showToast(error?.response?.data?.message || 'No se pudo quitar la imagen');
    },
  });

  return (
    <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
      <img
        src={resolveProfileImageUrl(url) ?? undefined}
        alt={alt}
        style={{ width: '100%', aspectRatio: proporcion, objectFit: 'cover', borderRadius: 12, background: '#e2e8f0' }}
      />
      {confirmando ? (
        <>
          <select value={elegido} onChange={(event) => setElegido(event.target.value)} aria-label="Motivo del retiro" style={CAMPO}>
            <option value="">Elige el motivo (la tienda lo verá)</option>
            {motivos.map((opcion) => <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>)}
            <option value={OTRO}>Otro (escribirlo)</option>
          </select>
          {elegido === OTRO ? (
            <textarea
              rows={3}
              maxLength={MAX_MOTIVO}
              value={escrito}
              onChange={(event) => setEscrito(event.target.value)}
              aria-label="Escribe el motivo"
              placeholder="Escribe el motivo"
              style={CAMPO}
            />
          ) : null}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="danger-button"
              disabled={motivo.length < MIN_MOTIVO || quitar.isPending}
              onClick={() => quitar.mutate()}
            >
              {quitar.isPending ? 'Quitando…' : 'Confirmar retiro'}
            </button>
            <button type="button" className="secondary-button" disabled={quitar.isPending} onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <div>
          <button type="button" className="secondary-button" onClick={() => setConfirmando(true)}>
            {boton}
          </button>
        </div>
      )}
    </div>
  );
}

interface ImagenesTiendaProps {
  sellerId: number;
  /** Solo la portada que subió la tienda; las plantillas no se retiran. */
  portada: string | null;
  fotos: string[];
  /** Banner de ofertas vigente (plan Avanzado). */
  banner?: string | null;
}

export default function ImagenesTienda({ sellerId, portada, fotos, banner }: ImagenesTiendaProps) {
  if (!portada && !banner && fotos.length === 0) return null;

  return (
    <div className="seller-profile-panel">
      <h3 className="seller-profile-panel-title">Imágenes de la tienda</h3>
      <p className="row-sub">Retíralas si muestran teléfonos, correos, direcciones web o contenido que no corresponde.</p>
      {portada ? (
        <ImagenRetirable
          key={portada}
          sellerId={sellerId}
          url={portada}
          alt="Portada subida por la tienda"
          proporcion="4 / 1"
          boton="Quitar portada"
          avisoOk="Portada retirada. Se avisó a la tienda."
          retirar={(motivo) => quitarPortadaTienda(sellerId, motivo)}
        />
      ) : null}
      {banner ? (
        <ImagenRetirable
          key={banner}
          sellerId={sellerId}
          url={banner}
          alt="Banner de ofertas de la tienda"
          proporcion="3 / 1"
          boton="Quitar banner"
          avisoOk="Banner retirado. Se avisó a la tienda."
          retirar={(motivo) => quitarBannerTienda(sellerId, motivo)}
        />
      ) : null}
      {fotos.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
          {fotos.map((url, posicion) => (
            <ImagenRetirable
              key={url}
              sellerId={sellerId}
              url={url}
              alt={`Foto ${posicion + 1} de la tienda`}
              proporcion="4 / 3"
              boton="Quitar foto"
              avisoOk="Foto retirada. Se avisó a la tienda."
              retirar={(motivo) => quitarFotoTienda(sellerId, url, motivo)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
