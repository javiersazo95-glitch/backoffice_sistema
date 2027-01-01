import MetricCard from '@/components/shared/MetricCard';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import { etiquetaSocio } from '../constants';
import { formatDate, formatMonthName, formatMoney } from '../utils';
import { etiquetaIngreso, rotuloVendedor } from '../cash';
import { RecordCard, RecordList, EmptyState } from '@/components/mobile';
import { GananciaRecargaValue, SettlementMonto, TablePager } from './compartido';
import { useFinanzas } from './FinanzasContext';

export default function RetirosSociosAdmin() {
  const { isMobile, activeView, pagination, setPagination, setSelectedAdvertisingOrder, partnerTab, setPartnerTab, partnerIncomeFilter, setPartnerIncomeFilter, partnerIncomeMetrics, filteredPartnerIncomes, selectedIncomeMonth, selectedIncomeYear, incomeYearOptions, incomeMonthOptions, withdrawalPage, partnerIncomePage, partnerIncomeShare, withdrawalPartnerBalances, nombresSocios, saldoTotalSocio, updatePage, updatePageSize, selectIncomeMonth, selectIncomeYear, openPartnerWithdrawalDocument, showSettlementDetail, showWithdrawalDetail, socioPorNombre, tieneRetiroEnCurso, openWithdrawal, openSocioBanco } = useFinanzas();
  return (
    <>
      {activeView === 'retiros' && (
        <div className="module-tabs" role="tablist" aria-label="Vista de socios">
          {([
            ['ingresos', 'Ingresos'],
            ['retiros', 'Retiros'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={partnerTab === tab}
              className={partnerTab === tab ? 'active' : undefined}
              onClick={() => setPartnerTab(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeView === 'retiros' && partnerTab === 'ingresos' && (
        <>
          <div className="metric-grid compact">
            <MetricCard
              label="Todas las ganancias (30%)"
              value={formatMoney(partnerIncomeMetrics.totalShare)}
              tone="violet"
              description={`30% de ${formatMoney(partnerIncomeMetrics.totalNet)} neta total · ${partnerIncomeMetrics.totalCount} operaciones`}
              iconName="wallet"
            />
            <MetricCard
              label="Pedidos"
              value={formatMoney(partnerIncomeMetrics.pedidosShare)}
              tone="blue"
              description={`30% de ${formatMoney(partnerIncomeMetrics.pedidosNet)} neta · ${partnerIncomeMetrics.pedidosCount} pedidos`}
              iconName="clipboard"
            />
            <MetricCard
              label="Monedas"
              value={formatMoney(partnerIncomeMetrics.publicidadShare)}
              tone="amber"
              description={`30% de ${formatMoney(partnerIncomeMetrics.publicidadNet)} neta · ${partnerIncomeMetrics.publicidadCount} compras`}
              iconName="upload"
            />
            <MetricCard
              label="Planes de tiendas"
              value={formatMoney(partnerIncomeMetrics.planesShare)}
              tone="violet"
              description={`30% de ${formatMoney(partnerIncomeMetrics.planesNet)} neta · ${partnerIncomeMetrics.planesCount} cobros`}
              iconName="wallet"
            />
          </div>

          <div className="notice">
            <UiIcon name="note" />
            Este apartado concentra el 30% de las ganancias netas generadas (tanto por pedidos de repuestos finalizados como por compras de Monedas para activar la agenda) para libre disposición y retiro de los socios. El 70% restante se mantiene en la caja de la empresa para sueldos y costos operacionales.
          </div>

          <section className="table-shell">
            <div className="table-toolbar" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap' }}>
              <h2 style={{ margin: 0, whiteSpace: 'nowrap', flexShrink: 0 }}>Ingresos de socios</h2>
              <div className="caja-filter-buttons" style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                <button
                  type="button"
                  className={partnerIncomeFilter === 'todos' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setPartnerIncomeFilter('todos');
                    setPagination((current) => ({ ...current, ingresos: { ...current.ingresos, page: 1 } }));
                  }}
                >
                  Todos ({partnerIncomeMetrics.totalCount})
                </button>
                <button
                  type="button"
                  className={partnerIncomeFilter === 'pedidos' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setPartnerIncomeFilter('pedidos');
                    setPagination((current) => ({ ...current, ingresos: { ...current.ingresos, page: 1 } }));
                  }}
                >
                  Pedidos ({partnerIncomeMetrics.pedidosCount})
                </button>
                <button
                  type="button"
                  className={partnerIncomeFilter === 'publicidad' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setPartnerIncomeFilter('publicidad');
                    setPagination((current) => ({ ...current, ingresos: { ...current.ingresos, page: 1 } }));
                  }}
                >
                  Monedas ({partnerIncomeMetrics.publicidadCount})
                </button>
                <button
                  type="button"
                  className={partnerIncomeFilter === 'planes' ? 'primary-button' : 'secondary-button'}
                  onClick={() => {
                    setPartnerIncomeFilter('planes');
                    setPagination((current) => ({ ...current, ingresos: { ...current.ingresos, page: 1 } }));
                  }}
                >
                  Planes ({partnerIncomeMetrics.planesCount})
                </button>
              </div>
              <div style={{ marginLeft: 'auto', display: 'inline-flex', gap: '10px', alignItems: 'center', flexShrink: 0 }}>
                <select
                  className="input"
                  style={{ width: 'auto' }}
                  value={selectedIncomeMonth}
                  onChange={(event) => selectIncomeMonth(event.target.value)}
                  aria-label="Filtrar ingresos por mes"
                >
                  {incomeMonthOptions.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
                </select>
                <select
                  className="input"
                  style={{ width: 'auto' }}
                  value={selectedIncomeYear}
                  onChange={(event) => selectIncomeYear(event.target.value)}
                  aria-label="Filtrar ingresos por año"
                >
                  {incomeYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </div>
            </div>
            {isMobile ? (
<RecordList ariaLabel="Ingresos de socios" empty={<EmptyState icon="wallet" title="Sin ingresos" description="No hay ingresos de socios para los filtros seleccionados." />}>
  {partnerIncomePage.rows.map((entry) => (
    <RecordCard
      key={`${entry.type}-${entry.id}`}
      title={entry.concept}
      subtitle={`${entry.id} · ${formatDate(entry.date)}`}
      badge={<span className={`status-pill ${entry.type === 'pedido' ? 'finalizado' : 'preparando'}`}>{etiquetaIngreso(entry.type)}</span>}
      meta={[
        { label: 'Total socios (30%)', value: <strong style={{ color: '#7c3aed' }}>{formatMoney(entry.partnerShare)}</strong> },
        { label: 'Ganancia neta', value: entry.originalAdvertising ? <GananciaRecargaValue ad={entry.originalAdvertising} value={entry.netProfit} /> : entry.originalSettlement ? <SettlementMonto settlement={entry.originalSettlement} value={entry.netProfit} foco="ganancia" /> : formatMoney(entry.netProfit) },
        { label: 'Comisión / Descuento', value: entry.commissionLabel },
        { label: 'Comisión pasarela', value: formatMoney(entry.gatewayFee) },
        { label: 'IVA', value: formatMoney(entry.iva) },
        { label: rotuloVendedor(entry), value: entry.type === 'pedido' ? <FounderSellerName name={entry.sellerOrPack} founder={entry.sellerFounder} /> : entry.sellerOrPack },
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
                  <th>Concepto / Detalle</th>
                  <th>Comisión / Descuento</th>
                  <th>Comisión Pasarela</th>
                  <th>IVA</th>
                  <th>Ganancia Neta</th>
                  <th>Total Socios (30%)</th>
                  <th>Fecha</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {partnerIncomePage.rows.length ? partnerIncomePage.rows.map((entry) => (
                  <tr key={`${entry.type}-${entry.id}`}>
                    <td>
                      <span className={`status-pill ${entry.type === 'pedido' ? 'finalizado' : 'preparando'}`} style={{ fontWeight: 600 }}>
                        {etiquetaIngreso(entry.type)}
                      </span>
                    </td>
                    <td><strong>{entry.id}</strong></td>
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
                          <div><small style={{ color: 'var(--muted, #64748b)' }}>{rotuloVendedor(entry)}: {entry.sellerOrPack}</small></div>
                        </div>
                      )}
                    </td>
                    <td><span style={{ fontSize: '12px' }}>{entry.commissionLabel}</span></td>
                    <td>{formatMoney(entry.gatewayFee)}</td>
                    <td>{formatMoney(entry.iva)}</td>
                    <td className="value-cell">{entry.originalAdvertising ? <GananciaRecargaValue ad={entry.originalAdvertising} value={entry.netProfit} strong /> : entry.originalSettlement ? <SettlementMonto settlement={entry.originalSettlement} value={entry.netProfit} foco="ganancia" strong /> : <strong>{formatMoney(entry.netProfit)}</strong>}</td>
                    <td><strong style={{ color: '#7c3aed', fontSize: '14px' }}>{formatMoney(entry.partnerShare)}</strong></td>
                    <td>{formatDate(entry.date)}</td>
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
                      <div className="empty-state">No hay ingresos registrados para el filtro y periodo seleccionados.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
)}
            <div className="table-footer compact-footer">
              <span>{filteredPartnerIncomes.length} registros mostrados</span>
              <TablePager view="ingresos" state={pagination.ingresos} totalPages={partnerIncomePage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />
            </div>
          </section>
        </>
      )}

      {activeView === 'retiros' && partnerTab === 'retiros' && (
        <>
          <div className="metric-grid compact withdrawal-metric-row">
            <MetricCard label="Disponible retiro" value={formatMoney(partnerIncomeShare)} tone="violet" description="30% de ganancia neta del periodo" iconName="wallet" />
            {nombresSocios.map((partner, index) => {
              const socio = socioPorNombre(partner);
              return (
                <article className="metric-card" key={partner}>
                  <div className={`metric-icon ${(['blue', 'green', 'violet'] as const)[index] ?? 'blue'}`}>
                    <UiIcon name="wallet" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3>{etiquetaSocio(partner)}</h3>
                    <strong>{formatMoney(withdrawalPartnerBalances[partner] ?? 0)}</strong>
                    <p className="metric-description">Del periodo · en total puede retirar {formatMoney(Math.max(0, saldoTotalSocio(partner)))}</p>
                    <button
                      className="secondary-button"
                      type="button"
                      style={{ marginTop: 8, padding: '4px 10px', fontSize: 12 }}
                      onClick={() => openSocioBanco(partner)}
                      title={socio?.tieneDatosBancarios ? 'Ver o editar datos bancarios' : 'Registrar datos bancarios'}
                    >
                      <UiIcon name="wallet" style={{ width: 14, height: 14 }} />
                      {socio?.tieneDatosBancarios ? 'Ver datos bancarios' : 'Registrar datos bancarios'}
                    </button>
                    {!socio?.tieneDatosBancarios && (
                      <p className="metric-description" style={{ color: '#b45309', marginTop: 4 }}>
                        Sin datos bancarios: no puede retirar.
                      </p>
                    )}
                    {socio?.tieneDatosBancarios && tieneRetiroEnCurso(partner) && (
                      <p className="metric-description" style={{ color: '#b45309', marginTop: 4 }}>
                        Ya tiene una solicitud en curso.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="notice"><UiIcon name="note" />Este apartado registra solo retiros de libre disposición para socios. Cada socio necesita sus datos bancarios registrados antes de poder retirar, porque esos datos se envían en la nómina BCI del pago masivo.</div>

          <section className="table-shell">
            <div className="table-toolbar">
              <h2>Historial de socios</h2>
              <select
                className="input"
                value={selectedIncomeMonth}
                onChange={(event) => selectIncomeMonth(event.target.value)}
                aria-label="Filtrar retiros por mes"
              >
                {incomeMonthOptions.map((month) => <option key={month} value={month}>{formatMonthName(month)}</option>)}
              </select>
              <select
                className="input"
                value={selectedIncomeYear}
                onChange={(event) => selectIncomeYear(event.target.value)}
                aria-label="Filtrar retiros por año"
              >
                {incomeYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
              <button className="primary-button" type="button" onClick={openWithdrawal}><UiIcon name="wallet" />Registrar retiro</button>
            </div>
            {isMobile ? (
<RecordList ariaLabel="Retiros de socios" empty={<EmptyState icon="bank" title="Sin retiros" description="No hay retiros registrados para este periodo." />}>
  {withdrawalPage.rows.map((withdrawal) => {
    const partnerBalance = withdrawalPartnerBalances[withdrawal.beneficiary] ?? withdrawal.balanceAfter;
    const pagado = withdrawal.estado === 'PAGADO';
    const isDocComplete = Boolean(
      withdrawal.documentoLiquidacionCompleto ||
      (withdrawal.documentoLiquidacionNombre && withdrawal.documentoLiquidacionTipo && withdrawal.documentoLiquidacionRut)
    );
    return (
      <RecordCard
        key={withdrawal.id}
        title={withdrawal.codigoRetiro || 'Retiro'}
        subtitle={`${etiquetaSocio(withdrawal.beneficiary)} · ${formatDate(withdrawal.date)}`}
        badge={<span className={`status-pill ${pagado ? 'tone-green' : 'tone-amber'}`}>{pagado ? 'Pagado' : 'Pendiente'}</span>}
        tone={partnerBalance < 0 ? 'danger' : 'default'}
        meta={[
          { label: 'Monto', value: formatMoney(withdrawal.amount) },
          { label: 'Saldo socio', value: formatMoney(partnerBalance) },
          { label: 'Tipo', value: 'Libre disposición socios' },
          { label: 'Motivo', value: withdrawal.reason, wide: true },
        ]}
        onPress={() => showWithdrawalDetail(withdrawal)}
        actions={(
          <>
            <button type="button" className="mb-action" onClick={() => showWithdrawalDetail(withdrawal)}><UiIcon name="eye" />Detalle</button>
            <button type="button" className={`mb-action ${isDocComplete ? 'mb-action--success' : 'mb-action--primary'}`} onClick={() => openPartnerWithdrawalDocument(withdrawal)}>
              <UiIcon name={isDocComplete ? 'fileCheck' : 'receipt'} />{isDocComplete ? 'Documento' : 'Cargar documento'}
            </button>
            {isDocComplete && <button type="button" className="mb-action" onClick={() => openPartnerWithdrawalDocument(withdrawal, true)}><UiIcon name="edit" />Editar</button>}
          </>
        )}
      />
    );
  })}
</RecordList>
) : (
<table className="wide-table">
              <thead>
                <tr><th>Código</th><th>Fecha</th><th>Tipo</th><th>Quién retiró</th><th>Motivo</th><th>Monto</th><th>Saldo socio</th><th>Estado de la solicitud</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {withdrawalPage.rows.length ? withdrawalPage.rows.map((withdrawal) => {
                  const partnerBalance = withdrawalPartnerBalances[withdrawal.beneficiary] ?? withdrawal.balanceAfter;
                  const pagado = withdrawal.estado === 'PAGADO';
                  const isDocComplete = Boolean(
                    withdrawal.documentoLiquidacionCompleto ||
                    (withdrawal.documentoLiquidacionNombre && withdrawal.documentoLiquidacionTipo && withdrawal.documentoLiquidacionRut)
                  );
                  return (
                    <tr key={withdrawal.id} className={partnerBalance < 0 ? 'balance-negative' : ''}>
                      <td><strong>{withdrawal.codigoRetiro || '—'}</strong></td>
                      <td>{formatDate(withdrawal.date)}</td>
                      <td>Libre disposición socios</td>
                      <td>{etiquetaSocio(withdrawal.beneficiary)}</td>
                      <td>{withdrawal.reason}</td>
                      <td>{formatMoney(withdrawal.amount)}</td>
                      <td>{formatMoney(partnerBalance)}</td>
                      <td><span className={`status-pill ${pagado ? 'tone-green' : 'tone-amber'}`}>{pagado ? 'Pagado' : 'Pendiente'}</span></td>
                      <td>
                        <div className="action-cell">
                          <button
                            className="action-button neutral"
                            type="button"
                            onClick={() => showWithdrawalDetail(withdrawal)}
                            title="Ver detalle del retiro"
                          >
                            <UiIcon name="eye" />
                          </button>
                          <button
                            className={`action-button ${isDocComplete ? 'success' : 'issue'}`}
                            type="button"
                            onClick={() => openPartnerWithdrawalDocument(withdrawal)}
                            title={isDocComplete ? 'Ver / Editar documento tributario registrado' : 'Cargar documento tributario'}
                          >
                            <UiIcon name={isDocComplete ? 'fileCheck' : 'receipt'} />
                          </button>
                          {isDocComplete && (
                            <button
                              className="action-button neutral"
                              type="button"
                              onClick={() => openPartnerWithdrawalDocument(withdrawal, true)}
                              title="Editar documento tributario"
                            >
                              <UiIcon name="edit" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={9}><div className="empty-state">No hay retiros registrados para este periodo.</div></td></tr>}
              </tbody>
            </table>
)}
            <div className="table-footer compact-footer">
              <span>{withdrawalPage.rows.length} registros mostrados</span>
              <TablePager view="retiros" state={pagination.retiros} totalPages={withdrawalPage.totalPages} onPage={updatePage} onPageSize={updatePageSize} />
            </div>
          </section>
        </>
      )}

    </>
  );
}
