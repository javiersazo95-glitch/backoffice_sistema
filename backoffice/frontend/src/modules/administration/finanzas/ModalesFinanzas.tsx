import { formatRut } from '@/utils/rut';
import { formatOrderNumber, orderNumberSearchText } from '@/utils/orderNumber';
import OrderHistoryTimeline from '../OrderHistoryTimeline';
import UiIcon from '@/components/shared/UiIcon';
import FounderSellerName from '@/components/shared/FounderSellerName';
import { EXPENSE_CATEGORIES, ORDER_STATUS_OPTIONS, etiquetaSocio, WITHDRAWAL_REASON_ACCUMULATED, WITHDRAWAL_REASON_MONTHLY, WITHDRAWAL_REASON_OPTIONS } from '../constants';
import type { OrderStatus } from '../types';
import { formatDate, formatDateTime, formatDateTimeLocal, formatMoney, getExpenseTotal, normalizeText, slug } from '../utils';
import DocumentoLiquidacionModal from '../pagos/DocumentoLiquidacionModal';
import PpModal from '../pagos/PpModal';
import RespaldoSocioModal from '../pagos/RespaldoSocioModal';
import { DocArchivo, DocPaper, DocPaso, DocPorQue, DocTipoSelector } from '../pagos/documentoUi';
import { DesgloseView, MontoInfo } from '../desglose/DesgloseModal';
import { boletaDeVenta, desgloseVenta } from '../desglose/desglose';
import { SettlementAdjustmentPills, LiquidationPreviewSummary, RetiroBoletaMonto, GananciaRecargaValue, SettlementMonto, todayChile, getOrderCriticality, formatElapsedHours, NaturalezaRetiroSocio, NATURALEZA_RETIRO_OPTIONS, FieldLabel, Modal } from './compartido';
import { useFinanzas } from './FinanzasContext';

