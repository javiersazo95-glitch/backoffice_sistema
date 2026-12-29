export type AdminView = 'resumen' | 'pedidos' | 'liquidaciones' | 'gastos' | 'retiros';

export type OrderStatus = 'Pendiente' | 'Preparando' | 'Enviado' | 'Recibido' | 'Finalizado' | 'En mediación' | 'Cancelado' | 'Cancelado parcialmente';

export type SettlementStatus = 'Completada' | 'Enviado' | 'En mediación' | 'Cancelado';
export type LiquidationStatus = 'PENDIENTE_LIQUIDACION' | 'EN_LIQUIDACION' | 'LIQUIDADO';

export interface Order {
  id: string;
  date: string;
  buyer: string;
  seller: string;
  sellerFounder?: boolean;
  sellerTaxId?: string;
  sellerLegalName?: string;
  sellerEmail?: string;
  product: string;
  total: number;
  subtotalPublicado?: number;
  descuento?: number;
  comisionServicio?: number;
  comisionServicioPorcentaje?: number;
  ivaComisionServicio?: number;
  comisionPagoFlowTotal?: number;
  comisionPagoFlowVendedor?: number;
  comisionPagoFlowRepuestop?: number;
  descuentosVendedor?: number;
  costoEnvio?: number;
  tasaPagoFlow?: number;
  liquidacionServicio?: number;
  montoPagarVendedor?: number;
  estadoLiquidacion?: LiquidationStatus;
  totalVentaDetalle?: Record<string, number>;
  totalVentaTooltip?: string;
  comisionPagoTooltip?: string;
  status: OrderStatus;
  updatedAt: string;
  liquidado?: boolean;
  cancellationTooltip?: string;
  /** 12-oct: ids reales de la fila, para pedir su historial al backend. */
  pedidoId?: number;
  proveedorId?: number | null;
  /** 12-oct: lo devuelto al comprador por un veredicto de mediación (ya restado de `total`). */
  montoReembolsado?: number;
  /**
   * 13-oct: lo que se le pagó de más a la tienda porque el reembolso llegó después de pagarle la
   * venta; se descuenta de su próximo retiro (CargoTienda). Null si no hay cargos.
   */
  saldoEnContra?: number | null;
  saldoEnContraEstado?: 'PENDIENTE' | 'DESCONTADO' | 'COBRADO' | string | null;
  /** 13-oct: qué pasó después de la compra (reembolsado, reemplazado, reparado…), ver PostventaBadge. */
  postventa?: string | null;
  postventaDetalle?: string | null;
}

/** 12-oct: un paso del historial de un pedido (GET /administration/orders/{id}/history). */
export interface OrderHistoryEvent {
  fecha: string;
  tipo: 'PEDIDO' | 'TIENDA' | 'HITO' | 'PAGO' | 'REEMBOLSO' | 'MEDIACION';
  titulo: string;
  detalle: string | null;
  estadoAnterior: string | null;
  estadoNuevo: string | null;
  actor: string;
  actorDetalle: string | null;
  monto: number | null;
  /** Deducido de las fechas del pedido (anterior al registro de historial). */
  reconstruido: boolean;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  receipt?: string;
  receiptUrl?: string;
  receiptType?: string;
}

export type PartnerWithdrawalStatus = 'PENDIENTE' | 'PAGADO';

export interface Withdrawal {
  id: string;
  type: 'partner';
  period: string;
  date: string;
  beneficiary: string;
  reason: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  // BO-SOCIOS-001: codigo legible (ej. "J-1"), estado de la solicitud y snapshot
  // bancario usado en la nomina BCI.
  codigoRetiro?: string | null;
  // BCI-NOMINA-002 (replicado para socios): alias fijo ("Jsazo", "Echoque") y si es la
  // primera solicitud sin pagar de ese socio; determinan la columna "Cuenta Destino
  // inscrita como" del Excel BCI.
  alias?: string | null;
  primeraSolicitud?: boolean;
  estado?: PartnerWithdrawalStatus;
  fechaPago?: string | null;
  rut?: string | null;
  banco?: string | null;
  bankCode?: number | null;
  tipoCuenta?: string | null;
  numeroCuenta?: string | null;
  titular?: string | null;
  email?: string | null;
  documentoLiquidacionNombre?: string | null;
  documentoLiquidacionTipo?: string | null;
  documentoLiquidacionRut?: string | null;
  documentoLiquidacionRazonSocial?: string | null;
  documentoLiquidacionEmail?: string | null;
  documentoLiquidacionDetalle?: string | null;
  documentoLiquidacionIva?: number | null;
  documentoLiquidacionCompleto?: boolean;
}

