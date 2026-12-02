import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPlanTaller, getUrlDocumentoCobro, type CobroPlanTaller, type EstadoPlanTaller } from '@/api/planes';
import EmitirDocumentoCobro from '@/components/sellers/EmitirDocumentoCobro';
import Badge from '@/components/shared/Badge';
import { showToast } from '@/components/layout/Toast';
import { useAuth } from '@/context/AuthContext';
import { Role } from '@/types/auth';

const ESTADOS: Record<EstadoPlanTaller, { etiqueta: string; color: string }> = {
  PRUEBA: { etiqueta: 'Sin mensualidad', color: 'blue' },
  ACTIVA: { etiqueta: 'Al día', color: 'green' },
  IMPAGA: { etiqueta: 'Impaga', color: 'red' },
  PAUSADA: { etiqueta: 'Cobro en pausa', color: '' },
};

const COBRO_ESTADO: Record<CobroPlanTaller['estado'], { etiqueta: string; color: string }> = {
  PENDIENTE: { etiqueta: 'Pendiente', color: 'amber' },
  PAGADO: { etiqueta: 'Pagado', color: 'green' },
  RECHAZADO: { etiqueta: 'No pagado', color: 'red' },
  ANULADO: { etiqueta: 'Anulado', color: '' },
};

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
export default function PlanTaller({ usuarioId }: { usuarioId: number }) {
  const { user } = useAuth();
  const puedeAdministrar = user?.role === Role.SUPER_ADMIN;
  const [facturando, setFacturando] = useState<CobroPlanTaller | null>(null);
  const { data: plan, isLoading, isError } = useQuery({ queryKey: ['taller-plan', usuarioId], queryFn: () => getPlanTaller(usuarioId) });

  if (isLoading) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">Cargando…</p></div>;
  if (isError || !plan) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Plan</h3><p className="row-sub">No pudimos cargar el plan.</p></div>;
  // Sin plan ni cobros no hay nada que mostrar: el taller sigue con el servicio de siempre.
  if (!plan.estado && plan.cobros.length === 0) return null;

  const estado = plan.estado ? ESTADOS[plan.estado] : null;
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

      {plan.bajaSolicitadaAt ? <p className="row-sub">Se dio de baja el {fecha(plan.bajaSolicitadaAt)}{plan.bajaMotivo ? `: «${plan.bajaMotivo}»` : ''}</p> : null}

      {plan.cobros.length > 0 ? (
        <div className="table-wrap">
          <table className="wide-table seller-profile-table">
            <thead><tr><th>Concepto</th><th>Fecha</th><th>Período</th><th>Monto</th><th>Estado</th><th>Documento</th></tr></thead>
            <tbody>
              {plan.cobros.map((cobro) => (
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
                        {puedeAdministrar ? <> · <button type="button" className="compact-link-button" onClick={() => verDocumento(cobro)}>Ver</button></> : null}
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
        </div>
      ) : null}

      {puedeAdministrar && facturando ? (
        <EmitirDocumentoCobro cobro={facturando} sellerId={usuarioId} perfil="taller"
          onListo={() => setFacturando(null)} onCancelar={() => setFacturando(null)} />
      ) : null}
    </div>
  );
}
