import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { enviarReinicioClave, getAccesoCuenta } from '@/api/accesoCuenta';
import { mensajeDeError } from '@/api/client';
import { formatDateTime } from '@/utils/formatters';
import UiIcon from './UiIcon';

const MOTIVO_MIN = 5;
const MOTIVO_MAX = 200;

interface AccesoCuentaProps {
  usuarioId: number;
  nombre: string;
}

/**
 * Acceso de una cuenta: si está bloqueada por intentos fallidos y el botón para mandarle al dueño un enlace con que crea una
 * contraseña nueva. Sirve para la ficha de cualquier cuenta; el operador nunca ve el enlace ni la contraseña.
 */
export default function AccesoCuenta({ usuarioId, nombre }: AccesoCuentaProps) {
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const clave = ['acceso-cuenta', usuarioId];
  const acceso = useQuery({ queryKey: clave, queryFn: () => getAccesoCuenta(usuarioId) });
  const envio = useMutation({
    mutationFn: (texto: string) => enviarReinicioClave(usuarioId, texto),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: clave }); },
  });

  const abrir = () => {
    setMotivo('');
    envio.reset();
    setAbierto(true);
  };
  const cerrar = () => { if (!envio.isPending) setAbierto(false); };

  if (acceso.isLoading) return <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Cargando acceso…</p>;
  if (acceso.isError || !acceso.data) {
    return (
      <p role="alert" style={{ margin: 0, fontSize: 13, color: '#b91c1c' }}>
        {mensajeDeError(acceso.error, 'No se pudo cargar el acceso de la cuenta.')}
      </p>
    );
  }

  const { conClave, bloqueada, bloqueadaDesde, ultimoEnlaceAt } = acceso.data;
  const texto = motivo.trim();
  const motivoOk = texto.length >= MOTIVO_MIN;
  const tituloId = `reinicio-clave-${usuarioId}`;

  return (
    <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
      {bloqueada && (
        <p role="status" style={{ margin: 0, padding: '8px 12px', borderRadius: 8, border: '1px solid #fde68a', background: '#fffbeb', color: '#92400e', fontSize: 13 }}>
          Cuenta bloqueada{bloqueadaDesde ? ` desde el ${formatDateTime(bloqueadaDesde)}` : ''} por intentos fallidos.
        </p>
      )}
      <button className="secondary-button" type="button" onClick={abrir} disabled={!conClave}
        aria-describedby={conClave ? undefined : `${tituloId}-nota`}>
        <UiIcon name="lock" /> Reiniciar contraseña
      </button>
      {!conClave && (
        <small id={`${tituloId}-nota`} style={{ color: '#64748b' }}>Esta cuenta no tiene contraseña: entra con Google o todavía no la crea.</small>
      )}
      {conClave && ultimoEnlaceAt && (
        <small style={{ color: '#64748b' }}>Último enlace enviado: {formatDateTime(ultimoEnlaceAt)}</small>
      )}

      {/* Portal: las fichas viven dentro de otros modales. */}
      {abierto && createPortal(
        <div className="modal-backdrop" style={{ zIndex: 1300 }} onClick={cerrar}>
          <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby={tituloId}
            style={{ width: 'min(480px, 95%)' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-block">
                <h2 id={tituloId}>Reiniciar contraseña</h2>
                <p>{nombre}</p>
              </div>
              <button className="icon-button" type="button" onClick={cerrar} aria-label="Cerrar" disabled={envio.isPending}>
                <UiIcon name="close" />
              </button>
            </div>

            {envio.data ? (
              <div role="status" style={{ padding: 20, fontSize: 13.5, lineHeight: 1.5 }}>
                Enviamos el enlace a <strong>{envio.data.enviadoA}</strong>. Vence el {formatDateTime(envio.data.venceAt)}.
              </div>
            ) : (
              <form id={`${tituloId}-form`} style={{ padding: 20, display: 'grid', gap: 12 }}
                onSubmit={(e) => { e.preventDefault(); if (motivoOk && !envio.isPending) envio.mutate(texto); }}>
                <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
                  Le llegará un correo con un enlace para crear una contraseña nueva. Dura 1 hora. Al usarlo se
                  desbloquea la cuenta y se cierran sus sesiones.
                </p>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Motivo *</span>
                  <textarea className="textarea" rows={3} maxLength={MOTIVO_MAX} value={motivo} autoFocus
                    placeholder="Ej: Escribió a soporte porque no puede entrar." disabled={envio.isPending}
                    onChange={(e) => setMotivo(e.target.value)} />
                  <small style={{ color: '#64748b' }}>Queda en la auditoría. Mínimo {MOTIVO_MIN} caracteres ({motivo.length}/{MOTIVO_MAX}).</small>
                </label>
                {envio.isError && (
                  <p role="alert" style={{ margin: 0, fontSize: 13, color: '#b91c1c' }}>{mensajeDeError(envio.error, 'No se pudo enviar el enlace.')}</p>
                )}
              </form>
            )}

            <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="secondary-button" type="button" onClick={cerrar} disabled={envio.isPending}>
                {envio.data ? 'Cerrar' : 'Cancelar'}
              </button>
              {!envio.data && (
                <button className="primary-button" type="submit" form={`${tituloId}-form`} disabled={!motivoOk || envio.isPending}>
                  {envio.isPending ? 'Enviando…' : 'Enviar enlace'}
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
