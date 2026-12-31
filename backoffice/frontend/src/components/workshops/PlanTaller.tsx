import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDeError } from '@/api/client';
import {
  aplicarAccionPlanTaller, getPlanTaller, getUrlDocumentoCobro, type AccionPlan, type CobroPlanTaller, type EstadoPlanTaller,
} from '@/api/planes';
import EmitirDocumentoCobro from '@/components/sellers/EmitirDocumentoCobro';
import Badge from '@/components/shared/Badge';
import ProfilePagination from '@/components/shared/ProfilePagination';
import { showToast } from '@/components/layout/Toast';
import { useAuth } from '@/context/AuthContext';
import { useLista } from '@/hooks/useRemoteConfig';
import { Role } from '@/types/auth';

const ESTADOS: Record<EstadoPlanTaller, { etiqueta: string; color: string }> = {
  PRUEBA: { etiqueta: 'Sin mensualidad', color: 'blue' },
  ACTIVA: { etiqueta: 'Al día', color: 'green' },
  IMPAGA: { etiqueta: 'Pago pendiente', color: 'red' },
  PAUSADA: { etiqueta: 'Cobro en pausa', color: '' },
};

const COBRO_ESTADO: Record<CobroPlanTaller['estado'], { etiqueta: string; color: string }> = {
  PENDIENTE: { etiqueta: 'Pendiente', color: 'amber' },
  PAGADO: { etiqueta: 'Pagado', color: 'green' },
  RECHAZADO: { etiqueta: 'No pagado', color: 'red' },
  ANULADO: { etiqueta: 'Anulado', color: '' },
};

