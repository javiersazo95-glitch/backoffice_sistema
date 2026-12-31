import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { aplicarAccionPlan, getPlanTienda, getUrlDocumentoCobro, type AccionPlan, type CobroPlan } from '@/api/planes';
import EmitirDocumentoCobro from './EmitirDocumentoCobro';
import Badge from '@/components/shared/Badge';
import ProfilePagination from '@/components/shared/ProfilePagination';
import { showToast } from '@/components/layout/Toast';
import { useAuth } from '@/context/AuthContext';
import { useLista } from '@/hooks/useRemoteConfig';
import { Role } from '@/types/auth';
import { estadoPlanTienda } from '@/utils/planes';

const MIN_MOTIVO = 10;
const MAX_MOTIVO = 300;
const OTRO = 'otro';
const COBROS_POR_PAGINA = 5;
const CAMPO = { boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff' } as const;

const COBRO_ESTADO: Record<CobroPlan['estado'], { etiqueta: string; color: string }> = {
  PENDIENTE: { etiqueta: 'Pendiente', color: 'amber' },
  PAGADO: { etiqueta: 'Pagado', color: 'green' },
  RECHAZADO: { etiqueta: 'No pagado', color: 'red' },
  ANULADO: { etiqueta: 'Anulado', color: '' },
};

/** Respaldo si el mantenedor aún no entrega las listas `MOTIVO_PLAN_*`. */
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
 * El plan de la tienda en su ficha. Confianza lo ve; las acciones, que mueven cobros, son del super
 * administrador y piden un motivo que queda en la bitácora.
 */
export default function PlanTienda({ sellerId }: { sellerId: number }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [accion, setAccion] = useState<AccionPlan | null>(null);
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const motivos = {
    plazo: useLista('MOTIVO_PLAN_PLAZO', MOTIVOS_PLAZO),
    extender: useLista('MOTIVO_PLAN_EXTENDER', MOTIVOS_EXTENDER),
  };
  // Queda en la bitácora el texto: la etiqueta elegida, o lo escrito cuando es «Otro».
  const motivo = elegido === OTRO ? escrito.trim()
    : accion ? motivos[accion].find((opcion) => opcion.valor === elegido)?.etiqueta ?? '' : '';
  const [meses, setMeses] = useState(1);
  const [verConvenio, setVerConvenio] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [facturando, setFacturando] = useState<CobroPlan | null>(null);
  const { data: plan, isLoading, isError } = useQuery({ queryKey: ['seller-plan', sellerId], queryFn: () => getPlanTienda(sellerId) });

  const cerrar = () => { setAccion(null); setElegido(''); setEscrito(''); setMeses(1); };
  const aplicar = useMutation({
    mutationFn: (elegida: AccionPlan) => aplicarAccionPlan(sellerId, elegida, {
      motivo, meses: elegida === 'extender' ? meses : undefined,
    }),
    onSuccess: (actualizado) => {
      queryClient.setQueryData(['seller-plan', sellerId], actualizado);
      queryClient.invalidateQueries({ queryKey: ['seller', sellerId] });
      showToast('Plan actualizado. Se avisó a la tienda.');
      cerrar();
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      showToast(error?.response?.data?.message || 'No se pudo actualizar el plan');
    },
  });

  if (isLoading) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">Cargando…</p></div>;
  if (isError || !plan) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">No pudimos cargar el plan.</p></div>;

  const verDocumento = async (cobro: CobroPlan) => {
    try {
      window.open(await getUrlDocumentoCobro(cobro.id), '_blank', 'noopener');
    } catch {
      showToast('No se pudo abrir el documento');
    }
  };

  // La actualización del plan puede traer menos cobros: la página nunca queda fuera de rango.
  const totalPaginas = Math.ceil(plan.cobros.length / COBROS_POR_PAGINA);
  const paginaActual = Math.min(pagina, Math.max(totalPaginas - 1, 0));
  const cobrosVisibles = plan.cobros.slice(paginaActual * COBROS_POR_PAGINA, (paginaActual + 1) * COBROS_POR_PAGINA);
  const estado = estadoPlanTienda(plan.estado);
  const { acciones } = plan;
  const puedeAdministrar = user?.role === Role.SUPER_ADMIN;
  const textos: Record<AccionPlan, { boton: string; efecto: string }> = {
    plazo: { boton: 'Dar plazo', efecto: `Suma ${acciones.plazoDias} días para pagar y mantiene su plan. Si no paga, pasa al Gratis y sigue visible.` },
    extender: { boton: 'Extender gratis', efecto: 'La primera mensualidad se corre la cantidad de meses que elijas.' },
  };
  const disponibles = ([['plazo', acciones.darPlazo], ['extender', acciones.extender]] as const)
    .filter(([, puede]) => puede).map(([clave]) => clave);

  return (
    <div className="seller-profile-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h3 className="seller-profile-panel-title" style={{ margin: 0 }}>Plan{plan.planNombre ? ` ${plan.planNombre}` : ''}</h3>
        {estado.etiqueta !== `Plan ${plan.planNombre}` && <Badge text={estado.etiqueta} variant={estado.color || estado.etiqueta} />}
      </div>

      {plan.estado === 'ANTERIOR' ? (
        <p className="row-sub">Sin implementación ni mensualidad: mantiene las condiciones con las que se incorporó.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14 }}>
          {plan.mensualidad != null ? <Dato titulo="Mensualidad" valor={pesos(plan.mensualidad)} /> : null}
          {plan.primerCobro ? <Dato titulo="Primer cobro" valor={fecha(plan.primerCobro)} /> : null}
          {plan.plazoHasta ? <Dato titulo="Plazo para pagar" valor={`Hasta el ${fecha(plan.plazoHasta)}`} /> : null}
          {plan.activadaAt ? <Dato titulo="Activada" valor={fecha(plan.activadaAt)} /> : null}
          {plan.dentroCupo != null ? <Dato titulo="Cupo de meses gratis" valor={plan.dentroCupo ? 'Dentro' : 'Fuera'} /> : null}
          {plan.tarjeta ? <Dato titulo="Tarjeta" valor={plan.tarjeta} /> : null}
        </div>
      )}

      {plan.estado === 'PLAN_GRATIS' ? <p className="row-sub">Sin tarjeta ni mensualidad. La tienda sigue visible.</p> : null}
      {plan.estado === 'CON_DEUDA' ? <p className="row-sub">Venció el plazo para pagar: pasa al Gratis en la próxima revisión. La tienda sigue visible.</p> : null}
      {plan.estado === 'CON_PLAZO' ? <p className="row-sub">Si no paga dentro del plazo, pasa al Gratis. La tienda sigue visible.</p> : null}

      {plan.garantiaMotivo ? <p className="row-sub">Pidió la garantía el {fecha(plan.garantiaSolicitadaAt)}: «{plan.garantiaMotivo}»</p> : null}
      {plan.bajaSolicitadaAt ? <p className="row-sub">Pidió la baja el {fecha(plan.bajaSolicitadaAt)}{plan.bajaMotivo ? `: «${plan.bajaMotivo}»` : ''}</p> : null}

      {plan.cobros.length > 0 ? (
        <div className="table-wrap">
          <table className="wide-table seller-profile-table">
            <thead><tr><th>Concepto</th><th>Fecha</th><th>Período</th><th>Monto</th><th>Estado</th><th>Documento</th></tr></thead>
            <tbody>
              {cobrosVisibles.map((cobro, posicion) => (
                <tr key={`${cobro.concepto}-${cobro.fecha}-${posicion}`}>
                  <td>{cobro.concepto === 'IMPLEMENTACION' ? 'Implementación' : 'Mensualidad'}</td>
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
        <EmitirDocumentoCobro cobro={facturando} sellerId={sellerId}
          onListo={() => setFacturando(null)} onCancelar={() => setFacturando(null)} />
      ) : null}

      {puedeAdministrar ? (
        accion ? (
          <div style={{ display: 'grid', gap: 8 }}>
            <strong>{textos[accion].boton}</strong>
            <span className="row-sub">{textos[accion].efecto}</span>
            {accion === 'extender' ? (
              <select value={meses} onChange={(event) => setMeses(Number(event.target.value))} aria-label="Meses sin mensualidad" style={{ ...CAMPO, width: 160 }}>
                {Array.from({ length: acciones.mesesMaximos }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n} {n === 1 ? 'mes' : 'meses'}</option>
                ))}
              </select>
            ) : null}
            <select value={elegido} onChange={(event) => setElegido(event.target.value)} aria-label="Motivo" style={{ ...CAMPO, width: '100%' }}>
              <option value="">Elige el motivo (queda en la bitácora)</option>
              {motivos[accion].map((opcion) => <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>)}
              <option value={OTRO}>Otro (escribirlo)</option>
            </select>
            {elegido === OTRO ? (
              <textarea rows={2} maxLength={MAX_MOTIVO} value={escrito} onChange={(event) => setEscrito(event.target.value)}
                aria-label="Escribe el motivo" placeholder={`Escribe el motivo (mínimo ${MIN_MOTIVO} caracteres)`} style={{ ...CAMPO, width: '100%' }} />
            ) : null}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="primary-button"
                disabled={motivo.length < MIN_MOTIVO || aplicar.isPending} onClick={() => aplicar.mutate(accion)}>
                {aplicar.isPending ? 'Guardando…' : 'Confirmar'}
              </button>
              <button type="button" className="secondary-button" disabled={aplicar.isPending} onClick={cerrar}>Cancelar</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {disponibles.map((clave) => (
                <button key={clave} type="button" className="secondary-button"
                  onClick={() => { setVerConvenio(false); setAccion(clave); }}>{textos[clave].boton}</button>
              ))}
              <button type="button" className="secondary-button" aria-expanded={verConvenio}
                onClick={() => setVerConvenio((visible) => !visible)}>Convenio</button>
            </div>
            {verConvenio ? <span className="row-sub">Los beneficios de convenio están por definir. Por ahora no cambia nada en el plan.</span> : null}
          </div>
        )
      ) : null}
    </div>
  );
}
