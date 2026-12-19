import { formatOrderNumber } from '@/utils/orderNumber';
import MetricCard from '@/components/shared/MetricCard';
import PostventaBadge from '../PostventaBadge';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import FounderSellerList from '@/components/shared/FounderSellerList';
import { ORDER_STATUS_OPTIONS } from '../constants';
import { formatDate, formatDateTime, formatMonthName, formatMoney, slug } from '../utils';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import SuscripcionesTab from '../pedidos/SuscripcionesTab';
import ExtrasTab from '../pedidos/ExtrasTab';
import BoletasPendientesModal from '../pedidos/BoletasPendientesModal';
import { getOrderCriticality, SelectionHeader, TablePager } from './compartido';
import { useFinanzas } from './FinanzasContext';

export default function PedidosAdmin() {
  const { isMobile, activeView, selectedStatusFilter, setSelectedStatusFilter, updatedAtOrder, setUpdatedAtOrder, filters, pagination, setPagination, selectedRows, liquidationTab, ordersTab, setOrdersTab, boletasOpen, setBoletasOpen, setSelectedPaidPayment, setPaidDocumentsPayment, setPaidDetailQuery, setPaidDetailSeller, setSelectedOrderCriticality, boletasPendientes, filteredOrders, paidPaymentsForPeriod, selectedOrderMonth, selectedOrderYear, orderYearOptions, orderMonthOptions, selectedOrderRows, orderPage, updateFilter, toggleSelection, toggleMassSelection, updatePage, updatePageSize, selectOrderMonth, selectOrderYear, showOrderDetail, showOrderHistory } = useFinanzas();
  return (
    <>
      {activeView === 'pedidos' && (
        <>
          {/* Pedidos de repuestos, suscripciones a planes y compras de la Tiendita viven en tabs separados. A la
              derecha, el acceso a todo lo que falta facturar, junto por perfil. */}
          <div className="pedidos-tabs-row">
            <div className="module-tabs" role="tablist" aria-label="Tipo de pedido">
              {([
                ['pedidos', 'Pedidos'],
                ['suscripciones', 'Suscripciones'],
                ['extras', 'Extras'],
              ] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={ordersTab === tab}
                  className={ordersTab === tab ? 'active' : undefined}
                  onClick={() => setOrdersTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`bp-acceso${boletasPendientes && boletasPendientes.length === 0 ? ' al-dia' : ''}`}
              onClick={() => setBoletasOpen(true)}
              title="Perfiles con compras de planes o de la Tiendita sin boleta ni factura"
            >
              <UiIcon name="receipt" />Boletas pendientes
              {boletasPendientes ? <span className="bp-cuenta">{boletasPendientes.length}</span> : null}
            </button>
          </div>
        </>
      )}

      {activeView === 'pedidos' && ordersTab === 'suscripciones' && <SuscripcionesTab onBoletas={() => setBoletasOpen(true)} />}

      {activeView === 'pedidos' && ordersTab === 'extras' && <ExtrasTab onBoletas={() => setBoletasOpen(true)} />}

      {boletasOpen && <BoletasPendientesModal onClose={() => setBoletasOpen(false)} />}

      {activeView === 'pedidos' && ordersTab === 'pedidos' && (
        <>
          <div className="metric-grid compact pedidos-metric-grid">
            <MetricCard label="Monto recaudado" value={formatMoney(selectedOrderRows.reduce((sum, order) => sum + order.total, 0))} tone="blue" description="Pedidos filtrados o seleccionados" iconName="wallet" />
            <MetricCard label="Pedidos ingresados" value={selectedOrderRows.length} tone="amber" description={`${selectedOrderRows.filter((order) => order.status === 'Recibido').length} recibidos`} iconName="upload" />
            <MetricCard label="Liquidados" value={filteredOrders.filter((order) => order.liquidado).length} tone="green" description="Sin reclamos ni mediaciones por 3 días" iconName="check" />
          </div>

          <div className="notice"><UiIcon name="note" />Los pedidos son trazabilidad interna; el cumplimiento operativo corresponde al vendedor.</div>

          <section className="table-shell">
            <div className="table-toolbar table-toolbar-pedidos">
              <input className="input" type="search" placeholder="Buscar por ID, comprador, vendedor o producto..." value={filters.pedidos.query} onChange={(event) => updateFilter('pedidos', { query: event.target.value })} />
              <select className="select" value={selectedStatusFilter} onChange={(event) => { setSelectedStatusFilter(event.target.value); setPagination((current) => ({ ...current, pedidos: { ...current.pedidos, page: 1 } })); }} aria-label="Filtrar por estado">
                <option value="">Todos los estados</option>
                {ORDER_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <select className="input" style={{ width: 'auto', flexShrink: 0 }} value={selectedOrderMonth} onChange={(event) => selectOrderMonth(event.target.value)} aria-label="Filtrar pedidos por mes">
                {orderMonthOptions.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
              </select>
              <select className="input" style={{ width: 'auto', flexShrink: 0 }} value={selectedOrderYear} onChange={(event) => selectOrderYear(event.target.value)} aria-label="Filtrar pedidos por año">
                {orderYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>
            {(liquidationTab as string) === 'LIQUIDADO' ? (
              <table className="wide-table">
                <thead><tr><th>Código de pago</th><th>Fecha de pago</th><th>Vendedores</th><th>Cantidad de liquidaciones</th><th>Fecha de liquidación</th><th>Acciones</th></tr></thead>
                <tbody>{paidPaymentsForPeriod.length ? paidPaymentsForPeriod.map((payment) => <tr key={payment.pagoId}><td>PAG-{String(payment.pagoId).padStart(6, '0')}</td><td>{formatDate(payment.fechaPago)}</td><td><FounderSellerList sellers={payment.retiros.map((retiro) => ({ name: retiro.nombreTienda, founder: retiro.sellerFounder }))} /></td><td>{payment.retiros.length}</td><td>{formatDate(payment.periodoInicio ?? payment.fechaPago)} - {formatDate(payment.periodoFin ?? payment.fechaPago)}</td><td><div className="action-cell"><button className="action-button neutral" type="button" onClick={() => { setSelectedPaidPayment(payment); setPaidDetailQuery(''); setPaidDetailSeller(''); }} title="Ver liquidaciones del pago"><UiIcon name="eye" /></button><button className="action-button issue" type="button" onClick={() => setPaidDocumentsPayment(payment)} title="Historial de boletas"><UiIcon name="receipt" /></button></div></td></tr>) : <tr><td colSpan={6}><div className="empty-state">No hay liquidaciones pagadas para el período seleccionado.</div></td></tr>}</tbody>
              </table>
            ) : liquidationTab === 'LIQUIDADO' ? (
              <table className="wide-table">
                <thead><tr><th>Código de pago</th><th>Fecha de pago</th><th>Vendedores</th><th>Cantidad de liquidaciones</th><th>Fecha de liquidación</th><th>Acciones</th></tr></thead>
                <tbody>{paidPaymentsForPeriod.length ? paidPaymentsForPeriod.map((payment) => <tr key={payment.pagoId}><td>PAG-{String(payment.pagoId).padStart(6, '0')}</td><td>{formatDate(payment.fechaPago)}</td><td><FounderSellerList sellers={payment.retiros.map((retiro) => ({ name: retiro.nombreTienda, founder: retiro.sellerFounder }))} /></td><td>{payment.retiros.length}</td><td>{formatDate(payment.periodoInicio ?? payment.fechaPago)} - {formatDate(payment.periodoFin ?? payment.fechaPago)}</td><td><div className="action-cell"><button className="action-button neutral" type="button" onClick={() => { setSelectedPaidPayment(payment); setPaidDetailQuery(''); setPaidDetailSeller(''); }} title="Ver liquidaciones del pago"><UiIcon name="eye" /></button><button className="action-button issue" type="button" onClick={() => setPaidDocumentsPayment(payment)} title="Historial de boletas"><UiIcon name="receipt" /></button></div></td></tr>) : <tr><td colSpan={6}><div className="empty-state">No hay liquidaciones pagadas para el período seleccionado.</div></td></tr>}</tbody>
              </table>

            ) : (
            isMobile ? (
<RecordList ariaLabel="Pedidos" empty={<EmptyState icon="clipboard" title="Sin pedidos" description="No hay pedidos para los filtros seleccionados." />}>
  {orderPage.rows.map((order) => {
    const criticality = getOrderCriticality(order);
    const showCriticality = criticality.level === 'warning' || criticality.level === 'critical';
    return (
      <RecordCard
        key={order.id}
        leading={<label className="mb-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selectedRows.pedidos.has(order.id)} onChange={() => toggleSelection('pedidos', order.id)} aria-label={`Seleccionar pedido ${order.id}`} /></label>}
        title={formatOrderNumber(order.id)}
        subtitle={<>{order.buyer} · <FounderSellerName name={order.seller} founder={order.sellerFounder} /></>}
        badge={(
          <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span className={`status-pill ${slug(order.status)}`}>{order.status}</span>
            <PostventaBadge postventa={order.postventa} detalle={order.postventaDetalle} />
          </span>
        )}
        tone={showCriticality ? (criticality.level === 'critical' ? 'danger' : 'warning') : 'default'}
        meta={[
          { label: 'Total', value: formatMoney(order.total) },
          { label: 'Fecha', value: formatDateTime(order.date) },
          { label: 'Producto', value: order.product, wide: true },
          { label: 'Última actualización', value: formatDateTime(order.updatedAt), wide: true },
          ...(order.cancellationTooltip ? [{ label: 'Nota', value: order.cancellationTooltip, wide: true }] : []),
        ]}
        onPress={() => showOrderDetail(order)}
        actions={(
          <>
            <button type="button" className="mb-action" onClick={() => showOrderDetail(order)}><UiIcon name="eye" />Detalle</button>
            <button type="button" className="mb-action" onClick={() => showOrderHistory(order.id)}><UiIcon name="clock" />Historial</button>
            {showCriticality && (
              <button type="button" className={`mb-action ${criticality.level === 'critical' ? 'mb-action--danger' : ''}`} onClick={() => setSelectedOrderCriticality(order)}><UiIcon name="alert" />{criticality.label}</button>
            )}
          </>
        )}
      />
    );
  })}
</RecordList>
) : (
<table className="wide-table">
              <thead>
                <tr>
                  <SelectionHeader view="pedidos" sourceIds={filteredOrders.map((order) => order.id)} selected={selectedRows.pedidos} onToggle={toggleMassSelection} />
                  <th>ID pedido</th><th>Fecha</th><th>Comprador</th><th>Vendedor</th><th>Producto / Resumen</th><th>Total</th><th>Estado</th><th><button className="table-sort-button" type="button" onClick={() => { setUpdatedAtOrder((current) => current === 'asc' ? 'desc' : 'asc'); setPagination((current) => ({ ...current, pedidos: { ...current.pedidos, page: 1 } })); }} title={`Ordenar de más ${updatedAtOrder === 'asc' ? 'nuevo a más antiguo' : 'antiguo a más nuevo'}`} aria-label={`Última actualización: ordenada de más ${updatedAtOrder === 'asc' ? 'antiguo a más nuevo' : 'nuevo a más antiguo'}. Cambiar orden.`}>Última actualización <span className="sort-direction" aria-hidden="true">{updatedAtOrder === 'asc' ? '↑' : '↓'}</span></button></th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {orderPage.rows.length ? orderPage.rows.map((order) => (
                  <tr key={order.id}>
                    <td className="selection-cell"><input type="checkbox" checked={selectedRows.pedidos.has(order.id)} onChange={() => toggleSelection('pedidos', order.id)} aria-label={`Seleccionar pedido ${order.id}`} /></td>
                    <td>{formatOrderNumber(order.id)}</td>
                    <td>{formatDateTime(order.date)}</td>
                    <td>{order.buyer}</td>
                    <td><FounderSellerName name={order.seller} founder={order.sellerFounder} /></td>
                    <td>{order.product}</td>
                    <td className={order.cancellationTooltip ? 'value-cell tooltip-container' : undefined}>
                      {order.cancellationTooltip ? (
                        <>
                          <span className="tooltip-trigger-value">
                            {formatMoney(order.total)}
                            <UiIcon name="info" />
                          </span>
                          <div className="tooltip-content">
                            <div className="tooltip-arrow"></div>
                            <div className="tooltip-body">
                              <div className="tooltip-row">{order.cancellationTooltip}</div>
                            </div>
                          </div>
                        </>
                      ) : formatMoney(order.total)}
                    </td>
                    <td>
                      <span className={`status-pill ${slug(order.status)}`}>
                        {order.status}
                      </span>
                      {order.postventa ? <div><PostventaBadge postventa={order.postventa} detalle={order.postventaDetalle} /></div> : null}
                    </td>
                    <td className="updated-at-cell">
                      <span>{formatDateTime(order.updatedAt)}</span>
                      {(() => {
                        const criticality = getOrderCriticality(order);
                        if (criticality.level !== 'warning' && criticality.level !== 'critical') return null;
                        return <button className={`criticality-indicator ${criticality.level}`} type="button" onClick={() => setSelectedOrderCriticality(order)} title={`Alerta: ${criticality.label}`} aria-label={`Ver alerta del pedido ${order.id}: ${criticality.label}`}><UiIcon name="alert" /></button>;
                      })()}
                    </td>
                    <td>
                      <div className="action-cell">
                        <button className="action-button neutral" type="button" onClick={() => showOrderDetail(order)} title="Ver detalle"><UiIcon name="eye" /></button>
                        <button className="action-button neutral" type="button" onClick={() => showOrderHistory(order.id)} title="Ver historial"><UiIcon name="clock" /></button>
                      </div>
                    </td>
                  </tr>
                )) : <tr><td colSpan={10}><div className="empty-state">No hay pedidos para los filtros seleccionados.</div></td></tr>}
              </tbody>
            </table>
)
            )}
            <div className="table-footer compact-footer">
              <span>{orderPage.rows.length} registros mostrados</span>
              <TablePager view="pedidos" state={pagination.pedidos} totalPages={orderPage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />
            </div>
          </section>
        </>
      )}

    </>
  );
}