/** BO-SOCIOS-001: datos bancarios de un socio, para pagarle sus retiros por BCI. */
export interface Socio {
  id: number;
  nombre: string;
  rut?: string | null;
  banco?: string | null;
  bankCode?: number | null;
  tipoCuenta?: string | null;
  numeroCuenta?: string | null;
  titular?: string | null;
  email?: string | null;
  tieneDatosBancarios: boolean;
}

/** SEC-BACKEND-147: lo que el servidor deja retirar a cada socio (historial completo). */
export interface SaldoSocio {
  nombre: string;
  parte: number;
  retirado: number;
  saldo: number;
}

export interface SocioRequest {
  rut: string;
  banco: string;
  bankCode: number | null;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  email: string;
}

export interface AdministrationBootstrapResponse {
  orders: Order[];
  expenses: Expense[];
  withdrawals: Withdrawal[];
  imports: ImportRecord[];
  activityLogs: ActivityLog[];
  statusHistory: Record<string, StatusHistoryItem[]>;
  orderNotes: Record<string, OrderNote[]>;
  settlementStatuses: Record<string, SettlementStatus>;
  issuedDocuments: Record<string, IssuedDocument>;
  filters: DateFilters;
  pagination: Record<'pedidos' | 'liquidaciones' | 'gastos' | 'retiros', { page: number; pageSize: number }>;
  workspace: {
    module: string;
    status: string;
    views: string[];
    persistenceMode: string;
  };
}

export interface AdministrationWorkspaceResponse {
  module: string;
  status: string;
  views: string[];
  persistenceMode: string;
}

export interface Settlement {
  id: string;
  date: string;
  seller: string;
  sellerFounder?: boolean;
  sellerTaxId?: string;
  sellerLegalName?: string;
  sellerEmail?: string;
  orderId: string;
  saleTotal: number;
  descuento?: number;
  saleDetail: Record<string, number>;
  saleTooltip?: string;
  commission: number;
  serviceCommission: number;
  serviceCommissionRate: number;
  serviceCommissionIva: number;
  gatewayFeeSeller: number;
  gatewayFeeRepuestop: number;
  gatewayTooltip?: string;
  netSettlement: number;
  sellerPayout: number;
  liquidationStatus: LiquidationStatus;
  paidAmount: number;
  status: SettlementStatus;
  /** Ids reales de la fila (pedido y tienda), para cruzarla con los retiros pagados. */
  pedidoId?: number;
  proveedorId?: number | null;
  /** 13-oct: reembolso por mediación ya descontado de `saleTotal`, y saldo en contra si llegó después del pago. */
  montoReembolsado: number;
  saldoEnContra: number;
  saldoEnContraEstado: string | null;
}

export interface ImportRecord {
  id: string;
  fileName: string;
  importedAt: string;
  processed: number;
  imported: number;
  updated: number;
  errors: number;
  status: string;
}

export interface ActivityLog {
  id: string;
  iconName: string;
  title: string;
  description: string;
  time: string;
}

export interface StatusHistoryItem {
  from: string;
  to: string;
  changedAt: string;
  actor: string;
  source: string;
  note: string;
}

export interface OrderNote {
  id: string;
  type: string;
  text: string;
  createdAt: string;
  author: string;
}

export interface IssuedDocument {
  type: string;
  rut: string;
  name: string;
  email: string;
  detail: string;
  ivaLiquidado?: string;
  /** Cuando se registro en el backoffice. */
  sentAt: string;
  /** Folio del DTE segun el SII. Solo documentos de tienda; el de un socio no es DTE. */
  folio?: string;
  /** Fecha de emision del DTE, "YYYY-MM-DD". */
  issuedAt?: string;
  pdfName?: string;
  pdfUrl?: string;
}

export interface DateFilter {
  query: string;
  start: string;
  end: string;
}

export type DateFilters = Record<AdminView, DateFilter>;

export type SelectedRows = Record<'pedidos' | 'liquidaciones' | 'gastos', Set<string>>;

