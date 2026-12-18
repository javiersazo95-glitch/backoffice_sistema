import { useQuery } from '@tanstack/react-query';
import * as workshopsApi from '@/api/workshops';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import Badge from '@/components/shared/Badge';
import { formatDate, formatDateTime } from '@/utils/formatters';

/**
 * Pestaña «Referidos» de la ficha del taller: su código, cuánto lleva de la meta (cada N compradores con el correo verificado
 * suman días de agendamiento gratis) y los compradores que se registraron con su código. Antes era una pestaña aparte del
 * menú Vendedores y talleres.
 */
export default function ReferidosTaller({ usuarioId }: { usuarioId: number }) {
  // La lista trae el avance y la meta de cada taller; el detalle, sus compradores.
  const lista = useQuery({ queryKey: ['workshops', 'referrals'], queryFn: () => workshopsApi.getWorkshopReferrals() });
  const detalle = useQuery({
    queryKey: ['workshops', 'referrals', usuarioId],
    queryFn: () => workshopsApi.getWorkshopReferralDetail(usuarioId),
  });
  const taller = lista.data?.talleres.find((t) => t.id === usuarioId) ?? null;
  const porPremio = taller?.porPremio ?? lista.data?.totales.porPremio ?? 25;
  const dias = lista.data?.totales.diasPorPeriodo ?? 30;
  const avance = taller ? porPremio - taller.paraProximo : 0;

  if (lista.isError) return <QueryErrorNotice error={lista.error} what="los referidos" onRetry={lista.refetch} />;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="seller-profile-metric-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="seller-profile-info-stat seller-profile-metric-stat">
          <span>Código</span><strong>{taller?.codigo ?? 'Sin compartir'}</strong>
          <small>{taller?.codigo ? 'Lo comparte con su QR' : 'Aún no abre su código QR'}</small>
        </div>
        <div className="seller-profile-info-stat seller-profile-metric-stat">
          <span>Compradores</span><strong>{taller?.registrados ?? 0}</strong>
          <small>{taller?.pendientes ?? 0} por verificar el correo</small>
        </div>
        <div className="seller-profile-info-stat seller-profile-metric-stat">
          <span>Avance de la meta</span><strong>{avance} de {porPremio}</strong>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={porPremio} aria-valuenow={avance} aria-label="Avance de la meta"
            style={{ height: 6, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden', marginTop: 6 }}>
            <div style={{ width: `${Math.round((avance / porPremio) * 100)}%`, height: '100%', background: '#18a957' }} />
          </div>
        </div>
        <div className="seller-profile-info-stat seller-profile-metric-stat">
          <span>Días gratis ganados</span><strong>{taller?.diasGanados ? `${taller.diasGanados} días` : '—'}</strong>
          <small>{taller?.ultimoReferidoEn ? `Último registro: ${formatDate(taller.ultimoReferidoEn)}` : 'Sin registros todavía'}</small>
        </div>
      </div>
      <p className="row-sub" style={{ margin: 0 }}>
        Cada {porPremio} compradores que se registran con su código (con el correo verificado) le suman {dias} días de agendamiento gratis.
      </p>

      {detalle.isLoading ? <p className="row-sub">Cargando compradores…</p>
        : detalle.isError ? <QueryErrorNotice error={detalle.error} what="los compradores del taller" onRetry={detalle.refetch} />
          : !detalle.data?.compradores.length ? <p className="row-sub">Este taller aún no tiene compradores registrados con su código.</p>
            : (
              <div className="table-wrap">
                <table className="wide-table seller-profile-table">
                  <thead><tr><th>Comprador</th><th>Correo</th><th>Canal</th><th>Se registró</th><th>Estado</th></tr></thead>
                  <tbody>
                    {detalle.data.compradores.map((buyer) => (
                      <tr key={buyer.usuarioId}>
                        <td><strong>{buyer.nombre}</strong></td>
                        <td>{buyer.email ?? '—'}</td>
                        <td>{buyer.canal === 'WEB' ? 'Web' : 'App'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(buyer.registradoEn)}</td>
                        <td>{buyer.contadoEn ? <Badge text="Cuenta para la meta" variant="green" /> : <Badge text="Falta verificar correo" variant="amber" />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
    </div>
  );
}
