import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { reactivateBuyer, suspendBuyer } from '@/api/buyers';
import { mensajeDeError } from '@/api/client';
import UiIcon from '@/components/shared/UiIcon';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { BuyerProfileData } from '@/types/buyer';
import { DURACIONES_SUSPENSION } from './status';

const MOTIVO_MIN = 5;
const MOTIVO_MAX = 300;

interface BuyerActionModalProps {
  accion: 'suspender' | 'reactivar';
  id: number;
  nombre: string;
  onClose: () => void;
  onDone: (ficha: BuyerProfileData) => void;
}

/** Suspender o reactivar a un comprador, siempre con un motivo. */
export default function BuyerActionModal({ accion, id, nombre, onClose, onDone }: BuyerActionModalProps) {
  const isMobile = useIsMobile();
  useLockBodyScroll(isMobile);
  const [motivo, setMotivo] = useState('');
  const [duracion, setDuracion] = useState('7_DIAS');
  const suspender = accion === 'suspender';
  const texto = motivo.trim();
  const envio = useMutation({
    mutationFn: () => (suspender ? suspendBuyer(id, texto, duracion) : reactivateBuyer(id, texto)),
    onSuccess: onDone,
  });
  const puedeEnviar = texto.length >= MOTIVO_MIN && !envio.isPending;
  const cerrar = () => { if (!envio.isPending) onClose(); };
  const titulo = suspender ? 'Suspender comprador' : 'Reactivar comprador';

  const enviar = (event: FormEvent) => {
    event.preventDefault();
    if (puedeEnviar) envio.mutate();
  };

  return createPortal(
    <div className="case-modal-backdrop" onClick={cerrar} style={{ zIndex: 1200 }}>
      <div className="case-modal" role="dialog" aria-modal="true" aria-labelledby="buyer-action-title" onClick={(e) => e.stopPropagation()}>
        <div className="case-modal-header">
          <span className="case-modal-icon" style={suspender ? { backgroundColor: '#fee2e2', color: '#dc2626' } : { backgroundColor: '#dcfce7', color: '#15803d' }}>
            <UiIcon name={suspender ? 'shieldX' : 'shieldCheck'} />
          </span>
          <div className="case-modal-title">
            <h2 id="buyer-action-title">{titulo}</h2>
            <p>{nombre}</p>
          </div>
          <button className="ghost-button" type="button" onClick={cerrar} disabled={envio.isPending}>Cerrar</button>
        </div>
        <form className="case-modal-body" onSubmit={enviar}>
          <p className="row-sub">
            {suspender
              ? 'No podrá comprar, cotizar ni escribir en la Comunidad, pero seguirá viendo sus pedidos. El motivo le llega por correo y notificación.'
              : 'Podrá volver a comprar, cotizar y escribir en la Comunidad. Le avisamos por correo y notificación.'}
          </p>
          {suspender && (
            <label className="blocked-review-field">
              <span>Duración *</span>
              <select className="select" value={duracion} onChange={(e) => setDuracion(e.target.value)} disabled={envio.isPending}>
                {DURACIONES_SUSPENSION.map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
              </select>
            </label>
          )}
          <label className="blocked-review-field">
            <span>Motivo *</span>
            <textarea rows={4} maxLength={MOTIVO_MAX} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus disabled={envio.isPending}
              placeholder={suspender ? 'Ej.: insultó a dos tiendas en el chat y ya se le había advertido.' : 'Ej.: se revisó el caso y no correspondía la suspensión.'} />
            <small style={{ color: '#64748b' }}>Mínimo {MOTIVO_MIN} caracteres ({motivo.length}/{MOTIVO_MAX}).</small>
          </label>
          {envio.isError && (
            <p role="alert" style={{ margin: 0, fontSize: 13, color: '#b91c1c' }}>
              {mensajeDeError(envio.error, suspender ? 'No se pudo suspender al comprador.' : 'No se pudo reactivar al comprador.')}
            </p>
          )}
          <div className="blocked-review-footer">
            <button className="secondary-button" type="button" onClick={cerrar} disabled={envio.isPending}>Cancelar</button>
            <button className={`primary-button${suspender ? ' danger-primary-button' : ''}`} type="submit" disabled={!puedeEnviar}>
              {envio.isPending ? 'Guardando…' : titulo}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
