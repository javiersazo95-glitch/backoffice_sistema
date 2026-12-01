import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { quitarPortadaTienda } from '@/api/sellers';
import { resolveProfileImageUrl } from '@/api/client';
import { showToast } from '@/components/layout/Toast';

const MIN_MOTIVO = 5;
const MAX_MOTIVO = 300;

/** Portada subida por la tienda: se publica sin revision previa y soporte puede retirarla. */
export default function PortadaTienda({ sellerId, coverUrl }: { sellerId: number; coverUrl: string }) {
  const queryClient = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState('');

  const quitar = useMutation({
    mutationFn: () => quitarPortadaTienda(sellerId, motivo.trim()),
    onSuccess: () => {
      showToast('Portada retirada. Se avisó a la tienda.');
      queryClient.invalidateQueries({ queryKey: ['seller', sellerId] });
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      showToast(error?.response?.data?.message || 'No se pudo quitar la portada');
    },
  });

  return (
    <div className="seller-profile-panel">
      <h3 className="seller-profile-panel-title">Portada de la tienda</h3>
      <img
        src={resolveProfileImageUrl(coverUrl) ?? undefined}
        alt="Portada subida por la tienda"
        style={{ width: '100%', aspectRatio: '4 / 1', objectFit: 'cover', borderRadius: 12, background: '#e2e8f0' }}
      />
      <p className="row-sub">Retírala si muestra teléfonos, correos, direcciones web o contenido que no corresponde.</p>
      {confirmando ? (
        <>
          <textarea
            rows={3}
            maxLength={MAX_MOTIVO}
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            aria-label="Motivo del retiro"
            placeholder="Motivo (la tienda lo verá)"
            style={{ width: '100%', boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit' }}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="danger-button"
              disabled={motivo.trim().length < MIN_MOTIVO || quitar.isPending}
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
            Quitar portada
          </button>
        </div>
      )}
    </div>
  );
}