export interface RetiroAdminResponse {
  retiroId: number;
  nombreTienda: string;
  sellerFounder?: boolean;
  rut: string;
  razonSocial: string;
  /** A quién se factura la comisión: la tienda. `rut` y `razonSocial` son del titular de la cuenta bancaria. */
  receptorRut?: string | null;
  receptorRazonSocial?: string | null;
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  codigoRetiro?: string | null;
  // BCI-NOMINA-001: campos para completar la nomina "Pago en Linea" de BCI.
  // Columna K ("Mensaje Destinatario"): por defecto es "Pago retiro <codigo>" (solo si
  // hay email); un retiro de socio la sobreescribe con "Anticipo de Dividendos <socio>".
  mensajeDestinatario?: string | null;
  idExterno?: string | null;
  primeraSolicitud?: boolean;
  bankCode?: number | null;
  bankAccountHolderName?: string | null;
  bankAccountRutNumero?: string | null;
  bankAccountRutDv?: string | null;
  bankAccountRegistrationType?: string | null;
  bankAccountAliasValue?: string | null;
  bankAccountNotificationEmail?: string | null;
  monto: number;
  email: string;
  fecha: string;
  estado: string;
  /** Solo con estado RECHAZADO: por que reboto el deposito, cuando y quien lo marco. */
  motivoRechazo?: string | null;
  rechazadoAt?: string | null;
  rechazadoPor?: string | null;
  fechaEfectiva: string;
  /** Trazabilidad del pago (13-oct): cuando, quien, por que via y con que operacion del banco. */
  pagadoAt?: string | null;
  pagadoPor?: string | null;
  modalidadPago?: ModalidadPago | null;
  referenciaTransferencia?: string | null;
  bankAccountUpdatedAt?: string | null;
  // H59 fase 4: la tienda esta suspendida y sus fondos retenidos (temporal, reserva de cierre o
  // fraude). El backend rechaza pagarlos y la nomina los deja fuera.
  proveedorId?: number;
  fondosRetenidos?: boolean;
  motivoRetencion?: string | null;
  documentoLiquidacionNombre?: string;
  documentoLiquidacionTipo?: string;
  documentoLiquidacionRut?: string;
  documentoLiquidacionRazonSocial?: string;
  documentoLiquidacionEmail?: string;
  documentoLiquidacionDetalle?: string;
  documentoLiquidacionIva?: number;
  /** Folio y fecha de emision del DTE segun el SII: concilian con el Registro de Compras y Ventas. */
  documentoLiquidacionFolio?: string | null;
  /** "YYYY-MM-DD". Define el periodo tributario del documento en el F29. */
  documentoLiquidacionFechaEmision?: string | null;
  /** Cuando se registro en el backoffice; no es la fecha tributaria. */
  documentoLiquidacionRegistradoAt?: string | null;
  documentoLiquidacionCompleto?: boolean;
}

/**
 * Ficha de transferencia de un retiro (13-oct): lo que el operador copia en BCI para pagarlo a
 * mano, mas el contexto que evita errores (primera vez, alias con el que buscar al destinatario,
 * datos cambiados desde el ultimo pago). La arma el servidor; aqui solo se muestra.
 */
export interface DatosTransferencia {
  retiroId: number;
  codigoRetiro: string;
  nombreTienda: string;
  estado: string;
  idExterno: string;
  aliasSugerido: string;
  banco: string | null;
  bankCode: number | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  rutTitular: string | null;
  titular: string | null;
  emailAviso: string | null;
  bancoRequiereAlias: boolean;
  inscritaComo: string | null;
  aliasInscrito: string | null;
  bankAccountUpdatedAt: string | null;
  monto: number;
  /** Pesos sin puntos ni simbolo, listo para pegar en el banco. */
  montoEntero: string;
  glosa: string;
  vecesPagado: number;
  primeraTransferencia: boolean;
  ultimoPagoAt: string | null;
  ultimoPagoEstado: string | null;
  ultimoPagoModalidad: ModalidadPago | null;
  documentoCompleto: boolean;
  /** Banco, tipo y numero de cuenta, RUT y titular registrados: sin eso no hay a donde transferir. */
  datosBancariosCompletos: boolean;
  fondosRetenidos: boolean;
  motivoRetencion: string | null;
  advertencias: string[];
}

/** BCI-NOMINA-001: "Cuenta de Cargo" (cuenta de RepuesTop) usada en la nomina de pago BCI. */
export interface ConfiguracionPagos {
  cuentaCargoBci: string | null;
}

export interface RetiroPedidoItem {
  pedidoId: number;
  /** Codigo de venta interno de la tienda (RTP-1-PED-000017). O72: ya no se muestra. */
  codigoExterno?: string;
  /** O72 (pruebas de lanzamiento, 25-sep): numero publico del pedido como lo ve esa tienda ("4827 1936 00"). */
  numeroPedido?: string;
  nombrePedido: string;
  fecha: string;
  cantidadVendida: number;
  valor: number;
  /** Fila que no es una venta: REEMBOLSO_POSTERIOR (cargo descontado) o PAGADO_ANTES_DEL_REEMBOLSO (ajuste del retiro de origen). */
  tipoCargo?: string | null;
  montoReembolsoMediacion?: number | null;
}

export interface RetiroDetalleResponse {
  retiroId: number;
  fechaSolicitud: string;
  cantidadPedidos: number;
  montoTotal: number;
  estado: string;
  fechaEfectiva: string;
  pedidos: RetiroPedidoItem[];
}

