import { formatOrderNumber } from '@/utils/orderNumber';
import MetricCard from '@/components/shared/MetricCard';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import SellerListTooltip from '@/components/shared/SellerListTooltip';
import { formatDate, formatMoney, slug } from '../utils';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import { SettlementAdjustmentPills, GrupoRecibeMonto, GrupoFacturaCell, SettlementMonto, todayChile, isIssuedDocumentComplete, getPaymentPeriod, SelectionHeader, TablePager } from './compartido';
import { useFinanzas } from './FinanzasContext';

export default function LiquidacionesAdmin() {
  const { abrirDesglose, isMobile, activeView, filters, pagination, setPagination, selectedRows, liquidationTab, setLiquidationTab, setSelectedLiquidationSeller, setSelectedPaidPeriod, setSelectedPaidPayment, setPaidDocumentsPayment, setPaidDetailQuery, setPaidDetailSeller, issuedDocumentsMonth, setIssuedDocumentsMonth, issuedDocumentsBusy, filteredSettlements, enLiquidationGroups, paidPeriods, activePaidPeriod, paidPaymentsForPeriod, selectedSettlementRows, settlementPage, totalGenerated, totalCommission, totalIvaAccumulated, paidTotal, paidNetProfit, paidIva, desglosePeriodo, activeLiquidationPeriod, updateFilter, toggleSelection, toggleMassSelection, updatePage, updatePageSize, getGroupDocument, openGroupDocument, showSettlementDetail, exportIssuedDocumentsCsv } = useFinanzas();
  return (
    <>
      {activeView === 'liquidaciones' && (
        <>
          <div className="module-tabs" role="tablist" aria-label="Estado de liquidación">
            {([
              ['PENDIENTE_LIQUIDACION', 'Pendiente liquidación'],
              ['EN_LIQUIDACION', 'En liquidación'],
              ['LIQUIDADO', 'Liquidado'],
            ] as const).map(([status, label]) => (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={liquidationTab === status}
                className={liquidationTab === status ? 'active' : undefined}
                onClick={() => {
                  setLiquidationTab(status);
                  setPagination((current) => ({ ...current, liquidaciones: { ...current.liquidaciones, page: 1 } }));
                }}
              >
                {label}
              </button>
            ))}
            {activeLiquidationPeriod && <span className="liquidation-period">Periodo de liquidación: <strong>{activeLiquidationPeriod}</strong></span>}
            {liquidationTab === 'LIQUIDADO' && <select className="input paid-period-select" value={activePaidPeriod} onChange={(event) => setSelectedPaidPeriod(event.target.value)}>{paidPeriods.map((period) => <option key={period.key} value={period.key}>Periodo pagado: {formatDate(period.start)} - {formatDate(period.end)}</option>)}</select>}
          </div>
          {/* Export para el contador: los DTE emitidos en el mes (comisiones y recargas) por fecha
              de emision, para cuadrarlos con el Registro de Compras y Ventas y armar el F29. */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, margin: '8px 0' }}>
            <label htmlFor="issued-documents-month" style={{ fontSize: 13, color: '#475569' }}>Documentos emitidos del mes</label>
            <input
              id="issued-documents-month"
              className="input"
              type="month"
              style={{ width: 'auto' }}
              max={todayChile().slice(0, 7)}
              value={issuedDocumentsMonth}
              onChange={(event) => setIssuedDocumentsMonth(event.target.value)}
            />
            <button className="secondary-button" type="button" onClick={exportIssuedDocumentsCsv} disabled={issuedDocumentsBusy || !issuedDocumentsMonth}>
              <UiIcon name="download" />{issuedDocumentsBusy ? 'Generando…' : 'Descargar CSV'}
            </button>
          </div>
          <div className="metric-grid compact liquidacion-metric-grid">
            <MetricCard
              label={
                liquidationTab === 'LIQUIDADO'
                  ? 'Monto total pagado'
                  : liquidationTab === 'PENDIENTE_LIQUIDACION'
                    ? 'Total acumulado por solicitar'
                    : 'Total generado en liquidación'
              }
              value={formatMoney(liquidationTab === 'LIQUIDADO' ? paidTotal : totalGenerated)}
              onInfoClick={() => abrirDesglose(desglosePeriodo, liquidationTab === 'LIQUIDADO' ? 'recibe' : 'venta')}
              tone="blue"
              description={
                liquidationTab === 'LIQUIDADO'
                  ? `${paidPaymentsForPeriod.length} liquidaciones pagadas`
                  : liquidationTab === 'PENDIENTE_LIQUIDACION'
                    ? `${selectedSettlementRows.length} ventas acumuladas antes de solicitar retiro`
                    : `${selectedSettlementRows.length} registros en proceso de liquidación`
              }
              iconName="wallet"
            />
            <MetricCard
              label={
                liquidationTab === 'PENDIENTE_LIQUIDACION'
                  ? 'Ganancia neta por solicitar'
                  : liquidationTab === 'EN_LIQUIDACION'
                    ? 'Ganancia neta en liquidación'
                    : 'Ganancia neta'
              }
              value={formatMoney(liquidationTab === 'LIQUIDADO' ? paidNetProfit : totalCommission)}
              onInfoClick={() => abrirDesglose(desglosePeriodo, 'ganancia')}
              tone="green"
              description={
                liquidationTab === 'PENDIENTE_LIQUIDACION'
                  ? 'Comisión RepuesTop acumulada antes de solicitar retiro'
                  : liquidationTab === 'EN_LIQUIDACION'
                    ? 'Comisión RepuesTop de retiros en proceso'
                    : 'Después de IVA de servicio y PagoFlow'
              }
              iconName="percent"
            />
            <MetricCard
              label={
                liquidationTab === 'LIQUIDADO'
                  ? 'IVA de la comisión pagado'
                  : liquidationTab === 'PENDIENTE_LIQUIDACION'
                    ? 'IVA de la comisión por solicitar'
                    : 'IVA de la comisión'
              }
              value={formatMoney(liquidationTab === 'LIQUIDADO' ? paidIva : totalIvaAccumulated)}
              onInfoClick={() => abrirDesglose(desglosePeriodo, 'boleta')}
              tone="amber"
              description={
                liquidationTab === 'PENDIENTE_LIQUIDACION'
                  ? 'IVA de comisión acumulado antes de solicitar retiro'
                  : liquidationTab === 'EN_LIQUIDACION'
                    ? 'Solo comisión de servicio; la factura de cada retiro (con cargo de pago) está en la columna "A facturar"'
                    : 'IVA de comisión de las ventas pagadas en el período'
              }
              iconName="receipt"
            />
          </div>

          <div className="notice"><UiIcon name="note" />Solo se muestran ventas donde RepuesTop ya cobró exitosamente la venta.</div>

          <section className="table-shell">
            {liquidationTab !== 'LIQUIDADO' && <div className="table-toolbar"><input className="input" type="search" placeholder="Buscar por ID, vendedor o referencia..." value={filters.liquidaciones.query} onChange={(event) => updateFilter('liquidaciones', { query: event.target.value })} /></div>}
            {liquidationTab === 'EN_LIQUIDACION' ? (
              isMobile ? (
<RecordList ariaLabel="Liquidaciones en curso" empty={<EmptyState icon="clipboard" title="Sin liquidaciones en curso" description="No hay liquidaciones en curso para el rango seleccionado." />}>
  {enLiquidationGroups.map((group) => {
    const registeredDocument = getGroupDocument(group);
    const documentComplete = Boolean(registeredDocument && isIssuedDocumentComplete(registeredDocument.document, true));
    return (
      <RecordCard
        key={group.key}
        title={<FounderSellerName name={group.seller} founder={group.sellerFounder} />}
        subtitle={`${group.rut} · ${group.legalName}`}
        badge={documentComplete ? <span className="status-pill tone-green">Documento listo</span> : <span className="status-pill tone-amber">{registeredDocument ? 'Documento incompleto' : 'Sin documento'}</span>}
        meta={[
          { label: 'Liquidaciones', value: group.settlements.length },
          { label: 'Vendedor recibe', value: <GrupoRecibeMonto group={group} /> },
          { label: 'Boleta a emitir (con IVA)', value: <GrupoFacturaCell group={group} /> },
          { label: 'Correo', value: group.email, wide: true },
        ]}
        onPress={() => setSelectedLiquidationSeller(group)}
        actions={(
          <>
            <button type="button" className="mb-action" onClick={() => setSelectedLiquidationSeller(group)}><UiIcon name="eye" />Vista previa</button>
            <button type="button" className={`mb-action ${documentComplete ? 'mb-action--success' : 'mb-action--primary'}`} onClick={() => openGroupDocument(group)}>
              <UiIcon name={documentComplete ? 'fileCheck' : 'receipt'} />{documentComplete ? 'Ver documento' : registeredDocument ? 'Completar' : 'Emitir'}
            </button>
            {documentComplete && <button type="button" className="mb-action" onClick={() => openGroupDocument(group, true)}><UiIcon name="edit" />Editar</button>}
          </>
        )}
      />
    );
  })}
</RecordList>
) : (
<table className="wide-table">
                <thead><tr><th>Vendedor</th><th>RUT</th><th>Razón social / Nombre</th><th>Correo</th><th>Cantidad liquidaciones</th><th>Vendedor recibe</th><th>Boleta a emitir (neto + IVA)</th><th>Acciones</th></tr></thead>
                <tbody>{enLiquidationGroups.length ? enLiquidationGroups.map((group) => {
                  const registeredDocument = getGroupDocument(group);
                  const documentComplete = Boolean(registeredDocument && isIssuedDocumentComplete(registeredDocument.document, true));
                  return <tr key={group.key}><td><FounderSellerName name={group.seller} founder={group.sellerFounder} /></td><td>{group.rut}</td><td>{group.legalName}</td><td>{group.email}</td><td>{group.settlements.length}</td><td><span className="grupo-factura-cell"><GrupoRecibeMonto group={group} />{group.retiroMonto !== null && Math.round(group.retiroMonto) !== Math.round(group.total) && <small style={{ color: '#b45309' }}>Σ ventas {formatMoney(group.total)} − saldos en contra</small>}</span></td><td><GrupoFacturaCell group={group} /></td><td><div className="action-cell"><button className="action-button neutral" type="button" onClick={() => setSelectedLiquidationSeller(group)} title="Vista previa de liquidaciones"><UiIcon name="eye" /></button><button className={`action-button ${documentComplete ? 'success' : 'issue'}`} type="button" onClick={() => openGroupDocument(group)} title={documentComplete ? 'Ver boleta o factura registrada' : registeredDocument ? 'Completar boleta o factura' : 'Emitir boleta o factura'}><UiIcon name={documentComplete ? 'fileCheck' : 'receipt'} /></button>{documentComplete && <button className="action-button neutral" type="button" onClick={() => openGroupDocument(group, true)} title="Editar boleta o factura registrada"><UiIcon name="edit" /></button>}</div></td></tr>;
                }) : <tr><td colSpan={8}><div className="empty-state">No hay liquidaciones en curso para el rango seleccionado.</div></td></tr>}</tbody>
              </table>
)
            ) : liquidationTab === 'LIQUIDADO' ? (
              isMobile ? (
<RecordList ariaLabel="Liquidaciones pagadas" empty={<EmptyState icon="check" title="Sin pagos en el período" description="No hay liquidaciones pagadas para el período seleccionado." />}>
  {paidPaymentsForPeriod.map((payment) => (
    <RecordCard
      key={payment.pagoId}
      title={`PAG-${String(payment.pagoId).padStart(6, '0')}`}
      subtitle={`Pagado el ${formatDate(payment.fechaPago)}`}
      badge={<span className="status-pill tone-green">Pagado</span>}
      meta={[
        { label: 'Boletas / facturas', value: payment.retiros.length },
        { label: 'Periodo', value: `${formatDate(getPaymentPeriod(payment.fechaPago).start)} - ${formatDate(getPaymentPeriod(payment.fechaPago).end)}` },
        { label: 'Vendedores', value: <SellerListTooltip sellers={payment.retiros.map((retiro) => ({ name: retiro.nombreTienda, founder: retiro.sellerFounder }))} />, wide: true },
      ]}
      actions={(
        <>
          <button type="button" className="mb-action" onClick={() => { setSelectedPaidPayment(payment); setPaidDetailQuery(''); setPaidDetailSeller(''); }}><UiIcon name="eye" />Liquidaciones</button>
          <button type="button" className="mb-action" onClick={() => setPaidDocumentsPayment(payment)}><UiIcon name="receipt" />Boletas</button>
        </>
      )}
    />
  ))}
</RecordList>
) : (
<table className="wide-table paid-liquidations-table"><thead><tr><th>Código de pago</th><th>Fecha de pago</th><th>Vendedores</th><th>Cantidad de boletas/facturas</th><th>Fecha de liquidación</th><th>Acciones</th></tr></thead><tbody>{paidPaymentsForPeriod.length ? paidPaymentsForPeriod.map((payment) => <tr key={payment.pagoId}><td>PAG-{String(payment.pagoId).padStart(6, '0')}</td><td>{formatDate(payment.fechaPago)}</td><td><SellerListTooltip sellers={payment.retiros.map((retiro) => ({ name: retiro.nombreTienda, founder: retiro.sellerFounder }))} /></td><td>{payment.retiros.length}</td><td>{formatDate(getPaymentPeriod(payment.fechaPago).start)} - {formatDate(getPaymentPeriod(payment.fechaPago).end)}</td><td><div className="action-cell"><button className="action-button neutral" type="button" onClick={() => { setSelectedPaidPayment(payment); setPaidDetailQuery(''); setPaidDetailSeller(''); }} title="Ver liquidaciones del pago"><UiIcon name="eye" /></button><button className="action-button issue" type="button" onClick={() => setPaidDocumentsPayment(payment)} title="Historial de boletas"><UiIcon name="receipt" /></button></div></td></tr>) : <tr><td colSpan={6}><div className="empty-state">No hay liquidaciones pagadas para el período seleccionado.</div></td></tr>}</tbody></table>
)
            ) : (
            isMobile ? (
<RecordList ariaLabel="Liquidaciones pendientes" empty={<EmptyState icon="clipboard" title="Sin liquidaciones" description="No hay liquidaciones para el rango seleccionado." />}>
  {settlementPage.rows.map((settlement) => (
    <RecordCard
      key={settlement.id}
      leading={<label className="mb-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selectedRows.liquidaciones.has(settlement.id)} onChange={() => toggleSelection('liquidaciones', settlement.id)} aria-label={`Seleccionar liquidación ${settlement.id}`} /></label>}
      title={settlement.id}
      subtitle={<><FounderSellerName name={settlement.seller} founder={settlement.sellerFounder} /> · {formatDate(settlement.date)}</>}
      badge={<span className={`status-pill ${slug('Finalizado')}`}>Finalizado</span>}
      meta={[
        { label: 'Pedido', value: formatOrderNumber(settlement.orderId) },
        { label: 'Venta total', value: <><SettlementMonto settlement={settlement} value={settlement.saleTotal} foco="venta" /> <SettlementAdjustmentPills settlement={settlement} /></> },
        { label: 'Descuentos al vendedor', value: <SettlementMonto settlement={settlement} value={settlement.commission} foco="descuentos" /> },
        { label: 'Vendedor recibe', value: <SettlementMonto settlement={settlement} value={settlement.sellerPayout} foco="recibe" strong /> },
        { label: 'Ganancia neta RepuesTop', value: <SettlementMonto settlement={settlement} value={settlement.netSettlement} foco="ganancia" /> },
      ]}
      onPress={() => showSettlementDetail(settlement)}
      actions={<button type="button" className="mb-action" onClick={() => showSettlementDetail(settlement)}><UiIcon name="eye" />Ver detalle</button>}
    />
  ))}
</RecordList>
) : (
<table className="wide-table">
              <thead>
                <tr>
                  <SelectionHeader view="liquidaciones" sourceIds={filteredSettlements.map((settlement) => settlement.id)} selected={selectedRows.liquidaciones} onToggle={toggleMassSelection} />
                  <th>ID liquidación</th><th>Fecha</th><th>Vendedor</th><th>Pedidos asociados</th><th>Venta total</th><th>Descuentos al vendedor</th><th>Vendedor recibe</th><th>Ganancia neta RepuesTop</th><th>Estado</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {settlementPage.rows.length ? settlementPage.rows.map((settlement) => (
                  <tr key={settlement.id}>
                    <td className="selection-cell"><input type="checkbox" checked={selectedRows.liquidaciones.has(settlement.id)} onChange={() => toggleSelection('liquidaciones', settlement.id)} aria-label={`Seleccionar liquidación ${settlement.id}`} /></td>
                    <td>{settlement.id}</td>
                    <td>{formatDate(settlement.date)}</td>
                    <td><FounderSellerName name={settlement.seller} founder={settlement.sellerFounder} /></td>
                    <td>{formatOrderNumber(settlement.orderId)}</td>
                    <td className="value-cell">
                      <SettlementMonto settlement={settlement} value={settlement.saleTotal} foco="venta" />
                      <SettlementAdjustmentPills settlement={settlement} />
                    </td>
                    <td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.commission} foco="descuentos" /></td>
                    <td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.sellerPayout} foco="recibe" strong /></td>
                    <td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.netSettlement} foco="ganancia" /></td>
                    <td>
                      <span className={`status-pill ${slug('Finalizado')}`}>
                        Finalizado
                      </span>
                    </td>
                    <td>
                      <div className="action-cell">
                        <button className="action-button neutral" type="button" onClick={() => showSettlementDetail(settlement)} title="Ver detalle"><UiIcon name="eye" /></button>
                      </div>
                    </td>
                  </tr>
                )) : <tr><td colSpan={11}><div className="empty-state">No hay liquidaciones para el rango seleccionado.</div></td></tr>}
              </tbody>
            </table>
)
            )}
            <div className="table-footer compact-footer">
              <span>{liquidationTab === 'LIQUIDADO' ? `${paidPaymentsForPeriod.length} pagos mostrados` : `${settlementPage.rows.length} registros mostrados`}</span>
              {liquidationTab !== 'LIQUIDADO' && <TablePager view="liquidaciones" state={pagination.liquidaciones} totalPages={settlementPage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />}
            </div>
          </section>
        </>
      )}

    </>
  );
}
