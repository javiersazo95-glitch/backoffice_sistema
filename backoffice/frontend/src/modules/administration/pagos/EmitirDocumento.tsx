import { useState } from 'react';
import { mensajeDeError } from '@/api/client';
import { useFacturacion, type DocumentoEmitido } from '@/api/facturacion';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';

/**
 * Botón «Emitir» con confirmación en el mismo lugar: un documento emitido no se puede deshacer. No aparece si la
 * emisión está apagada, y debajo sigue la carga a mano.
 */
export default function EmitirDocumento({ nombre, total, receptor, falta, emitir, onEmitido, onOcupado }: {
  /** «factura», «boleta» o «nota de crédito». */
  nombre: string;
  total: string;
  receptor: string;
  /** Lo que impide emitir, o null. */
  falta: string | null;
  emitir: () => Promise<DocumentoEmitido>;
  onEmitido: () => void;
  onOcupado?: (ocupado: boolean) => void;
}) {
  const { disponible, prueba } = useFacturacion();
  const [confirmando, setConfirmando] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);
  const [error, setError] = useState('');
  if (!disponible) return null;

  const confirmar = async () => {
    setEmitiendo(true);
    onOcupado?.(true);
    setError('');
    try {
      const doc = await emitir();
      showToast(`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${doc.prueba ? 'de prueba ' : ''}emitida, folio ${doc.folio}.`);
      onEmitido();
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo emitir el documento.'));
      setConfirmando(false);
    } finally {
      setEmitiendo(false);
      onOcupado?.(false);
    }
  };

  return (
    <div className="emitir-doc">
      {confirmando ? (
        <>
          <span>¿Emitir la {nombre} {prueba ? 'de prueba ' : ''}por <strong>{total}</strong> a {receptor}?{prueba ? '' : ' No se puede deshacer.'}</span>
          <div className="emitir-doc-acciones">
            <button type="button" className="secondary-button" disabled={emitiendo} onClick={() => setConfirmando(false)}>Cancelar</button>
            <button type="button" className="primary-button" disabled={emitiendo} onClick={() => void confirmar()}>{emitiendo ? 'Emitiendo…' : 'Sí, emitir'}</button>
          </div>
        </>
      ) : (
        <>
          <span>{falta ?? (prueba ? 'Documento de prueba, sin validez tributaria.' : 'Se emite con estos datos y queda registrado solo.')}</span>
          <button type="button" className="primary-button" disabled={falta !== null} onClick={() => setConfirmando(true)}>
            <UiIcon name="receipt" /> Emitir {nombre}
          </button>
        </>
      )}
      {error ? <p className="emitir-doc-error" role="alert">{error}</p> : null}
      <small>¿Ya la emitiste en el SII? Cárgala a mano aquí abajo.</small>
    </div>
  );
}
