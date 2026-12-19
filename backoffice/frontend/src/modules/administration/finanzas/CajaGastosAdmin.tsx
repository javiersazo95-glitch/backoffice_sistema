import { toChileIso } from '@/utils/formatters';
import MetricCard from '@/components/shared/MetricCard';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import { formatDate, formatMonthName, formatMoney } from '../utils';
import { etiquetaIngreso } from '../cash';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import { GananciaRecargaValue, SettlementMonto, SelectionHeader, TablePager } from './compartido';
import { useFinanzas } from './FinanzasContext';

export default function CajaGastosAdmin() {
  const { isMobile, activeView, filters, pagination, setPagination, selectedRows, cajaExpenseTab, setCajaExpenseTab, cajaSourceFilter, setCajaSourceFilter, cajaQuery, setCajaQuery, setSelectedAdvertisingOrder, setReceiptExpense, setReportOpen, filteredExpenses, cajaMetrics, filteredCajaEntries, selectedCajaMonth, selectedCajaYear, cajaYearOptions, cajaMonthOptions, selectedExpenseRows, expensePage, cajaPage, expenseTotal, totalCajaIncome, cashBalance, updateFilter, toggleSelection, toggleMassSelection, updatePage, updatePageSize, selectCajaMonth, selectCajaYear, openExpense, showSettlementDetail, deleteExpense, exportExpensesCsv, exportCajaCsv } = useFinanzas();
  return (
    <>
      {activeView === 'gastos' && (
        <div className="module-tabs" role="tablist" aria-label="Caja y gastos">
          {([
            ['caja', 'Caja'],
            ['gastos', 'Gastos'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={cajaExpenseTab === tab}
              className={cajaExpenseTab === tab ? 'active' : undefined}
              onClick={() => setCajaExpenseTab(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeView === 'gastos' && cajaExpenseTab === 'caja' && (
        <>
          <div className="metric-grid compact">
            <MetricCard
              label="Todas las ganancias"
              value={formatMoney(cajaMetrics.totalCaja)}
              tone="green"
              description={`70% de ${formatMoney(cajaMetrics.totalProfit)} neta total · ${cajaMetrics.totalCount} operaciones`}
              iconName="bank"
            />
            <MetricCard
              label="Pedidos"
              value={formatMoney(cajaMetrics.pedidosCaja)}
              tone="blue"
              description={`70% de ${formatMoney(cajaMetrics.pedidosProfit)} neta · ${cajaMetrics.pedidosCount} pedidos`}
              iconName="wallet"
            />
            <MetricCard
              label="Monedas"
              value={formatMoney(cajaMetrics.publicidadCaja)}
              tone="amber"
              description={`70% de ${formatMoney(cajaMetrics.publicidadProfit)} neta · ${cajaMetrics.publicidadCount} compras`}
              iconName="upload"
            />
            <MetricCard
              label="Planes de tiendas"
              value={formatMoney(cajaMetrics.planesCaja)}
              tone="violet"
              description={`70% de ${formatMoney(cajaMetrics.planesProfit)} neta · ${cajaMetrics.planesCount} cobros`}
              iconName="bank"
            />
          </div>

          <div className="notice">
            <UiIcon name="note" />
            Esta caja concentra el 70% de todas las ganancias generadas (por pedidos de repuestos, compra de Monedas para activar la agenda y planes de tiendas). Estos fondos están destinados al pago de sueldos y remuneraciones del personal y gastos operacionales de la empresa.
          </div>

          <section className="table-shell">
            <div className="table-toolbar" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap' }}>
              <input
                className="input"
                type="search"
                placeholder="Buscar por código, comprador, producto, pack o vendedor..."
                style={{ flex: 1, minWidth: '180px' }}
                value={cajaQuery}
                onChange={(event) => {
                  setCajaQuery(event.target.value);
                  setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
                }}
              />
              <div className="caja-filter-buttons" style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                <button
                  type="button"
                  className={cajaSourceFilter === 'todos' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setCajaSourceFilter('todos');
                    setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
                  }}
                >
                  Todos ({cajaMetrics.totalCount})
                </button>
                <button
                  type="button"
                  className={cajaSourceFilter === 'pedidos' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setCajaSourceFilter('pedidos');
                    setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
                  }}
                >
                  Pedidos ({cajaMetrics.pedidosCount})
                </button>
                <button
                  type="button"
                  className={cajaSourceFilter === 'publicidad' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setCajaSourceFilter('publicidad');
                    setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
                  }}
                >
                  Monedas ({cajaMetrics.publicidadCount})
                </button>
                <button
                  type="button"
                  className={cajaSourceFilter === 'planes' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setCajaSourceFilter('planes');
                    setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
                  }}
                >
                  Planes ({cajaMetrics.planesCount})
                </button>
              </div>
              <select
                className="input"
                style={{ width: 'auto', flexShrink: 0 }}
                value={selectedCajaMonth}
                onChange={(event) => selectCajaMonth(event.target.value)}
                aria-label="Filtrar caja por mes"
              >
                {cajaMonthOptions.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
              </select>
              <select
                className="input"
                style={{ width: 'auto', flexShrink: 0 }}
                value={selectedCajaYear}
                onChange={(event) => selectCajaYear(event.target.value)}
                aria-label="Filtrar caja por año"
              >
                {cajaYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
              <button
                className="icon-button"
                style={{ flexShrink: 0 }}
                type="button"
                onClick={exportCajaCsv}
                title="Exportar CSV de caja"
                aria-label="Exportar CSV de caja"
              >
                <UiIcon name="download" />
              </button>
            </div>
            {isMobile ? (
<RecordList ariaLabel="Movimientos de caja" empty={<EmptyState icon="bank" title="Sin movimientos" description="No hay movimientos de caja para los filtros seleccionados." />}>
  {cajaPage.rows.map((entry) => (
    <RecordCard
      key={`${entry.type}-${entry.id}`}
      title={entry.concept}
      subtitle={`${entry.id} · ${formatDate(entry.date)}${entry.date.includes('T') ? ` ${toChileIso(entry.date).split('T')[1]?.slice(0, 5) ?? ''}` : ''}`}
      badge={<span className={`status-pill ${entry.type === 'pedido' ? 'finalizado' : 'preparando'}`}>{etiquetaIngreso(entry.type)}</span>}
      meta={[
        { label: 'En caja (70%)', value: <strong style={{ color: '#059669' }}>{formatMoney(entry.cashAmount)}</strong> },
        { label: 'Ganancia neta', value: entry.originalAdvertising ? <GananciaRecargaValue ad={entry.originalAdvertising} value={entry.netProfit} /> : entry.originalSettlement ? <SettlementMonto settlement={entry.originalSettlement} value={entry.netProfit} foco="ganancia" /> : formatMoney(entry.netProfit) },
        { label: 'Venta total', value: formatMoney(entry.totalSale) },
        { label: 'Comisión / Retención', value: entry.commissionOrDeduction },
        { label: 'Comprador', value: entry.buyer },
        { label: entry.type === 'pedido' ? 'Vendedor' : entry.type === 'plan' ? 'Tienda' : 'Pack', value: entry.type === 'pedido' ? <FounderSellerName name={entry.sellerOrPack} founder={entry.sellerFounder} /> : entry.sellerOrPack },
      ]}
      actions={(
        <>
          {entry.type === 'pedido' && entry.originalSettlement && (
            <button type="button" className="mb-action" onClick={() => showSettlementDetail(entry.originalSettlement!)}><UiIcon name="eye" />Detalle del pedido</button>
          )}
          {entry.type === 'publicidad' && entry.originalAdvertising && (
            <button type="button" className="mb-action" onClick={() => setSelectedAdvertisingOrder(entry.originalAdvertising!)}><UiIcon name="eye" />Detalle de publicidad</button>
          )}
        </>
      )}
    />
  ))}
</RecordList>
) : (
<table className="wide-table">
              <thead>
                <tr>
                  <th>Origen</th>
                  <th>Código</th>
                  <th>Fecha</th>
                  <th>Concepto / Detalle</th>
                  <th>Comprador</th>
                  <th>Venta Total</th>
                  <th>Comisión / Retención</th>
                  <th>Ganancia Neta</th>
                  <th>En Caja (70%)</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cajaPage.rows.length ? cajaPage.rows.map((entry) => (
                  <tr key={`${entry.type}-${entry.id}`}>
                    <td>
                      <span className={`status-pill ${entry.type === 'pedido' ? 'finalizado' : 'preparando'}`} style={{ fontWeight: 600 }}>
                        {etiquetaIngreso(entry.type)}
                      </span>
                    </td>
                    <td><strong>{entry.id}</strong></td>
                    <td>
                      <div>{formatDate(entry.date)}</div>
                      {/* O77 (27-sep): la hora de una compra de publicidad viene en UTC; se muestra la de Chile. */}
                      {entry.date.includes('T') && <small style={{ color: 'var(--muted, #64748b)', fontSize: '11px' }}>{toChileIso(entry.date).split('T')[1]?.slice(0, 5)}</small>}
                    </td>
                    <td>
                      {entry.type === 'pedido' ? (
                        <div>
                          <strong>{entry.concept}</strong>
                          <div>
                            <small style={{ color: 'var(--muted, #64748b)' }}>Vendedor: </small>
                            <FounderSellerName name={entry.sellerOrPack} founder={entry.sellerFounder} />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <strong>{entry.concept}</strong>
                          <div><small style={{ color: 'var(--muted, #64748b)' }}>{entry.type === 'plan' ? 'Tienda' : 'Pack'}: {entry.sellerOrPack}</small></div>
                        </div>
                      )}
                    </td>
                    <td>{entry.buyer}</td>
                    <td>{formatMoney(entry.totalSale)}</td>
                    <td>
                      <span style={{ fontSize: '12px' }}>{entry.commissionOrDeduction}</span>
                    </td>
                    <td className="value-cell">
                      {entry.originalAdvertising
                        ? <GananciaRecargaValue ad={entry.originalAdvertising} value={entry.netProfit} strong />
                        : entry.originalSettlement ? <SettlementMonto settlement={entry.originalSettlement} value={entry.netProfit} foco="ganancia" strong /> : <strong>{formatMoney(entry.netProfit)}</strong>}
                    </td>
                    <td>
                      <strong style={{ color: '#059669', fontSize: '14px' }}>{formatMoney(entry.cashAmount)}</strong>
                    </td>
                    <td>
                      <div className="action-cell">
                        {entry.type === 'pedido' && entry.originalSettlement && (
                          <button
                            className="action-button neutral"
                            type="button"
                            onClick={() => showSettlementDetail(entry.originalSettlement!)}
                            title="Ver detalle del pedido"
                          >
                            <UiIcon name="eye" />
                          </button>
                        )}
                        {entry.type === 'publicidad' && entry.originalAdvertising && (
                          <button
                            className="action-button neutral"
                            type="button"
                            onClick={() => setSelectedAdvertisingOrder(entry.originalAdvertising!)}
                            title="Ver detalle de la compra de Monedas"
                          >
                            <UiIcon name="eye" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={10}>
                      <div className="empty-state">No hay registros de caja para el filtro y periodo seleccionados.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
)}
            <div className="table-footer compact-footer">
              <span>{filteredCajaEntries.length} registros mostrados</span>
              <TablePager view="caja" state={pagination.caja} totalPages={cajaPage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />
            </div>
          </section>
        </>
      )}

      {activeView === 'gastos' && cajaExpenseTab === 'gastos' && (
        <>
          <div className="metric-grid compact">
            <MetricCard label="Total gastos generados" value={formatMoney(expenseTotal)} tone="amber" description={`${selectedExpenseRows.length} registros sumados`} iconName="receipt" />
            <MetricCard label="Caja RepuesTop" value={formatMoney(totalCajaIncome)} tone="green" description={`70% de ${formatMoney(cajaMetrics.totalProfit)} neta total`} iconName="bank" />
            <MetricCard label="Saldo en caja" value={formatMoney(cashBalance)} tone={cashBalance < 0 ? 'red' : 'green'} description={cashBalance < 0 ? `Déficit: faltan ${formatMoney(Math.abs(cashBalance))}` : 'Caja saludable'} iconName="wallet" />
            <MetricCard label="Comprobantes" value={filteredExpenses.filter((expense) => Boolean(expense.receipt)).length} tone="violet" description="Adjuntos registrados" iconName="document" />
          </div>

          <section className="table-shell">
            <div className="table-toolbar" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap' }}>
              <input
                className="input"
                type="search"
                placeholder="Buscar por categoría, descripción o comprobante..."
                style={{ flex: 1, minWidth: '180px' }}
                value={filters.gastos.query}
                onChange={(event) => updateFilter('gastos', { query: event.target.value })}
              />
              <select
                className="input"
                style={{ width: 'auto', flexShrink: 0 }}
                value={selectedCajaMonth}
                onChange={(event) => selectCajaMonth(event.target.value)}
                aria-label="Filtrar gastos por mes"
              >
                {cajaMonthOptions.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
              </select>
              <select
                className="input"
                style={{ width: 'auto', flexShrink: 0 }}
                value={selectedCajaYear}
                onChange={(event) => selectCajaYear(event.target.value)}
                aria-label="Filtrar gastos por año"
              >
                {cajaYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
              <button
                className="secondary-button"
                style={{ flexShrink: 0 }}
                type="button"
                onClick={() => setReportOpen(true)}
              >
                <UiIcon name="document" />Generar informe
              </button>
              <button
                className="icon-button"
                style={{ flexShrink: 0 }}
                type="button"
                onClick={exportExpensesCsv}
                title="Exportar CSV de gastos"
                aria-label="Exportar CSV de gastos"
              >
                <UiIcon name="download" />
              </button>
              <button
                className="primary-button"
                style={{ flexShrink: 0 }}
                type="button"
                onClick={() => openExpense()}
              >
                <UiIcon name="plus" />Registrar gasto
              </button>
            </div>
            {isMobile ? (
<RecordList ariaLabel="Gastos" empty={<EmptyState icon="receipt" title="Sin gastos" description="No hay gastos registrados." />}>
  {expensePage.rows.map((expense) => (
    <RecordCard
      key={expense.id}
      leading={<label className="mb-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selectedRows.gastos.has(expense.id)} onChange={() => toggleSelection('gastos', expense.id)} aria-label={`Seleccionar gasto ${expense.description}`} /></label>}
      title={expense.description}
      subtitle={`${formatDate(expense.date)} · ${expense.category}`}
      badge={<strong className="mb-amount">{formatMoney(expense.amount)}</strong>}
      meta={[
        { label: 'Comprobante', value: expense.receipt || 'Sin archivo', wide: true },
      ]}
      onPress={() => openExpense(expense)}
      actions={(
        <>
          <button type="button" className="mb-action" onClick={() => setReceiptExpense(expense)} disabled={!expense.receipt}><UiIcon name="receipt" />Comprobante</button>
          <button type="button" className="mb-action" onClick={() => openExpense(expense)}><UiIcon name="edit" />Editar</button>
          <button type="button" className="mb-action mb-action--danger mb-action--icon" aria-label="Eliminar gasto" onClick={() => deleteExpense(expense.id)}><UiIcon name="trash" /></button>
        </>
      )}
    />
  ))}
</RecordList>
) : (
<table>
              <thead>
                <tr>
                  <SelectionHeader view="gastos" sourceIds={filteredExpenses.map((expense) => expense.id)} selected={selectedRows.gastos} onToggle={toggleMassSelection} />
                  <th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Monto</th><th>Comprobante</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {expensePage.rows.length ? expensePage.rows.map((expense) => (
                  <tr key={expense.id}>
                    <td className="selection-cell"><input type="checkbox" checked={selectedRows.gastos.has(expense.id)} onChange={() => toggleSelection('gastos', expense.id)} aria-label={`Seleccionar gasto ${expense.description}`} /></td>
                    <td>{formatDate(expense.date)}</td>
                    <td>{expense.category}</td>
                    <td>{expense.description}</td>
                    <td>{formatMoney(expense.amount)}</td>
                    <td><span className="receipt-link"><UiIcon name="document" />{expense.receipt || 'Sin archivo'}</span></td>
                    <td>
                      <div className="action-cell">
                        <button className="action-button neutral" type="button" onClick={() => setReceiptExpense(expense)} disabled={!expense.receipt} title="Ver comprobante"><UiIcon name="receipt" /></button>
                        <button className="action-button neutral" type="button" onClick={() => openExpense(expense)} title="Editar gasto"><UiIcon name="edit" /></button>
                        <button className="action-button delete" type="button" onClick={() => deleteExpense(expense.id)} title="Eliminar gasto"><UiIcon name="trash" /></button>
                      </div>
                    </td>
                  </tr>
                )) : <tr><td colSpan={7}><div className="empty-state">No hay gastos registrados.</div></td></tr>}
              </tbody>
            </table>
)}
            <div className="table-footer compact-footer">
              <span>{expensePage.rows.length} registros mostrados</span>
              <TablePager view="gastos" state={pagination.gastos} totalPages={expensePage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />
            </div>
          </section>
        </>
      )}

    </>
  );
}
