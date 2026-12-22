import { formatOrderNumber } from '@/utils/orderNumber';
import UiIcon from '@/components/shared/UiIcon';
import { formatDate, formatMoney } from '../utils';
import Badge from '@/components/shared/Badge';
import { KpiTile, ActionQueue, InsightList, MiniBars, DashboardSection } from '@/components/dashboard/kit';
import { formatElapsedHours } from './compartido';
import { useFinanzas } from './FinanzasContext';
import { TuDia } from '@/components/vista';
import type { PasoDelDia } from '@/components/vista';
import { diasHastaJueves } from '@/utils/age';

export default function ResumenAdmin() {
  const { navigate, activeView, setSelectedOrderCriticality, bootstrap, bootstrapLoading, bootstrapError, bootstrapErrorDetail, refetchBootstrap, withdrawalsLoading, withdrawalsError, withdrawalsErrorDetail, refetchWithdrawals, boletasPendientes, boletasLoading, boletasError, boletasErrorDetail, refetchBoletas, summaryOrders, activeWithdrawals, summaryExpenses, totalCollected, avgTicket, summaryCash, summaryProfit, summaryCashFund, summaryPartnerFund, summaryExpenseTotal, summaryCashAvailable, summaryPartnerWithdrawn, summaryPartnerPending, summaryPartnerAvailable, statusRows, summaryPeriodLabel, lateOrders, criticalOrdersCount, warningOrdersCount, pendingSettlements, pendingSettlementsAmount, withdrawalsToPayAmount, withdrawalsWithoutDocument, withdrawalsRetained, expensesWithoutReceipt, isSuperAdmin, adminInsights, variacionVentas, variacionGanancia, variacionCaja } = useFinanzas();
  const diasJueves = diasHastaJueves();
  const textoJueves = diasJueves === 0 ? 'Hoy es jueves: día de pago' : diasJueves === 1 ? 'Mañana es el pago del jueves' : `Faltan ${diasJueves} días para el pago del jueves`;
  const pasosDelDia: PasoDelDia[] = [];
  if (bootstrap && criticalOrdersCount > 0) pasosDelDia.push({ id: 'atrasados', tono: 'rojo', icono: 'clock', titulo: `${criticalOrdersCount} ${criticalOrdersCount === 1 ? 'pedido lleva' : 'pedidos llevan'} demasiado tiempo sin avanzar`, detalle: 'El comprador ya pagó y sigue esperando. Contacta al vendedor.', to: '/administracion/pedidos?criticidad=critical', boton: 'Ver los pedidos' });
  if (activeWithdrawals.length > 0 && withdrawalsWithoutDocument > 0) pasosDelDia.push({ id: 'sin-doc', tono: diasJueves <= 1 ? 'rojo' : 'ambar', icono: 'document', titulo: `${withdrawalsWithoutDocument} ${withdrawalsWithoutDocument === 1 ? 'retiro necesita' : 'retiros necesitan'} su boleta o factura antes de pagar`, detalle: textoJueves, plazo: diasJueves === 0 ? 'hoy' : `en ${diasJueves} ${diasJueves === 1 ? 'día' : 'días'}`, to: '/administracion/pago-proveedores', boton: 'Completar documentos' });
  const listos = activeWithdrawals.length - withdrawalsWithoutDocument - withdrawalsRetained;
  if (listos > 0) pasosDelDia.push({ id: 'pagar', tono: 'azul', icono: 'bank', titulo: `${listos} ${listos === 1 ? 'retiro está listo' : 'retiros están listos'} para pagar`, detalle: `${textoJueves} · ${formatMoney(withdrawalsToPayAmount)} en total`, plazo: diasJueves === 0 ? 'hoy' : `en ${diasJueves} ${diasJueves === 1 ? 'día' : 'días'}`, to: '/administracion/pago-proveedores', boton: 'Ir a pagar' });
  if (withdrawalsRetained > 0) pasosDelDia.push({ id: 'retenidos', tono: 'ambar', icono: 'lock', titulo: `${withdrawalsRetained} ${withdrawalsRetained === 1 ? 'retiro tiene' : 'retiros tienen'} los fondos retenidos`, detalle: 'La tienda está suspendida. No se paga hasta que Confianza la reactive.', to: '/administracion/pago-proveedores', boton: 'Ver cuáles' });
  if (boletasPendientes && boletasPendientes.length > 0) pasosDelDia.push({ id: 'boletas', tono: 'morado', icono: 'receipt', titulo: `${boletasPendientes.length} ${boletasPendientes.length === 1 ? 'perfil necesita' : 'perfiles necesitan'} su boleta por planes o Tiendita`, detalle: 'Emite un solo documento por perfil; le llega en un solo correo.', to: '/administracion/pedidos?boletas=1', boton: 'Emitir boletas' });
  if (bootstrap && expensesWithoutReceipt > 0) pasosDelDia.push({ id: 'gastos', tono: 'gris', icono: 'receipt', titulo: `${expensesWithoutReceipt} ${expensesWithoutReceipt === 1 ? 'gasto' : 'gastos'} sin comprobante`, detalle: 'Súbelo para que la contabilidad cuadre.', to: '/administracion/gastos?tab=gastos', boton: 'Subir comprobantes' });

  return (
    <>
      {activeView === 'resumen' && (
        <>
          <TuDia pasos={pasosDelDia} />
          <div className="dash-row-title"><h2>Pendientes ahora</h2><span>No dependen del rango de fechas</span></div>
          <section className="dash-kpi-row" aria-label="Pendientes de administración">
            <KpiTile
              label="Pedidos atrasados"
              value={bootstrap ? criticalOrdersCount : null}
              tone="red"
              urgent
              iconName="clock"
              to="/administracion/pedidos?criticidad=critical"
              secondary={bootstrap ? `${warningOrdersCount} se acercan al límite de su etapa` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Qué hacer</strong><p>Pedidos pagados que llevan demasiado tiempo en la misma etapa (más de 48 h pendientes, 72 h preparando, 120 h enviados o 72 h recibidos sin finalizar). Abre el pedido, contacta al vendedor o registra la incidencia.</p></>}
            />
            <KpiTile
              label="Retiros por pagar"
              value={withdrawalsLoading ? null : activeWithdrawals.length}
              tone="amber"
              iconName="bank"
              to="/administracion/pago-proveedores"
              secondary={withdrawalsLoading ? undefined : `${formatMoney(withdrawalsToPayAmount)} · ${withdrawalsWithoutDocument} sin documento · ${withdrawalsRetained} con fondos retenidos`}
              loading={withdrawalsLoading}
              error={withdrawalsError ? withdrawalsErrorDetail : undefined}
              onRetry={refetchWithdrawals}
              infoContent={<><strong>Qué hacer</strong><p>Retiros que los vendedores solicitaron y se pagan el jueves con la nómina BCI. Antes de generar la nómina, cada uno necesita su boleta o factura de liquidación; los de tiendas suspendidas quedan retenidos.</p></>}
            />
            <KpiTile
              label="Ventas por liquidar"
              value={bootstrap ? pendingSettlements.length : null}
              tone="blue"
              iconName="clipboard"
              to="/administracion/liquidaciones"
              secondary={bootstrap ? `${formatMoney(pendingSettlementsAmount)} acumulados para vendedores` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Qué hacer</strong><p>Ventas finalizadas cuyo pago al vendedor todavía no se ha solicitado. No requieren acción inmediata: pasan a "En liquidación" cuando la tienda pide su retiro. Sirve para saber cuánto dinero de terceros está en custodia.</p></>}
            />
            <KpiTile
              label="Boletas pendientes"
              value={boletasPendientes ? boletasPendientes.length : null}
              tone="violet"
              urgent
              iconName="receipt"
              to="/administracion/pedidos?boletas=1"
              loading={boletasLoading}
              error={boletasError ? boletasErrorDetail : undefined}
              onRetry={refetchBoletas}
              infoContent={<><strong>Qué hacer</strong><p>Perfiles con planes o compras de la Tiendita ya pagados que aún no tienen boleta o factura. Emite un solo documento por todo lo del perfil en el Portal MIPYME y súbelo; le llega en un solo correo.</p></>}
            />
            <KpiTile
              label="Gastos sin comprobante"
              value={bootstrap ? expensesWithoutReceipt : null}
              tone="muted"
              iconName="document"
              to="/administracion/gastos?tab=gastos"
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Qué hacer</strong><p>Gastos registrados sin boleta o factura adjunta. Súbela desde Caja y gastos para que la contabilidad cuadre.</p></>}
            />
          </section>

          <InsightList items={adminInsights} loading={bootstrapLoading} />

          <div className="dash-row-title"><h2>Resultado del periodo</h2><span>{summaryPeriodLabel} · cambia el rango arriba a la derecha</span></div>
          <section className="dash-kpi-row" aria-label="Resultado del periodo">
            <KpiTile
              variacion={variacionVentas} label="Ventas"
              value={bootstrap ? formatMoney(totalCollected) : null}
              tone="blue"
              iconName="cart"
              to="/administracion/pedidos"
              secondary={bootstrap ? `${summaryOrders.length} pedidos · promedio ${formatMoney(avgTicket)}` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Cómo leerlo</strong><p>Total pagado por los compradores en los pedidos creados dentro del rango (incluye envío). No es ganancia: la mayor parte se liquida a los vendedores.</p></>}
            />
            <KpiTile
              variacion={variacionGanancia} label="Ganancia neta"
              value={bootstrap ? formatMoney(summaryProfit) : null}
              tone="green"
              iconName="percent"
              to="/administracion/gastos?tab=caja"
              secondary={bootstrap ? `${summaryCash.pedidosCount} pedidos finalizados · ${summaryCash.publicidadCount} recargas de Monedas` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Cómo leerlo</strong><p>Lo que realmente queda para RepuesTop: comisión de los pedidos finalizados y venta de Monedas, descontados el IVA y la comisión de Flow. Es la misma cifra que muestra Caja. De aquí, 70% va a caja operativa y 30% a socios.</p></>}
            />
            <KpiTile
              variacion={variacionCaja} label="Caja operativa"
              value={bootstrap ? formatMoney(summaryCashAvailable) : null}
              tone={summaryCashAvailable < 0 ? 'red' : 'green'}
              iconName="wallet"
              to="/administracion/gastos?tab=gastos"
              secondary={bootstrap ? `70% de la ganancia ${formatMoney(summaryCashFund)} menos gastos ${formatMoney(summaryExpenseTotal)}` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Cómo leerlo</strong><p>El 70% de la ganancia neta del periodo menos los gastos registrados. Si queda en rojo, los gastos superaron lo que entró: frena los no esenciales.</p></>}
            />
            <KpiTile
              label="Socios"
              value={bootstrap ? formatMoney(summaryPartnerAvailable) : null}
              tone="violet"
              iconName="users"
              to={isSuperAdmin ? '/retiros' : undefined}
              secondary={bootstrap ? `30% ${formatMoney(summaryPartnerFund)} menos retirado ${formatMoney(summaryPartnerWithdrawn)} · ${summaryPartnerPending.length} retiros pendientes` : undefined}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              infoContent={<><strong>Cómo leerlo</strong><p>El 30% de la ganancia neta del periodo menos los retiros de socios registrados en el mismo rango (pagados y pendientes). Los retiros se gestionan en la pantalla de Retiros de socios.</p></>}
            />
          </section>

          <section className="dash-grid">
            <ActionQueue
              title="Pedidos que llevan más tiempo sin avanzar"
              help={<><strong>Por dónde empezar</strong><p>Los cinco pedidos que más tiempo llevan en su etapa actual. "Crítico" ya superó el límite; "Atención" está cerca.</p></>}
              items={lateOrders.slice(0, 5).map(({ order, criticality }) => ({
                id: order.id,
                title: `Pedido ${formatOrderNumber(order.id)} · ${order.status}`,
                subtitle: `${order.seller} · ${order.product}`,
                ageLabel: criticality.elapsedHours === null ? 'sin fecha' : `${formatElapsedHours(criticality.elapsedHours)} sin cambios`,
                ageTone: criticality.level === 'critical' ? 'red' : 'amber',
                badge: <Badge text={criticality.label} variant={criticality.level === 'critical' ? 'red' : 'amber'} />,
                amount: formatMoney(order.total),
                onOpen: () => setSelectedOrderCriticality(order),
                openLabel: 'Ver alerta',
              }))}
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              what="los pedidos"
              emptyText="Ningún pedido está atrasado."
              seeAllTo="/administracion/pedidos?criticidad=warning"
            />
            <MiniBars
              title="Flujo del periodo"
              help={<p>De la ganancia neta, el 70% es caja operativa y el 30% es de los socios. El saldo operacional es la caja menos los gastos del periodo.</p>}
              loading={bootstrapLoading}
              format={formatMoney}
              items={[
                { key: 'ganancia', label: 'Ganancia neta', value: summaryProfit, tone: 'green', to: '/administracion/gastos?tab=caja' },
                { key: 'caja', label: 'Caja operativa (70%)', value: summaryCashFund, tone: 'blue', to: '/administracion/gastos?tab=caja' },
                { key: 'socios', label: 'Socios (30%)', value: summaryPartnerFund, tone: 'violet' },
                { key: 'gastos', label: 'Gastos del periodo', value: summaryExpenseTotal, tone: 'red', to: '/administracion/gastos?tab=gastos' },
                { key: 'saldo', label: summaryCashAvailable < 0 ? 'Saldo operacional (negativo)' : 'Saldo operacional', value: Math.abs(summaryCashAvailable), tone: summaryCashAvailable < 0 ? 'red' : 'green' },
              ]}
              emptyText="No hay ingresos ni gastos en este periodo."
            />
            <MiniBars
              title="Pedidos del periodo por estado"
              help={<p>Cuántos pedidos creados en el rango están en cada etapa. Haz clic en una barra para verlos.</p>}
              loading={bootstrapLoading}
              total={summaryOrders.length}
              showPercent
              items={statusRows.map((row) => ({
                key: row.status,
                label: row.status,
                value: row.count,
                tone: row.status === 'Finalizado' || row.status === 'Recibido' ? 'green' : row.status.startsWith('Cancelado') || row.status === 'En mediación' ? 'red' : 'amber',
                to: `/administracion/pedidos?estado=${encodeURIComponent(row.status)}`,
              }))}
              emptyText="No hay pedidos en este periodo."
            />
            <DashboardSection
              title="Últimos gastos del periodo"
              what="los gastos"
              loading={bootstrapLoading}
              error={bootstrapError ? bootstrapErrorDetail : undefined}
              onRetry={refetchBootstrap}
              action={<button type="button" className="dash-link-button" onClick={() => navigate('/administracion/gastos?tab=gastos')}>Ver todos <UiIcon name="arrowRight" /></button>}
            >
              <div className="premium-expense-list">
                {summaryExpenses.slice(0, 5).length ? summaryExpenses.slice(0, 5).map((expense, index) => (
                  <article className="premium-expense-item" key={expense.id}>
                    <div className="premium-expense-rank">{index + 1}</div>
                    <div><strong>{expense.category}</strong><p>{expense.description}{!expense.receipt && !expense.receiptUrl ? ' · sin comprobante' : ''}</p></div>
                    <div className="premium-expense-meta"><span>{formatDate(expense.date)}</span><strong>{formatMoney(expense.amount)}</strong></div>
                  </article>
                )) : <div className="dash-empty"><UiIcon name="check" /> No hay gastos registrados en este periodo.</div>}
              </div>
            </DashboardSection>
          </section>
        </>
      )}

    </>
  );
}
