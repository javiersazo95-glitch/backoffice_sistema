import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import * as administrationApi from '@/api/administration';
import { mensajeDeError } from '@/api/client';
import UiIcon from '@/components/shared/UiIcon';
import { formatCurrency } from '@/utils/formatters';

import { BCI_NOMINA_MIME_TYPE } from '../constants';
import { downloadFile } from '../utils';

type Props = { nomina: administrationApi.UltimaNomina; pendientes: number; de: 'tiendas' | 'socios' | 'captadores' };

/**
 * Una nómina exportada queda abierta hasta procesar su pago o anularla: mientras tanto no se exporta otra, porque llevaría los mismos
 * retiros y subir las dos los pagaría dos veces.
 */
export function NominaAbierta({ nomina, pendientes, de }: Props) {
  const queryClient = useQueryClient();
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  const descargar = useMutation({
    mutationFn: () => administrationApi.descargarNominaDeNuevo(nomina.nominaId),
    onSuccess: (n) => {
      setError('');
      downloadFile(n.fileName, n.blob, n.blob.type || BCI_NOMINA_MIME_TYPE);
    },
    onError: async (e: unknown) => setError(await administrationApi.mensajeDeErrorDeNomina(e)),
  });
  const anular = useMutation({
    mutationFn: () => administrationApi.anularNomina(nomina.nominaId, motivo.trim()),
    onSuccess: () => {
      setAnulando(false);
      setMotivo('');
      setError('');
      void queryClient.invalidateQueries({ queryKey: ['admin-ultimas-nominas'] });
    },
    onError: (e: unknown) => setError(mensajeDeError(e, 'No se pudo anular la nómina.')),
  });

  return (
    <div className="notice pp-cycle-notice" style={{ marginBottom: 15 }} data-testid={`nomina-abierta-${de}`}>
      <UiIcon name="bank" />
      <div style={{ display: 'grid', gap: 8 }}>
        <p>
          <strong>Nómina N.º {nomina.nominaId} de {de} sin pagar:</strong> {pendientes} {pendientes === 1 ? 'retiro' : 'retiros'}, total exportado{' '}
          {formatCurrency(nomina.totalConciliado)}. Para exportar otra, procesa su pago o anúlala.
        </p>
        {anulando ? (
          <form
            style={{ display: 'grid', gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (motivo.trim()) anular.mutate();
            }}
          >
            <label>
              ¿Por qué la anulas? Hazlo solo si no la subiste al banco o si el banco la rechazó entera.
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} autoFocus style={{ display: 'block', width: '100%', marginTop: 4 }} />
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="danger-button" type="submit" disabled={!motivo.trim() || anular.isPending}>{anular.isPending ? 'Anulando...' : 'Anular nómina'}</button>
              <button className="secondary-button" type="button" onClick={() => setAnulando(false)} disabled={anular.isPending}>Volver</button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="secondary-button" type="button" onClick={() => descargar.mutate()} disabled={descargar.isPending}>
              <UiIcon name="download" /> {descargar.isPending ? 'Descargando...' : 'Descargar de nuevo'}
            </button>
            <button className="secondary-button" type="button" onClick={() => { setError(''); setAnulando(true); }}>Anular</button>
          </div>
        )}
        {error ? <p role="alert" style={{ color: 'var(--danger, #b42318)' }}>{error}</p> : null}
      </div>
    </div>
  );
}