/**
 * 13-oct: NOMINA es el Excel subido a BCI (un PAG por nomina procesada); TRANSFERENCIA son los
 * pagos manuales 1:1 en la banca en linea (un PAG por dia que agrupa todas las del dia).
 */
export type ModalidadPago = 'NOMINA' | 'TRANSFERENCIA';

export interface PagoProveedorResponse {
  pagoId: number;
  montoTotal: number;
  estado: string;
  fechaPago: string;
  modalidad?: ModalidadPago | null;
  /** Dia (Chile, "YYYY-MM-DD") de los pagos del PAG. */
  fechaPagoDia?: string | null;
  periodoInicio?: string;
  periodoFin?: string;
  retiros: RetiroAdminResponse[];
  retirosSocios: Withdrawal[];
}

/** Una compra de Monedas (activación de agenda), como la muestra el tab Monedas. */
export interface AdvertisingOrder {
  id: number;
  codigo: string;
  fecha: string;
  usuarioId: number | null;
  comprador: string | null;
  correo: string | null;
  pack: string | null;
  cantidadFichas: number;
  montoPagado: number;
  comisionPasarela: number;
  /** Ganancia: venta sin IVA menos Flow sin IVA (14-oct: la comisión de Flow la asume RepuesTop). */
  montoNeto: number;
  /** O16: IVA débito de la venta de fichas. */
  ivaVenta?: number;
  /** O16: IVA de la comisión de Flow, crédito fiscal. */
  ivaPasarela?: number;
  metodoPago: string | null;
  referenciaPago: string | null;
  estado: string;
  /** Documento tributario que RepuesTop debe emitir por esta recarga. */
  documentoCargado: boolean;
  /**
   * Si hay un PDF que se pueda abrir. Distinto de `documentoCargado`, que ademas exige el RUT:
   * una boleta a alguien sin giro no lo lleva y aun asi el documento existe y se puede ver.
   */
  documentoDescargable: boolean;
  documentoTipo: string | null;
  documentoFolio: string | null;
  /** Fecha de emision del DTE segun el SII, "YYYY-MM-DD". */
  documentoFechaEmision?: string | null;
  documentoSubidoAt: string | null;
}

/** Compras de Monedas más las métricas de las tarjetas superiores. */
export interface AdvertisingOrdersResponse {
  compras: AdvertisingOrder[];
  cantidadPedidos: number;
  montoAcumulado: number;
  gananciaAcumulada: number;
  comisionPasarelaAcumulada: number;
  fichasVendidas: number;
}

/** Un cobro de implementación, inscripción o mensualidad de una tienda, un taller o el Garage de una persona, con su IVA y el costo de Flow (I7 e I16). */
export interface IngresoPlan {
  id: number;
  codigo: string;
  fecha: string;
  /** Nulo en los cobros de talleres. */
  proveedorId?: number | null;
  tienda?: string | null;
  /** Los tres últimos son del Garage y de las automotoras. */
  concepto: 'IMPLEMENTACION' | 'INSCRIPCION' | 'MENSUALIDAD' | 'ACTIVACION' | 'RENOVACION' | 'DIFERENCIA';
  perfil?: 'TIENDA' | 'TALLER' | 'GARAGE' | 'AUTOMOTORA';
  montoPagado: number;
  comisionPasarela: number;
  ivaVenta: number;
  ivaPasarela: number;
  montoNeto: number;
  /** Flow aún no informó su costo: la ganancia podría estar sobreestimada hasta que llegue. */
  costoFlowPendiente: boolean;
  documentoCargado: boolean;
  documentoTipo?: string | null;
  documentoFolio?: string | null;
}

export type CashIncomeType = 'pedido' | 'publicidad' | 'plan';

export interface CashIncomeEntry {
  id: string;
  type: CashIncomeType;
  date: string;
  concept: string;
  buyer: string;
  sellerOrPack: string;
  sellerFounder?: boolean;
  totalSale: number;
  commissionOrDeduction: string;
  commissionAmount: number;
  netProfit: number;
  cashAmount: number;
  orderId?: string;
  originalOrder?: Order;
  originalSettlement?: Settlement;
  originalAdvertising?: AdvertisingOrder;
  originalPlan?: IngresoPlan;
}

export interface PartnerIncomeEntry {
  id: string;
  type: 'pedido' | 'publicidad' | 'plan';
  date: string;
  concept: string;
  sellerOrPack: string;
  sellerFounder?: boolean;
  commissionLabel: string;
  gatewayFee: number;
  iva: number;
  netProfit: number;
  partnerShare: number;
  originalSettlement?: Settlement;
  originalAdvertising?: AdvertisingOrder;
  originalPlan?: IngresoPlan;
}