const MIN_MOTIVO = 10;
const MAX_MOTIVO = 300;
const OTRO = 'otro';
const COBROS_POR_PAGINA = 5;
const CAMPO = { boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff' } as const;

/** Respaldo si el mantenedor aún no entrega las listas `MOTIVO_PLAN_*` (las mismas de las tiendas). */
const respaldo = (etiquetas: string[]) => etiquetas.map((etiqueta, orden) => ({
  valor: String(orden), etiqueta, orden, descripcion: null, esDefault: false, iconoUrl: null, color: null, metadata: null,
}));
const MOTIVOS_PLAZO = respaldo(['Problema puntual con el banco o la tarjeta.', 'La tienda está cambiando su tarjeta.',
  'Fecha de pago acordada con la tienda.', 'Error en el cobro.']);
const MOTIVOS_EXTENDER = respaldo(['Demora nuestra en la carga o activación.', 'Falla de la plataforma que afectó a la tienda.',
  'Acuerdo comercial con la tienda.']);

const pesos = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;

/** Las fechas sin hora se leen a mediodía para que no retrocedan un día. */
const fecha = (valor?: string | null) =>
  valor ? new Date(valor.length === 10 ? `${valor}T12:00:00` : valor).toLocaleDateString('es-CL') : '—';

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div style={{ display: 'grid', gap: 2 }}>
      <span className="row-sub">{titulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

/**
 * El plan del taller en su ficha (I16): estado, tarjeta, cobros y la factura o boleta de cada uno. Lo ven quienes ven
 * la ficha; emitir y abrir el documento es del super administrador, igual que en las tiendas.
 */
export default function PlanTaller({ usuarioId, cancelacionALaVista = false }: { usuarioId: number; /** La ficha ya muestra el aviso de cancelación. */ cancelacionALaVista?: boolean }) {
  const { user } = useAuth();
  const puedeAdministrar = user?.role === Role.SUPER_ADMIN;
  const [facturando, setFacturando] = useState<CobroPlanTaller | null>(null);
  const queryClient = useQueryClient();
  const [accion, setAccion] = useState<AccionPlan | null>(null);
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const [meses, setMeses] = useState(1);
  const [pagina, setPagina] = useState(0);
  const motivos = { plazo: useLista('MOTIVO_PLAN_PLAZO', MOTIVOS_PLAZO), extender: useLista('MOTIVO_PLAN_EXTENDER', MOTIVOS_EXTENDER) };
  // Las etiquetas hablan de la tienda: se leen como taller en esta ficha.
  const opciones = (cual: AccionPlan) => motivos[cual].map((o) => ({ ...o, etiqueta: o.etiqueta.replace(/la tienda/gi, 'el taller') }));
  const motivo = elegido === OTRO ? escrito.trim()
    : accion ? opciones(accion).find((o) => o.valor === elegido)?.etiqueta ?? '' : '';
  const cerrar = () => { setAccion(null); setElegido(''); setEscrito(''); setMeses(1); };
  const aplicar = useMutation({
    mutationFn: (elegida: AccionPlan) => aplicarAccionPlanTaller(usuarioId, elegida, { motivo, meses: elegida === 'extender' ? meses : undefined }),
    onSuccess: (actualizado) => {
      queryClient.setQueryData(['taller-plan', usuarioId], actualizado);
      showToast('Plan actualizado. Se avisó al taller.');
      cerrar();
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo actualizar el plan')),
  });
  const { data: plan, isLoading, isError } = useQuery({ queryKey: ['taller-plan', usuarioId], queryFn: () => getPlanTaller(usuarioId) });

  if (isLoading) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">Cargando…</p></div>;
  if (isError || !plan) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">No pudimos cargar el plan.</p></div>;
  // Sin plan ni cobros no hay nada que mostrar: el taller sigue con el servicio de siempre.
  if (!plan.estado && plan.cobros.length === 0) return null;

  // La actualización del plan puede traer menos cobros: la página nunca queda fuera de rango.
  const totalPaginas = Math.ceil(plan.cobros.length / COBROS_POR_PAGINA);
  const paginaActual = Math.min(pagina, Math.max(totalPaginas - 1, 0));
  const cobrosVisibles = plan.cobros.slice(paginaActual * COBROS_POR_PAGINA, (paginaActual + 1) * COBROS_POR_PAGINA);
  const estado = plan.estado ? ESTADOS[plan.estado] ?? { etiqueta: 'Sin dato', color: '' } : null;
  const { acciones } = plan;
  const textos: Record<AccionPlan, { boton: string; efecto: string }> = {
    plazo: { boton: 'Dar plazo', efecto: `Suma ${acciones.plazoDias} días para pagar y mantiene su plan; si aún tiene plazo, se agregan al final. Si no paga, pasa al Gratis y sigue visible.` },
    extender: { boton: 'Extender gratis', efecto: 'La primera mensualidad se corre la cantidad de meses que elijas.' },
  };
  const disponibles = ([['plazo', acciones.darPlazo], ['extender', acciones.extender]] as const)
    .filter(([, puede]) => puede).map(([clave]) => clave);
  const verDocumento = async (cobro: CobroPlanTaller) => {
    try {
      window.open(await getUrlDocumentoCobro(cobro.id, 'taller'), '_blank', 'noopener');
    } catch {
      showToast('No se pudo abrir el documento');
    }
  };

  return (
    <div className="seller-profile-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h3 className="seller-profile-panel-title" style={{ margin: 0 }}>Plan del taller</h3>
        {estado ? <Badge text={estado.etiqueta} variant={estado.color || estado.etiqueta} /> : null}
      </div>

      {plan.estado ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14 }}>
          {plan.mensualidad != null ? <Dato titulo="Mensualidad" valor={pesos(plan.mensualidad)} /> : null}
          {plan.primerCobro ? <Dato titulo="Primer cobro" valor={fecha(plan.primerCobro)} /> : null}
          {plan.plazoHasta ? <Dato titulo="Plazo para pagar" valor={`Hasta el ${fecha(plan.plazoHasta)}`} /> : null}
          {plan.activadaAt ? <Dato titulo="Activado" valor={fecha(plan.activadaAt)} /> : null}
          {plan.dentroCupo != null ? <Dato titulo="Cupo sin mensualidad" valor={plan.dentroCupo ? 'Dentro' : 'Fuera'} /> : null}
          {plan.tarjeta ? <Dato titulo="Tarjeta" valor={plan.tarjeta} /> : null}
        </div>
      ) : null}

      {plan.estado === 'IMPAGA' ? <p className="row-sub">Si no paga dentro del plazo, pasa al Gratis. El taller sigue visible.</p> : null}
      {plan.bajaSolicitadaAt && !cancelacionALaVista ? <p className="row-sub">Canceló el {fecha(plan.bajaSolicitadaAt)}{plan.bajaMotivo ? `: «${plan.bajaMotivo}»` : ''}</p> : null}

      {plan.cobros.length > 0 ? (
        <div className="table-wrap">
          <table className="wide-table seller-profile-table">
            <thead><tr><th>Concepto</th><th>Fecha</th><th>Período</th><th>Monto</th><th>Estado</th><th>Documento</th></tr></thead>
            <tbody>
              {cobrosVisibles.map((cobro) => (
                <tr key={cobro.id}>
                  <td>{cobro.concepto === 'INSCRIPCION' ? 'Inscripción' : 'Mensualidad'}</td>
                  <td>{fecha(cobro.fecha)}</td>
                  <td>{cobro.periodoDesde ? `${fecha(cobro.periodoDesde)} al ${fecha(cobro.periodoHasta)}` : '—'}</td>
                  <td>{pesos(cobro.monto)}</td>
                  <td><Badge text={COBRO_ESTADO[cobro.estado].etiqueta} variant={COBRO_ESTADO[cobro.estado].color || cobro.estado} /></td>
                  <td>
                    {cobro.documentoFolio ? (
                      <span>
                        {cobro.documentoTipo === 'BOLETA' ? 'Boleta' : 'Factura'} N.º {cobro.documentoFolio}
                        {puedeAdministrar ? <button type="button" className="secondary-button" style={{ marginLeft: 10 }} onClick={() => verDocumento(cobro)}>Ver</button> : null}
                      </span>
                    ) : cobro.porFacturar ? (
                      puedeAdministrar
                        ? <button type="button" className="secondary-button" onClick={() => setFacturando(cobro)}>Emitir</button>
                        : <Badge text="Por facturar" variant="amber" />
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ProfilePagination page={paginaActual} totalPages={totalPaginas} onPageChange={setPagina} />
        </div>
      ) : null}

      {puedeAdministrar && facturando ? (
        <EmitirDocumentoCobro cobro={facturando} sellerId={usuarioId} perfil="taller"
          onListo={() => setFacturando(null)} onCancelar={() => setFacturando(null)} />
      ) : null}

      {puedeAdministrar && accion ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <strong>{textos[accion].boton}</strong>
          <span className="row-sub">{textos[accion].efecto}</span>
          {accion === 'extender' ? (
            <select value={meses} onChange={(e) => setMeses(Number(e.target.value))} aria-label="Meses sin mensualidad" style={{ ...CAMPO, width: 160 }}>
              {Array.from({ length: acciones.mesesMaximos }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n} {n === 1 ? 'mes' : 'meses'}</option>
              ))}
            </select>
          ) : null}
          <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Motivo" style={{ ...CAMPO, width: '100%' }}>
            <option value="">Elige el motivo (queda en la bitácora)</option>
            {opciones(accion).map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
            <option value={OTRO}>Otro (escribirlo)</option>
          </select>
          {elegido === OTRO ? (
            <textarea rows={2} maxLength={MAX_MOTIVO} value={escrito} onChange={(e) => setEscrito(e.target.value)}
              aria-label="Escribe el motivo" placeholder={`Escribe el motivo (mínimo ${MIN_MOTIVO} caracteres)`} style={{ ...CAMPO, width: '100%' }} />
          ) : null}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="primary-button" disabled={motivo.length < MIN_MOTIVO || aplicar.isPending} onClick={() => aplicar.mutate(accion)}>
              {aplicar.isPending ? 'Guardando…' : 'Confirmar'}
            </button>
            <button type="button" className="secondary-button" disabled={aplicar.isPending} onClick={cerrar}>Cancelar</button>
          </div>
        </div>
      ) : null}

      {puedeAdministrar && !accion && disponibles.length > 0 ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {disponibles.map((clave) => (
            <button key={clave} type="button" className="secondary-button" onClick={() => setAccion(clave)}>{textos[clave].boton}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