export default function ModalesFinanzas() {
  const { nombresSocios, bancosBci, tipoCuentaOptions, receiptInputRef, orders, filters, statusHistory, docRecargaDraft, setDocRecargaDraft, docRecargaBusy, docRecargaError, selectedAdvertisingOrder, setSelectedAdvertisingOrder, selectedLiquidationSeller, setSelectedLiquidationSeller, selectedPaidPayment, setSelectedPaidPayment, paidDocumentsPayment, setPaidDocumentsPayment, paidDetailQuery, setPaidDetailQuery, paidDetailSeller, setPaidDetailSeller, expenseDraft, setExpenseDraft, orderDraft, setOrderDraft, withdrawalDraft, setWithdrawalDraft, withdrawalError, setWithdrawalError, socioBancoDraft, setSocioBancoDraft, socioBancoError, setSocioBancoError, documentDraft, setDocumentDraft, registeredDocumentPreview, setRegisteredDocumentPreview, docRetiroTienda, setDocRetiroTienda, paidDocumentPreview, receiptExpense, setReceiptExpense, receiptObjectUrl, receiptLoadError, reportOpen, setReportOpen, selectedDetailOrder, setSelectedDetailOrder, selectedDetailSettlement, setSelectedDetailSettlement, selectedHistoryOrderId, setSelectedHistoryOrderId, selectedOrderCriticality, setSelectedOrderCriticality, refetchWithdrawals, advertising, paidPaymentDetails, filteredExpenses, selectedLiquidationPeriod, totalCajaIncome, guardarDocumentoRecarga, verDocumentoRecarga, handleReceiptChange, saveExpense, saveOrder, saveDocument, previewPaidDocument, closePaidDocumentPreview, showOrderHistory, socioPorNombre, tieneRetiroEnCurso, saldoDisponible, updateWithdrawalDraft, openSocioBanco, saveSocioBanco, saveWithdrawal, exportExpensesCsv } = useFinanzas();
  return (
    <>
      {expenseDraft && (
        <Modal title={expenseDraft.id ? 'Editar gasto' : 'Registrar gasto'} onClose={() => setExpenseDraft(null)}>
          <form className="form-grid" onSubmit={saveExpense}>
            <FieldLabel label="Fecha"><input className="input" type="date" value={expenseDraft.date} onChange={(event) => setExpenseDraft({ ...expenseDraft, date: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Categoría">
              <select className="select" value={expenseDraft.category} onChange={(event) => setExpenseDraft({ ...expenseDraft, category: event.target.value })} required>
                {EXPENSE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Descripción"><input className="input" type="text" value={expenseDraft.description} onChange={(event) => setExpenseDraft({ ...expenseDraft, description: event.target.value })} placeholder="API consulta patente" required /></FieldLabel>
            <FieldLabel label="Monto"><input className="input" type="number" min="1" step="1" value={expenseDraft.amount} onChange={(event) => setExpenseDraft({ ...expenseDraft, amount: event.target.value })} placeholder="25000" required /></FieldLabel>
            <FieldLabel label="Comprobante (a nombre de RepuesTop)">
              <input ref={receiptInputRef} className="input" type="file" accept=".pdf,.jpg,.jpeg,.png,image/*,application/pdf" onChange={handleReceiptChange} required={!expenseDraft.receipt} />
              <small>{expenseDraft.receipt || 'Obligatorio. PDF, JPG o PNG, máx. 5MB'}</small>
            </FieldLabel>
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => setExpenseDraft(null)}>Cancelar</button>
              <button className="primary-button" type="submit">Guardar gasto</button>
            </div>
          </form>
        </Modal>
      )}

      {orderDraft && (
        <Modal title="Registrar pedido" onClose={() => setOrderDraft(null)}>
          <form className="form-grid" onSubmit={saveOrder}>
            <FieldLabel label="ID pedido"><input className="input" type="text" value={orderDraft.id} onChange={(event) => setOrderDraft({ ...orderDraft, id: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Fecha"><input className="input" type="datetime-local" value={orderDraft.date} onChange={(event) => setOrderDraft({ ...orderDraft, date: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Comprador"><input className="input" type="text" value={orderDraft.buyer} onChange={(event) => setOrderDraft({ ...orderDraft, buyer: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Vendedor"><input className="input" type="text" value={orderDraft.seller} onChange={(event) => setOrderDraft({ ...orderDraft, seller: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Producto / Resumen"><input className="input" type="text" value={orderDraft.product} onChange={(event) => setOrderDraft({ ...orderDraft, product: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Total"><input className="input" type="number" min="1" step="1" value={orderDraft.total} onChange={(event) => setOrderDraft({ ...orderDraft, total: event.target.value })} required /></FieldLabel>
            <FieldLabel label="Estado">
              <select className="select" value={orderDraft.status} onChange={(event) => setOrderDraft({ ...orderDraft, status: event.target.value as OrderStatus })}>
                {ORDER_STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </FieldLabel>
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => setOrderDraft(null)}>Cancelar</button>
              <button className="primary-button" type="submit">Guardar pedido</button>
            </div>
          </form>
        </Modal>
      )}

      {withdrawalDraft && (() => {
        const socioSeleccionado = socioPorNombre(withdrawalDraft.beneficiary);
        const disponible = saldoDisponible(withdrawalDraft.beneficiary, withdrawalDraft.reason);
        const montoIngresado = Number(withdrawalDraft.amount);
        const excede = Number.isFinite(montoIngresado) && montoIngresado > disponible;
        const retiroEnCurso = tieneRetiroEnCurso(withdrawalDraft.beneficiary);
        return (
          <Modal title="Registrar retiro" onClose={() => { setWithdrawalDraft(null); setWithdrawalError(''); }}>
            <form className="form-grid" onSubmit={saveWithdrawal}>
              <FieldLabel label="Fecha"><input className="input" type="date" value={withdrawalDraft.date} onChange={(event) => updateWithdrawalDraft({ date: event.target.value })} required /></FieldLabel>
              <FieldLabel label="Socio">
                <select className="select" value={withdrawalDraft.beneficiary} onChange={(event) => updateWithdrawalDraft({ beneficiary: event.target.value })} required>
                  {nombresSocios.map((partner) => <option key={partner} value={partner}>{etiquetaSocio(partner)}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Motivo">
                <select className="select" value={withdrawalDraft.reason} onChange={(event) => updateWithdrawalDraft({ reason: event.target.value })} required>
                  {WITHDRAWAL_REASON_OPTIONS.map((reason) => <option key={reason}>{reason}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Naturaleza tributaria">
                <select className="select" value={withdrawalDraft.naturaleza} onChange={(event) => updateWithdrawalDraft({ naturaleza: event.target.value as NaturalezaRetiroSocio })} required>
                  {NATURALEZA_RETIRO_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label={`Monto (disponible: ${formatMoney(disponible)})`}>
                <input
                  className="input"
                  type="number"
                  min="1"
                  step="1"
                  max={disponible || undefined}
                  value={withdrawalDraft.amount}
                  onChange={(event) => { setWithdrawalError(''); setWithdrawalDraft({ ...withdrawalDraft, amount: event.target.value }); }}
                  placeholder={withdrawalDraft.reason === WITHDRAWAL_REASON_MONTHLY || withdrawalDraft.reason === WITHDRAWAL_REASON_ACCUMULATED ? String(disponible) : 'Ingresa el monto a retirar'}
                  required
                />
                <small>
                  {withdrawalDraft.reason === WITHDRAWAL_REASON_MONTHLY && 'Precargado con lo acumulado del socio en el periodo filtrado.'}
                  {withdrawalDraft.reason === WITHDRAWAL_REASON_ACCUMULATED && 'Precargado con todo el saldo histórico del socio.'}
                  {withdrawalDraft.reason !== WITHDRAWAL_REASON_MONTHLY && withdrawalDraft.reason !== WITHDRAWAL_REASON_ACCUMULATED && 'Retiro parcial: escribe el monto que se va a retirar.'}
                </small>
              </FieldLabel>

              {/* BO-SOCIOS-001: comprobacion de los datos bancarios que se enviaran al banco. */}
              <div style={{ gridColumn: '1 / -1' }}>
                {socioSeleccionado?.tieneDatosBancarios ? (
                  <div className="notice" style={{ margin: 0 }}>
                    <UiIcon name="bank" />
                    <span>
                      <strong>Verifica los datos bancarios de {etiquetaSocio(withdrawalDraft.beneficiary)}:</strong><br />
                      {socioSeleccionado.banco} · {socioSeleccionado.tipoCuenta} N° {socioSeleccionado.numeroCuenta}<br />
                      {socioSeleccionado.titular} · RUT {socioSeleccionado.rut}
                      {socioSeleccionado.email ? <> · {socioSeleccionado.email}</> : null}
                      <br />
                      <button
                        type="button"
                        className="secondary-button"
                        style={{ marginTop: 8, padding: '4px 10px', fontSize: 12 }}
                        onClick={() => openSocioBanco(withdrawalDraft.beneficiary)}
                      >
                        Corregir datos bancarios
                      </button>
                    </span>
                  </div>
                ) : (
                  <div className="notice" style={{ margin: 0, borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}>
                    <UiIcon name="alert" />
                    <span>
                      {etiquetaSocio(withdrawalDraft.beneficiary)} no tiene datos bancarios registrados.{' '}
                      <button type="button" className="secondary-button" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => openSocioBanco(withdrawalDraft.beneficiary)}>
                        Registrarlos ahora
                      </button>
                    </span>
                  </div>
                )}
              </div>

              {!withdrawalError && retiroEnCurso && (
                <div style={{ gridColumn: '1 / -1', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px', color: '#b91c1c', fontSize: 13 }}>
                  {etiquetaSocio(withdrawalDraft.beneficiary)} ya tiene una solicitud de retiro en curso. Debe esperar a que se procese antes de solicitar otra.
                </div>
              )}

              {(withdrawalError || excede) && (
                <div style={{ gridColumn: '1 / -1', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px', color: '#b91c1c', fontSize: 13 }}>
                  {withdrawalError || `Fondos insuficientes: ${etiquetaSocio(withdrawalDraft.beneficiary)} tiene ${formatMoney(disponible)} disponibles.`}
                </div>
              )}

              <div className="form-actions">
                <button className="secondary-button" type="button" onClick={() => { setWithdrawalDraft(null); setWithdrawalError(''); }}>Cancelar</button>
                <button className="primary-button" type="submit" disabled={excede || retiroEnCurso || !socioSeleccionado?.tieneDatosBancarios}>Guardar retiro</button>
              </div>
            </form>
          </Modal>
        );
      })()}

      {socioBancoDraft && (
        <Modal title={`Datos bancarios de ${etiquetaSocio(socioBancoDraft.nombre)}`} onClose={() => { setSocioBancoDraft(null); setSocioBancoError(''); }}>
          <form className="form-grid" onSubmit={saveSocioBanco}>
            <FieldLabel label="RUT">
              <input className="input" type="text" value={socioBancoDraft.rut} onChange={(event) => setSocioBancoDraft({ ...socioBancoDraft, rut: formatRut(event.target.value) })} placeholder="12.345.678-9" required />
            </FieldLabel>
            <FieldLabel label="Nombre del titular">
              <input className="input" type="text" value={socioBancoDraft.titular} onChange={(event) => setSocioBancoDraft({ ...socioBancoDraft, titular: event.target.value })} placeholder="Nombre completo" required />
            </FieldLabel>
            <FieldLabel label="Banco">
              <select
                className="select"
                value={socioBancoDraft.banco}
                onChange={(event) => {
                  const banco = bancosBci.find((option) => option.nombre === event.target.value);
                  setSocioBancoDraft({ ...socioBancoDraft, banco: event.target.value, bankCode: banco?.code ?? null });
                }}
                required
              >
                <option value="">Selecciona un banco</option>
                {/* Un banco guardado con un nombre que el mantenedor ya renombró u ocultó se sigue mostrando, no se pierde en blanco. */}
                {socioBancoDraft.banco && !bancosBci.some((banco) => banco.nombre === socioBancoDraft.banco) && (
                  <option value={socioBancoDraft.banco}>{socioBancoDraft.banco}</option>
                )}
                {bancosBci.map((banco) => <option key={banco.nombre} value={banco.nombre}>{banco.nombre}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Tipo de cuenta">
              <select className="select" value={socioBancoDraft.tipoCuenta} onChange={(event) => setSocioBancoDraft({ ...socioBancoDraft, tipoCuenta: event.target.value })} required>
                {socioBancoDraft.tipoCuenta && !tipoCuentaOptions.includes(socioBancoDraft.tipoCuenta) && (
                  <option>{socioBancoDraft.tipoCuenta}</option>
                )}
                {tipoCuentaOptions.map((tipo) => <option key={tipo}>{tipo}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Número de cuenta">
              <input className="input" type="text" value={socioBancoDraft.numeroCuenta} onChange={(event) => setSocioBancoDraft({ ...socioBancoDraft, numeroCuenta: event.target.value })} placeholder="00012345678" required />
            </FieldLabel>
            <FieldLabel label="Correo de notificación">
              <input className="input" type="email" value={socioBancoDraft.email} onChange={(event) => setSocioBancoDraft({ ...socioBancoDraft, email: event.target.value })} placeholder="socio@repuestop.cl" />
            </FieldLabel>
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="notice" style={{ margin: 0 }}>
                <UiIcon name="note" />
                Estos datos se envían en la nómina BCI del pago masivo. Cada retiro guarda una copia de ellos, así que editarlos aquí no altera retiros ya registrados.
              </div>
            </div>
            {socioBancoError && (
              <div style={{ gridColumn: '1 / -1', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px', color: '#b91c1c', fontSize: 13 }}>
                {socioBancoError}
              </div>
            )}
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => { setSocioBancoDraft(null); setSocioBancoError(''); }}>Cancelar</button>
              <button className="primary-button" type="submit">Guardar datos bancarios</button>
            </div>
          </form>
        </Modal>
      )}

      {selectedPaidPayment && (
        <Modal title={`Liquidaciones del pago PAG-${String(selectedPaidPayment.pagoId).padStart(6, '0')}`} subtitle={`${formatDate(selectedPaidPayment.periodoInicio ?? selectedPaidPayment.fechaPago)} - ${formatDate(selectedPaidPayment.periodoFin ?? selectedPaidPayment.fechaPago)}`} onClose={() => setSelectedPaidPayment(null)}>
          <div className="table-toolbar"><input className="input" type="search" placeholder="Buscar por liquidación o pedido..." value={paidDetailQuery} onChange={(event) => setPaidDetailQuery(event.target.value)} /><select className="input" value={paidDetailSeller} onChange={(event) => setPaidDetailSeller(event.target.value)}><option value="">Todos los vendedores</option>{[...new Set(selectedPaidPayment.retiros.map((retiro) => retiro.nombreTienda))].map((seller) => <option key={seller} value={seller}>{seller}</option>)}</select></div>
          <div className="modal-table-scroll paid-liquidation-detail"><table className="wide-table"><thead><tr><th>Código de liquidación</th><th>Vendedor</th><th>Pedido</th><th>Fecha</th><th>Valor</th></tr></thead><tbody>{selectedPaidPayment.retiros.flatMap((retiro, index) => (paidPaymentDetails[index]?.pedidos ?? []).filter((pedido) => (!paidDetailSeller || retiro.nombreTienda === paidDetailSeller) && (!paidDetailQuery || normalizeText(`${orderNumberSearchText(pedido.numeroPedido)} ${pedido.codigoExterno ?? ''}`).includes(normalizeText(paidDetailQuery)))).map((pedido) => <tr key={`${retiro.retiroId}-${pedido.pedidoId}-${pedido.tipoCargo ?? 'venta'}`}><td>{pedido.tipoCargo ? <span className={`status-pill ${pedido.tipoCargo === 'REEMBOLSO_POSTERIOR' ? 'tone-red' : 'tone-amber'}`}>{pedido.tipoCargo === 'REEMBOLSO_POSTERIOR' ? 'Saldo en contra' : 'Ajuste'}</span> : pedido.numeroPedido ? `LQ-${pedido.numeroPedido.replace(/\s/g, '')}` : '—'}</td><td><FounderSellerName name={retiro.nombreTienda} founder={retiro.sellerFounder} /></td><td>{pedido.numeroPedido ?? '—'}{pedido.tipoCargo && <small style={{ display: 'block', color: '#64748b' }}>{pedido.nombrePedido}</small>}</td><td>{formatDate(pedido.fecha)}</td><td style={pedido.valor < 0 ? { color: '#dc2626' } : undefined}>{pedido.valor < 0 ? `-${formatMoney(Math.abs(pedido.valor))}` : formatMoney(pedido.valor)}</td></tr>))}</tbody>
            <tfoot><tr><th colSpan={4}>Transferido en este pago</th><td><strong>{formatMoney(selectedPaidPayment.retiros.reduce((sum, retiro) => sum + retiro.monto, 0))}</strong></td></tr></tfoot></table></div>
        </Modal>
      )}

      {paidDocumentsPayment && (
        <Modal title="Boletas y facturas adjuntas" subtitle={`PAG-${String(paidDocumentsPayment.pagoId).padStart(6, '0')}`} onClose={() => setPaidDocumentsPayment(null)}>
          <div className="modal-table-scroll paid-liquidation-detail"><table className="wide-table"><thead><tr><th>Vendedor</th><th>RUT</th><th>Transferido</th><th>Boleta</th><th>Archivo asociado</th></tr></thead><tbody>{paidDocumentsPayment.retiros.map((retiro) => <tr key={retiro.retiroId}><td><FounderSellerName name={retiro.nombreTienda} founder={retiro.sellerFounder} /></td><td>{retiro.rut || 'Sin RUT'}</td><td className="value-cell"><MontoInfo value={retiro.monto} strong foco="recibe" fuente={{ retiro }} label="Transferido" /></td><td className="value-cell"><RetiroBoletaMonto retiro={retiro} /></td><td><button className={`action-button ${retiro.documentoLiquidacionNombre ? 'neutral' : 'disabled'}`} type="button" onClick={() => void previewPaidDocument(retiro.retiroId, retiro.documentoLiquidacionNombre)} disabled={!retiro.documentoLiquidacionNombre} title={retiro.documentoLiquidacionNombre ? `Ver ${retiro.documentoLiquidacionNombre}` : 'Sin PDF registrado'} aria-label={retiro.documentoLiquidacionNombre ? `Ver PDF de ${retiro.nombreTienda}` : `Sin PDF registrado para ${retiro.nombreTienda}`}><UiIcon name="eye" /></button></td></tr>)}</tbody></table></div>
        </Modal>
      )}

      {paidDocumentPreview && (
        <Modal title="PDF de boleta o factura" subtitle={paidDocumentPreview.fileName} onClose={closePaidDocumentPreview}>
          <div className="receipt-viewer registered-document-pdf">
            <iframe title={`Documento ${paidDocumentPreview.fileName}`} src={paidDocumentPreview.fileUrl} />
          </div>
        </Modal>
      )}

      {selectedLiquidationSeller && (
        <Modal wide title={<>Liquidaciones de <FounderSellerName name={selectedLiquidationSeller.seller} founder={selectedLiquidationSeller.sellerFounder} /></>} subtitle={`${selectedLiquidationSeller.settlements.length} liquidaciones · ${formatMoney(selectedLiquidationSeller.total)} · Período: ${selectedLiquidationPeriod}`} onClose={() => setSelectedLiquidationSeller(null)}>
          <LiquidationPreviewSummary group={selectedLiquidationSeller} />
          <div className="table-shell liquidation-preview-shell"><table className="wide-table liquidation-preview-table"><thead><tr><th>ID liquidación</th><th>Pedido</th><th>Fecha</th><th>Base de venta</th><th>Descuentos</th><th>Vendedor recibe</th><th title="Comisión + cargo de pago, cada uno con IVA">Boleta</th><th>Ganancia RepuesTop</th></tr></thead><tbody>
            {selectedLiquidationSeller.settlements.map((settlement) => <tr key={settlement.id}><td>{settlement.id}</td><td>{formatOrderNumber(settlement.orderId)}</td><td>{formatDate(settlement.date)}</td><td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.saleTotal} foco="venta" /></td><td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.commission} foco="descuentos" /></td><td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.sellerPayout} foco="recibe" strong /><SettlementAdjustmentPills settlement={settlement} /></td><td className="value-cell"><SettlementMonto settlement={settlement} value={boletaDeVenta(settlement).total} foco="boleta" /></td><td className="value-cell"><SettlementMonto settlement={settlement} value={settlement.netSettlement} foco="ganancia" /></td></tr>)}
          </tbody><tfoot><tr><th colSpan={3}>Total del grupo</th><td>{formatMoney(selectedLiquidationSeller.settlements.reduce((total, settlement) => total + settlement.saleTotal, 0))}</td><td>{formatMoney(selectedLiquidationSeller.settlements.reduce((total, settlement) => total + settlement.commission, 0))}</td><td><strong>{formatMoney(selectedLiquidationSeller.total)}</strong></td><td><strong>{formatMoney(selectedLiquidationSeller.settlements.reduce((total, settlement) => total + boletaDeVenta(settlement).total, 0))}</strong></td><td>{formatMoney(selectedLiquidationSeller.settlements.reduce((total, settlement) => total + settlement.netSettlement, 0))}</td></tr></tfoot></table></div>
        </Modal>
      )}

      {/* 14-oct: el borrador genérico quedó solo para el respaldo del retiro de un socio. */}
      {documentDraft && (
        <RespaldoSocioModal
          socio={documentDraft.beneficiary ? etiquetaSocio(documentDraft.beneficiary) : documentDraft.name}
          codigo={documentDraft.orderId}
          monto={documentDraft.monto ?? null}
          fecha={documentDraft.fecha}
          editando={documentDraft.isEditing}
          datos={{
            tipo: documentDraft.type,
            rut: documentDraft.rut,
            nombre: documentDraft.name,
            email: documentDraft.email,
            detalle: documentDraft.detail,
            iva: documentDraft.ivaLiquidado,
            pdfName: documentDraft.pdfName ?? '',
          }}
          onChange={(cambios) => setDocumentDraft({
            ...documentDraft,
            ...(cambios.tipo !== undefined ? { type: cambios.tipo } : {}),
            ...(cambios.rut !== undefined ? { rut: cambios.rut } : {}),
            ...(cambios.nombre !== undefined ? { name: cambios.nombre } : {}),
            ...(cambios.email !== undefined ? { email: cambios.email } : {}),
            ...(cambios.detalle !== undefined ? { detail: cambios.detalle } : {}),
            ...(cambios.iva !== undefined ? { ivaLiquidado: cambios.iva } : {}),
          })}
          onFile={(file) => setDocumentDraft({ ...documentDraft, pdfName: file.name, pdfUrl: URL.createObjectURL(file), pdfFile: file })}
          onQuitarPdf={() => setDocumentDraft({ ...documentDraft, pdfName: '', pdfUrl: undefined, pdfFile: undefined })}
          onSubmit={() => void saveDocument()}
          onClose={() => setDocumentDraft(null)}
        />
      )}

      {docRetiroTienda && (
        <DocumentoLiquidacionModal
          retiro={docRetiroTienda.retiro}
          initialEditing={docRetiroTienda.editing}
          onClose={() => setDocRetiroTienda(null)}
          onSaved={() => {
            setDocRetiroTienda(null);
            // Los retiros de tienda vienen del servidor: se recargan para traer folio, fecha y si el
            // documento quedo completo segun la puerta de pago.
            void refetchWithdrawals();
          }}
        />
      )}

      {registeredDocumentPreview && (
        <Modal title="Documento registrado exitosamente" subtitle={registeredDocumentPreview.orderId} onClose={() => setRegisteredDocumentPreview(null)}>
          <div className="registered-document-preview">
            <div className="notice success"><UiIcon name="fileCheck" />El envío fue registrado correctamente.</div>
            <dl className="registered-document-data">
              <dt>Tipo de documento</dt><dd>{registeredDocumentPreview.document.type}</dd>
              {registeredDocumentPreview.document.folio && <><dt>Folio</dt><dd>{registeredDocumentPreview.document.folio}</dd></>}
              {registeredDocumentPreview.document.issuedAt && <><dt>Fecha de emisión</dt><dd>{formatDate(registeredDocumentPreview.document.issuedAt)}</dd></>}
              <dt>RUT receptor</dt><dd>{registeredDocumentPreview.document.rut}</dd>
              <dt>Razón social / Nombre</dt><dd>{registeredDocumentPreview.document.name}</dd>
              <dt>Correo de envío</dt><dd>{registeredDocumentPreview.document.email}</dd>
              <dt>Detalle</dt><dd>{registeredDocumentPreview.document.detail}</dd>
              <dt>IVA liquidado</dt><dd>{formatMoney(Number(registeredDocumentPreview.document.ivaLiquidado ?? 0))}</dd>
              <dt>Documento</dt><dd><strong>{registeredDocumentPreview.document.pdfName ?? 'Sin archivo registrado'}</strong></dd>
              <dt>Registrado</dt><dd>{formatDateTimeLocal(registeredDocumentPreview.document.sentAt)}</dd>
            </dl>
            {registeredDocumentPreview.document.pdfUrl && (
              <div className="receipt-viewer registered-document-pdf">
                <iframe title={`Documento ${registeredDocumentPreview.document.pdfName ?? ''}`} src={registeredDocumentPreview.document.pdfUrl} />
              </div>
            )}
            <div className="form-actions">
              <button className="primary-button" type="button" onClick={() => setRegisteredDocumentPreview(null)}>Cerrar</button>
            </div>
          </div>
        </Modal>
      )}


      {receiptExpense && (
        <Modal wide title="Comprobante del gasto" subtitle={`${receiptExpense.description} · ${receiptExpense.receipt ?? ''}`} onClose={() => setReceiptExpense(null)}>
          <div className="receipt-viewer">
            {!receiptExpense.receiptUrl
              ? <div className="empty-state compact-empty">El gasto tiene registrado el comprobante {receiptExpense.receipt}, pero no hay un archivo cargado en esta sesión para previsualizar.</div>
              : receiptLoadError
                ? <div className="notice notice-error" role="alert"><p><UiIcon name="alert" /> No se pudo descargar el comprobante del backend.</p></div>
                : !receiptObjectUrl
                  ? <div className="empty-state compact-empty">Cargando comprobante…</div>
                  : receiptExpense.receiptType === 'application/pdf' || receiptExpense.receipt?.toLowerCase().endsWith('.pdf')
                    // #view=FitH: el visor del navegador abre la pagina al ancho, no al 50%.
                    ? <iframe title={`Comprobante ${receiptExpense.receipt}`} src={`${receiptObjectUrl}#view=FitH`} />
                    : <img src={receiptObjectUrl} alt={`Comprobante ${receiptExpense.receipt}`} />}
          </div>
        </Modal>
      )}

      {reportOpen && (
        <Modal wide title="Informe de gastos" subtitle={`${filteredExpenses.length} registros · ${formatDate(filters.gastos.start)} - ${formatDate(filters.gastos.end)}`} onClose={() => setReportOpen(false)}>
          {/* 12-oct: misma caja que las tarjetas (pedidos + publicidad del periodo). Antes usaba el
              70% de las liquidaciones filtradas en otra pestaña y daba otra cifra ($5.005). */}
          <div className="report-summary report-print">
            <div><span>Registros</span><strong>{filteredExpenses.length}</strong></div>
            <div><span>Total gastos</span><strong>{formatMoney(getExpenseTotal(filteredExpenses))}</strong></div>
            <div><span>Caja RepuesTop</span><strong>{formatMoney(totalCajaIncome)}</strong></div>
            <div><span>Saldo caja</span><strong>{formatMoney(totalCajaIncome - getExpenseTotal(filteredExpenses))}</strong></div>
          </div>
          <div className="table-shell embedded report-print">
            <table>
              <thead><tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Monto</th><th>Comprobante</th></tr></thead>
              <tbody>
                {filteredExpenses.map((expense) => (
                  <tr key={expense.id}><td>{formatDate(expense.date)}</td><td>{expense.category}</td><td>{expense.description}</td><td>{formatMoney(expense.amount)}</td><td>{expense.receipt || 'Sin archivo'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button className="secondary-button" type="button" onClick={exportExpensesCsv}><UiIcon name="download" />Descargar CSV</button>
            <button className="primary-button" type="button" onClick={() => window.print()}><UiIcon name="document" />Imprimir / PDF</button>
          </div>
        </Modal>
      )}

      {selectedDetailSettlement && (
        <Modal title="Detalle de liquidación" subtitle={`${selectedDetailSettlement.id} · Pedido ${formatOrderNumber(selectedDetailSettlement.orderId)}`} onClose={() => setSelectedDetailSettlement(null)}>
          <div className="settlement-detail-modal">
            <DesgloseView desglose={desgloseVenta(selectedDetailSettlement, { pedido: formatOrderNumber(selectedDetailSettlement.orderId) })} />

            <dl className="settlement-meta">
              <div><dt>Fecha</dt><dd>{formatDate(selectedDetailSettlement.date)}</dd></div>
              <div><dt>Vendedor</dt><dd><FounderSellerName name={selectedDetailSettlement.seller} founder={selectedDetailSettlement.sellerFounder} /></dd></div>
              <div><dt>ID liquidación</dt><dd>{selectedDetailSettlement.id}</dd></div>
              <div><dt>Pedido asociado</dt><dd>{formatOrderNumber(selectedDetailSettlement.orderId)}</dd></div>
              {Boolean(selectedDetailSettlement.descuento && selectedDetailSettlement.descuento > 0) && (
                <div><dt>Descuento cotización</dt><dd style={{ color: '#dc2626', fontWeight: 600 }}>-{formatMoney(selectedDetailSettlement.descuento!)}</dd></div>
              )}
              {selectedDetailSettlement.montoReembolsado > 0 && (
                <div><dt>Reembolso por mediación</dt><dd style={{ color: '#b45309', fontWeight: 600 }}>-{formatMoney(selectedDetailSettlement.montoReembolsado)} <small style={{ fontWeight: 400, color: '#64748b' }}>(ya descontado de la base y de la comisión)</small></dd></div>
              )}
              {selectedDetailSettlement.saldoEnContra > 0 && (
                <div><dt>Saldo en contra</dt><dd style={{ color: '#dc2626', fontWeight: 600 }}>{formatMoney(selectedDetailSettlement.saldoEnContra)} <small style={{ fontWeight: 400, color: '#64748b' }}>(reembolso posterior al pago; {selectedDetailSettlement.saldoEnContraEstado?.toLowerCase() ?? 'pendiente'})</small></dd></div>
              )}
            </dl>

            <div className="form-actions">
              <button className="primary-button" type="button" onClick={() => setSelectedDetailSettlement(null)}>Cerrar</button>
            </div>
          </div>
        </Modal>
      )}

      {/* Documento tributario de una recarga. RepuesTop es vendedor DIRECTO aca, asi que la
          obligacion de emitir es propia: se emite en el Portal MIPYME del SII y el PDF se carga
          y se despacha al comprador desde este formulario. */}
      {/* 14-oct: mismo formato que la boleta de tarifa de servicio. Izquierda: el documento que
          RepuesTop le emite al comprador y por qué es ese monto. Derecha: emitir, receptor y
          registrar. RepuesTop es vendedor directo: emite por el total pagado. */}
      {docRecargaDraft && (() => {
        const compra = advertising?.compras.find((candidate) => candidate.id === docRecargaDraft.compraId) ?? null;
        const esFactura = docRecargaDraft.tipo === 'FACTURA';
        const tipoLabel = esFactura ? 'Factura' : 'Boleta';
        const receptor = docRecargaDraft.razonSocial || docRecargaDraft.comprador;
        const textoSii = [
          `${tipoLabel} electrónica`,
          `Receptor: ${receptor}`,
          docRecargaDraft.rut ? `RUT: ${docRecargaDraft.rut}` : null,
          docRecargaDraft.giro ? `Giro: ${docRecargaDraft.giro}` : null,
          docRecargaDraft.direccion ? `Dirección: ${docRecargaDraft.direccion}` : null,
          docRecargaDraft.email ? `Correo: ${docRecargaDraft.email}` : null,
          '',
          `Detalle: ${docRecargaDraft.detalle}`,
          `Neto: ${formatMoney(docRecargaDraft.neto)}`,
          `IVA 19%: ${formatMoney(docRecargaDraft.iva)}`,
          `Total: ${formatMoney(docRecargaDraft.total)}`,
        ].filter((linea) => linea !== null).join('\n');
        return (
          <PpModal
            title={docRecargaDraft.yaCargado ? 'Reemplazar documento de la recarga' : 'Emitir documento de la recarga'}
            subtitle={<>Recarga <strong>{docRecargaDraft.codigo}</strong> · {docRecargaDraft.comprador}</>}
            badge={<span className={`status-pill ${docRecargaDraft.yaCargado ? 'tone-green' : 'tone-amber'}`}>{docRecargaDraft.yaCargado ? 'Ya cargado' : 'Pendiente'}</span>}
            onClose={() => !docRecargaBusy && setDocRecargaDraft(null)}
            width={1040}
            closeDisabled={docRecargaBusy}
            className="boleta-modal"
          >
            <form className="boleta-layout" onSubmit={(event) => { event.preventDefault(); guardarDocumentoRecarga(); }}>
              <aside className="boleta-doc">
                <DocPaper
                  kicker="Documento a emitir"
                  titulo={`${tipoLabel} electrónica`}
                  estado={docRecargaDraft.yaCargado ? { texto: docRecargaDraft.folio ? `Folio ${docRecargaDraft.folio}` : 'Cargado', tono: 'done' } : { texto: 'Sin emitir', tono: 'pending' }}
                  emisor="RepuesTop"
                  receptor={receptor}
                  receptorDetalle={docRecargaDraft.rut}
                  extra={[
                    ...(docRecargaDraft.giro ? [{ label: 'Giro', value: docRecargaDraft.giro }] : []),
                    ...(docRecargaDraft.direccion ? [{ label: 'Dirección', value: docRecargaDraft.direccion }] : []),
                    ...(docRecargaDraft.email ? [{ label: 'Correo', value: docRecargaDraft.email }] : []),
                  ]}
                  lineas={[{ concepto: docRecargaDraft.detalle || 'Venta de Monedas', monto: docRecargaDraft.neto }]}
                  totales={[{ label: 'Monto neto', value: formatMoney(docRecargaDraft.neto) }, { label: 'IVA 19%', value: formatMoney(docRecargaDraft.iva) }]}
                  total={{ label: 'Total', monto: docRecargaDraft.total }}
                  copiar={{ texto: textoSii }}
                />
                <DocPorQue
                  texto="RepuesTop le vende las Monedas directo al comprador, así que emite el documento por el total que pagó. El precio incluye IVA: el neto se calcula hacia atrás (total ÷ 1,19)."
                  filas={[
                    { label: 'Pagó el comprador', monto: docRecargaDraft.total },
                    { label: 'IVA 19% (se paga al SII)', monto: docRecargaDraft.iva, tipo: 'minus' },
                    { label: 'Neto del documento', monto: docRecargaDraft.neto, tipo: 'result' },
                  ]}
                  accion={compra ? (
                    <p className="boleta-why-extra">
                      La ganancia de RepuesTop es distinta: al neto se le resta la comisión de Flow sin IVA →{' '}
                      <GananciaRecargaValue ad={compra} value={compra.montoNeto} strong />
                    </p>
                  ) : undefined}
                />
              </aside>

              <div className="boleta-main">
                <DocPaso
                  n={1}
                  titulo="Emite el documento en el SII"
                  descripcion={<>En el Portal MIPYME del SII emite una <strong>{tipoLabel.toLowerCase()} electrónica</strong> por <strong>{formatMoney(docRecargaDraft.total)}</strong> con los datos de la izquierda.</>}
                >
                  {/* Lo que pidió el comprador va antes del tipo: si no, se emitiría lo que propone la
                      pantalla sin enterarse de que pedía otra cosa. */}
                  <div className={`boleta-callout${docRecargaDraft.solicitado ? ' is-strong' : ''}`}>
                    <UiIcon name={docRecargaDraft.solicitado ? 'user' : 'info'} />
                    {docRecargaDraft.solicitado ? (
                      <span>
                        <strong>El comprador pidió {docRecargaDraft.solicitado === 'FACTURA' ? 'factura' : 'boleta'}.</strong>{' '}
                        {docRecargaDraft.solicitado === 'FACTURA'
                          ? 'La eligió al pagar, con el RUT ya validado. Emitir otra cosa lo deja sin el crédito fiscal del IVA.'
                          : 'La eligió al pagar, aunque tenga RUT de empresa registrado.'}
                      </span>
                    ) : (
                      <span><strong>El comprador no eligió documento.</strong> Es una recarga anterior a esa opción: se sugiere factura si tiene RUT de empresa registrado, boleta si no.</span>
                    )}
                  </div>
                  <DocTipoSelector
                    valor={docRecargaDraft.tipo}
                    onChange={(tipo) => setDocRecargaDraft({ ...docRecargaDraft, tipo })}
                    opciones={[
                      { valor: 'FACTURA', titulo: 'Factura electrónica', detalle: docRecargaDraft.solicitado === 'FACTURA' ? 'La que pidió el comprador' : 'Empresa con RUT y giro' },
                      { valor: 'BOLETA', titulo: 'Boleta electrónica', detalle: docRecargaDraft.solicitado === 'BOLETA' ? 'La que pidió el comprador' : 'Persona natural' },
                    ]}
                  />
                </DocPaso>

                <DocPaso n={2} titulo="Datos del receptor" descripcion={esFactura ? 'En una factura el RUT es obligatorio.' : 'En una boleta el RUT es opcional.'}>
                  <div className="boleta-fields">
                    <label className="form-field">
                      <span>{esFactura ? 'RUT (obligatorio)' : 'RUT'}</span>
                      <input className="input" type="text" value={docRecargaDraft.rut} onChange={(event) => setDocRecargaDraft({ ...docRecargaDraft, rut: event.target.value })} required={esFactura} placeholder="12.345.678-5" />
                    </label>
                    <label className="form-field">
                      <span>Razón social / Nombre</span>
                      <input className="input" type="text" value={docRecargaDraft.razonSocial} onChange={(event) => setDocRecargaDraft({ ...docRecargaDraft, razonSocial: event.target.value })} />
                    </label>
                  </div>
                </DocPaso>

                <DocPaso n={3} titulo="Registra el documento emitido" descripcion="Al guardar se le envía por correo al comprador: la norma exige entregarlo, no solo emitirlo.">
                  <div className="boleta-fields">
                    <label className="form-field">
                      <span>Folio asignado por el SII</span>
                      <input className="input" type="text" inputMode="numeric" value={docRecargaDraft.folio} onChange={(event) => setDocRecargaDraft({ ...docRecargaDraft, folio: event.target.value })} placeholder="Ej: 1024" required />
                    </label>
                    <label className="form-field">
                      <span>Fecha de emisión</span>
                      <input className="input" type="date" max={todayChile()} value={docRecargaDraft.fechaEmision} onChange={(event) => setDocRecargaDraft({ ...docRecargaDraft, fechaEmision: event.target.value })} required />
                    </label>
                    <DocArchivo nombre={docRecargaDraft.archivo?.name ?? ''} onFile={(file) => setDocRecargaDraft({ ...docRecargaDraft, archivo: file })} required />
                  </div>
                </DocPaso>

                {docRecargaError && <div className="notice error">{docRecargaError}</div>}

                <div className="boleta-actions">
                  {docRecargaDraft.yaCargado && (
                    <button className="secondary-button" type="button" onClick={() => verDocumentoRecarga(docRecargaDraft.compraId)}>
                      <UiIcon name="eye" /> Ver el actual
                    </button>
                  )}
                  <button className="secondary-button" type="button" disabled={docRecargaBusy} onClick={() => setDocRecargaDraft(null)}>Cancelar</button>
                  <button className="primary-button" type="submit" disabled={docRecargaBusy}>
                    <UiIcon name="check" />{docRecargaBusy ? 'Guardando…' : 'Guardar y enviar al comprador'}
                  </button>
                </div>
              </div>
            </form>
          </PpModal>
        );
      })()}

      {selectedAdvertisingOrder && (
        <Modal
          title={`Compra de Monedas ${selectedAdvertisingOrder.codigo}`}
          badges={<span className={`status-pill ${slug(selectedAdvertisingOrder.estado)}`}>{selectedAdvertisingOrder.estado}</span>}
          onClose={() => setSelectedAdvertisingOrder(null)}
        >
          <div className="advertising-detail">
            {/* Lo que se busca primero: cuánto entró y cuánto quedó. */}
            <div className="advertising-detail-highlights">
              <div className="advertising-highlight">
                <span>Monto pagado</span>
                <strong>{formatMoney(selectedAdvertisingOrder.montoPagado)}</strong>
              </div>
              <div className="advertising-highlight negative">
                <span>IVA de la venta + Flow sin IVA</span>
                <strong>− {formatMoney(selectedAdvertisingOrder.montoPagado - selectedAdvertisingOrder.montoNeto)}</strong>
              </div>
              <div className="advertising-highlight positive">
                <span>Ganancia RepuesTop</span>
                <GananciaRecargaValue ad={selectedAdvertisingOrder} value={selectedAdvertisingOrder.montoNeto} strong />
              </div>
            </div>

            <div className="advertising-detail-cards">
              <section className="advertising-detail-card">
                <h4><UiIcon name="user" />Quién pagó</h4>
                <dl>
                  <div><dt>Nombre</dt><dd>{selectedAdvertisingOrder.comprador ?? 'Sin registrar'}</dd></div>
                  <div><dt>Correo</dt><dd>{selectedAdvertisingOrder.correo ?? '—'}</dd></div>
                  <div><dt>Usuario</dt><dd>{selectedAdvertisingOrder.usuarioId ? `#${selectedAdvertisingOrder.usuarioId}` : 'Sin sesión asociada'}</dd></div>
                </dl>
              </section>

              <section className="advertising-detail-card">
                <h4><UiIcon name="wallet" />Compra</h4>
                <dl>
                  <div><dt>Código</dt><dd>{selectedAdvertisingOrder.codigo}</dd></div>
                  <div><dt>Fecha de pago</dt><dd>{formatDateTimeLocal(selectedAdvertisingOrder.fecha)}</dd></div>
                  <div><dt>Pack</dt><dd>{selectedAdvertisingOrder.pack ?? '—'}</dd></div>
                  <div><dt>Fichas</dt><dd>{selectedAdvertisingOrder.cantidadFichas.toLocaleString('es-CL')}</dd></div>
                </dl>
              </section>

              <section className="advertising-detail-card">
                <h4><UiIcon name="receipt" />Pago</h4>
                <dl>
                  <div><dt>Método</dt><dd>{selectedAdvertisingOrder.metodoPago ?? '—'}</dd></div>
                  <div><dt>Referencia pasarela</dt><dd>{selectedAdvertisingOrder.referenciaPago ?? '—'}</dd></div>
                  <div><dt>Estado</dt><dd><span className={`status-pill ${slug(selectedAdvertisingOrder.estado)}`}>{selectedAdvertisingOrder.estado}</span></dd></div>
                </dl>
              </section>
            </div>
          </div>
        </Modal>
      )}

      {selectedDetailOrder && (
        <Modal
          title={`Pedido ${formatOrderNumber(selectedDetailOrder.id)}`}
          badges={
            <>
              <span className={`status-pill ${slug(selectedDetailOrder.status)}`}>{selectedDetailOrder.status}</span>
              <span className="status-pill pagado">Pagado</span>
            </>
          }
          onClose={() => setSelectedDetailOrder(null)}
        >
          <div className="form-grid" style={{ padding: '20px', gap: '20px' }}>
            <div
              className="mb-grid order-detail-cards"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                /* movil: .mb-grid */
                gap: '20px',
              }}
            >
              {/* Card 1: Información General */}
              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '20px',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '16px',
                    borderBottom: '1px solid #f1f5f9',
                    paddingBottom: '12px',
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: '#eff6ff',
                      color: '#2563eb',
                    }}
                  >
                    <UiIcon name="clipboard" style={{ width: '18px', height: '18px' }} />
                  </span>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 750, color: '#1e293b' }}>
                    Información de Transacción
                  </h3>
                </div>

                <dl className="mb-kv" style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px 10px', margin: 0 }}>
                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>N.º pedido:</dt>
                  <dd style={{ margin: 0, color: '#0f172a', fontSize: '13px', fontWeight: 700 }}>
                    {formatOrderNumber(selectedDetailOrder.id)}
                  </dd>

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Fecha:</dt>
                  <dd style={{ margin: 0, color: '#334155', fontSize: '13px' }}>
                    {formatDateTime(selectedDetailOrder.date)}
                  </dd>

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Total Pedido:</dt>
                  <dd style={{ margin: 0, color: '#10b981', fontSize: '14px', fontWeight: 800 }}>
                    {formatMoney(selectedDetailOrder.total)}
                  </dd>

                  {Boolean(selectedDetailOrder.descuento && selectedDetailOrder.descuento > 0) && (
                    <>
                      <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Descuento cotización:</dt>
                      <dd style={{ margin: 0, color: '#dc2626', fontSize: '13px', fontWeight: 700 }}>
                        -{formatMoney(selectedDetailOrder.descuento!)}
                      </dd>
                    </>
                  )}
                  {Boolean(selectedDetailOrder.montoReembolsado && selectedDetailOrder.montoReembolsado > 0) && (
                    <>
                      <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Reembolso por mediación:</dt>
                      <dd style={{ margin: 0, color: '#b45309', fontSize: '13px', fontWeight: 700 }}>
                        -{formatMoney(selectedDetailOrder.montoReembolsado!)} <small style={{ fontWeight: 400, color: '#64748b' }}>(el total ya lo descuenta)</small>
                      </dd>
                    </>
                  )}
                  {Boolean(selectedDetailOrder.saldoEnContra && selectedDetailOrder.saldoEnContra > 0) && (
                    <>
                      <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Saldo en contra de la tienda:</dt>
                      <dd style={{ margin: 0, color: '#dc2626', fontSize: '13px', fontWeight: 700 }}>
                        {formatMoney(selectedDetailOrder.saldoEnContra!)} <small style={{ fontWeight: 400, color: '#64748b' }}>({selectedDetailOrder.saldoEnContraEstado?.toLowerCase() ?? 'pendiente'})</small>
                      </dd>
                    </>
                  )}

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Estado:</dt>
                  <dd style={{ margin: 0 }}>
                    <span className={`status-pill ${slug(selectedDetailOrder.status)}`} style={{ fontSize: '11px', padding: '3px 8px' }}>
                      {selectedDetailOrder.status}
                    </span>
                  </dd>

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Actualización:</dt>
                  <dd style={{ margin: 0, color: '#334155', fontSize: '13px' }}>
                    {formatDateTime(selectedDetailOrder.updatedAt)}
                  </dd>
                </dl>
              </div>

              {/* Card 2: Participantes */}
              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '20px',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '16px',
                    borderBottom: '1px solid #f1f5f9',
                    paddingBottom: '12px',
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: '#f0fdf4',
                      color: '#16a34a',
                    }}
                  >
                    <UiIcon name="users" style={{ width: '18px', height: '18px' }} />
                  </span>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 750, color: '#1e293b' }}>
                    Participantes y Producto
                  </h3>
                </div>

                <dl className="mb-kv" style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '12px 10px', margin: 0 }}>
                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Comprador:</dt>
                  <dd style={{ margin: 0, color: '#334155', fontSize: '13px', fontWeight: 650 }}>
                    {selectedDetailOrder.buyer}
                  </dd>

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Vendedor:</dt>
                  <dd style={{ margin: 0, color: '#334155', fontSize: '13px', fontWeight: 650 }}>
                    <FounderSellerName name={selectedDetailOrder.seller} founder={selectedDetailOrder.sellerFounder} />
                  </dd>

                  <dt style={{ color: '#64748b', fontSize: '13px', fontWeight: 600 }}>Producto:</dt>
                  <dd style={{ margin: 0, color: '#475569', fontSize: '13px', lineHeight: '1.4' }}>
                    {selectedDetailOrder.product}
                  </dd>
                </dl>
              </div>
            </div>

            <div className="form-actions" style={{ marginTop: '10px' }}>
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  const orderId = selectedDetailOrder.id;
                  setSelectedDetailOrder(null);
                  showOrderHistory(orderId);
                }}
                style={{ marginRight: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <UiIcon name="clock" style={{ width: '15px', height: '15px' }} /> Ver Historial
              </button>
              <button className="primary-button" type="button" onClick={() => setSelectedDetailOrder(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {selectedOrderCriticality && (() => {
        const criticality = getOrderCriticality(selectedOrderCriticality);
        const iconName = criticality.level === 'normal' ? 'check' : criticality.level === 'not-applicable' ? 'info' : 'alert';
        return (
          <Modal
            title="Seguimiento operativo"
            subtitle={`Pedido ${formatOrderNumber(selectedOrderCriticality.id)}`}
            onClose={() => setSelectedOrderCriticality(null)}
          >
            <div className="criticality-detail">
              <div className="criticality-summary">
                <span className={`criticality-indicator ${criticality.level}`}><UiIcon name={iconName} /></span>
                <div>
                  <strong>{criticality.label}</strong>
                  <span>Estado actual: {selectedOrderCriticality.status}</span>
                </div>
              </div>
              <dl>
                <dt>Última actualización</dt>
                <dd>{formatDateTime(selectedOrderCriticality.updatedAt)}</dd>
                <dt>Tiempo sin avance</dt>
                <dd>{criticality.elapsedHours === null ? 'No disponible' : formatElapsedHours(criticality.elapsedHours)}</dd>
                <dt>Por qué</dt>
                <dd>{criticality.reason}</dd>
                <dt>Acción esperada</dt>
                <dd>{criticality.expectedAction}</dd>
              </dl>
              <div className="form-actions">
                <button className="primary-button" type="button" onClick={() => setSelectedOrderCriticality(null)}>Cerrar</button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {selectedHistoryOrderId && (
        <Modal
          title="Historial del pedido"
          subtitle={`Pedido ${formatOrderNumber(selectedHistoryOrderId)}`}
          onClose={() => setSelectedHistoryOrderId(null)}
        >
          <div className="form-grid" style={{ padding: '20px', gap: '20px' }}>
            <OrderHistoryTimeline
              order={orders.find((o) => o.id === selectedHistoryOrderId)}
              localHistory={statusHistory[selectedHistoryOrderId] ?? []}
            />

            <div className="form-actions" style={{ marginTop: '10px' }}>
              <button
                className="secondary-button"
                type="button"
                style={{ marginRight: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                onClick={() => {
                  const order = orders.find((o) => o.id === selectedHistoryOrderId);
                  setSelectedHistoryOrderId(null);
                  if (order) {
                    setSelectedDetailOrder(order);
                  }
                }}
              >
                <UiIcon name="eye" style={{ width: '15px', height: '15px' }} /> Ver Detalle
              </button>
              <button className="primary-button" type="button" onClick={() => setSelectedHistoryOrderId(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
