import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { formatRut, validateRut } from '@/utils/rut';
import { formatOrderNumber, orderNumberSearchText } from '@/utils/orderNumber';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import * as administrationApi from '@/api/administration';
import apiClient, { mensajeDeError } from '@/api/client';
import { useBancosBci, useTipoCuentaOptions } from '@/hooks/useRemoteConfig';
import { ORDER_STATUS_OPTIONS, TODAY, etiquetaSocio, WITHDRAWAL_REASON_ACCUMULATED, WITHDRAWAL_REASON_MONTHLY } from '../constants';
import { initialExpenses, initialFilters, initialImports, initialOrders, initialSelectedRows, initialStatusHistory, initialWithdrawals } from '../data';
import type { AdminView, AdvertisingOrder, IngresoPlan, CashIncomeEntry, PartnerIncomeEntry, DateFilter, Expense, ImportRecord, IssuedDocument, Order, OrderStatus, SelectedRows, Settlement, SettlementStatus, LiquidationStatus, PagoProveedorResponse, RetiroAdminResponse, RetiroDetalleResponse, SaldoSocio, Socio, StatusHistoryItem, Withdrawal } from '../types';
import { createId, csvCell, downloadFile, formatDate, formatDateTime, formatDateTimeLocal, chileDay, formatMonthName, formatMoney, getExpenseTotal, getMonthRange, getPartnerBalances, getSettlements, isWithinRange, normalizeCsvDate, normalizeHeader, normalizeText, orderDate, parseCsv, validateReceipt } from '../utils';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useDesglose } from '../desglose/DesgloseModal';
import { desgloseGrupo } from '../desglose/desglose';
import { useAuth } from '@/context/AuthContext';
import { Role } from '@/types/auth';
import { buildCashEntries, conceptoDelPlan, pagadorDelPlan, summarizeCash } from '../cash';
import { buildAdminInsights } from '../admin.insights';
import { getBoletasPendientes } from '@/api/pedidosCuenta';
import { SelectableView, PageView, PartnerTab, CajaExpenseTab, CajaSourceFilter, PedidosTab, pedidosTabDe, PaginationState, LiquidationSellerGroup, ExpenseDraft, OrderDraft, DocumentDraft, todayChile, RegisteredDocumentPreview, PaidDocumentPreview, isIssuedDocumentComplete, getOrderCriticality, WithdrawalDraft, SocioBancoDraft, paginationDefaults, emptyExpenseDraft, getPage, selectMetricRows, getLiquidationPeriod, getPaymentPeriod } from './compartido';

/** Estado, consultas y cálculos de Administración Contable. Lo comparten todas sus vistas (ver FinanzasContext). */
export function useAdminFinanzas() {
  const abrirDesglose = useDesglose();
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  // 20-oct: bancos y tipos de cuenta salen del Mantenedor común (listas BANCO y
  // TIPO_CUENTA_BANCARIA) con la nómina local como fallback; misma forma que las constantes de antes.
  const bancosBci = useBancosBci();
  const tipoCuentaOptions = useTipoCuentaOptions();
  const orderImportRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedRef = useRef(false);

  const pathSegments = location.pathname.split('/');
  const lastSegment = pathSegments[pathSegments.length - 1] ?? '';
  const activeView: AdminView = (['resumen', 'pedidos', 'liquidaciones', 'gastos', 'retiros'].includes(lastSegment) ? lastSegment : 'resumen') as AdminView;
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('');
  const [updatedAtOrder, setUpdatedAtOrder] = useState<'asc' | 'desc'>('asc');
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>(initialWithdrawals);
  const [, setImports] = useState<ImportRecord[]>(initialImports);
  const [filters, setFilters] = useState(initialFilters);
  const [pagination, setPagination] = useState<Record<PageView, PaginationState>>(paginationDefaults);
  const [selectedRows, setSelectedRows] = useState<SelectedRows>(initialSelectedRows);
  const [statusHistory, setStatusHistory] = useState<Record<string, StatusHistoryItem[]>>(initialStatusHistory);
  const [settlementStatuses, setSettlementStatuses] = useState<Record<string, SettlementStatus>>({});
  const [liquidationTab, setLiquidationTab] = useState<LiquidationStatus>('PENDIENTE_LIQUIDACION');
  /** Tab del menú Pedidos: ventas de repuestos o compras de Monedas (activación de agenda). */
  const [searchParams] = useSearchParams();
  /** Tab del menú Pedidos: ventas de repuestos o compras de Monedas (activación de agenda). */
  const [ordersTab, setOrdersTab] = useState<PedidosTab>(() => pedidosTabDe(searchParams.get('tab')) ?? 'pedidos');
  /** Popup «Boletas pendientes»: todo lo que se le debe facturar a cada perfil, planes y Tiendita juntos. */
  const [boletasOpen, setBoletasOpen] = useState(() => searchParams.get('boletas') === '1');
  /** Tab del menú Caja y gastos: 'caja' o 'gastos'. */
  const [cajaExpenseTab, setCajaExpenseTab] = useState<CajaExpenseTab>('caja');
  const [cajaSourceFilter, setCajaSourceFilter] = useState<CajaSourceFilter>('todos');
  const [cajaQuery, setCajaQuery] = useState('');

  /** Filtro de criticidad de Pedidos (?criticidad=critical|warning), para aterrizar desde el Resumen. */
  const [criticalityFilter, setCriticalityFilter] = useState<'critical' | 'warning' | ''>('');

  // Enlaces profundos desde el Resumen: ?tab=publicidad|pedidos|gastos|caja, ?boletas=1, ?estado=<estado de
  // pedido>, ?criticidad=critical|warning, ?q=<numero de pedido> (desde Notas de credito, 9-oct).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const pedidosTab = pedidosTabDe(tabParam);
    if (pedidosTab) {
      setOrdersTab(pedidosTab);
    } else if (tabParam === 'gastos' || tabParam === 'caja') {
      setCajaExpenseTab(tabParam);
    }
    if (searchParams.get('boletas') === '1') setBoletasOpen(true);
    const estadoParam = searchParams.get('estado');
    if (estadoParam && (ORDER_STATUS_OPTIONS as readonly string[]).includes(estadoParam)) setSelectedStatusFilter(estadoParam);
    const criticidadParam = searchParams.get('criticidad');
    if (criticidadParam === 'critical' || criticidadParam === 'warning') setCriticalityFilter(criticidadParam);
    const pedidoParam = searchParams.get('q');
    // Un pedido puntual: sin el filtro del mes, que lo dejaria fuera si es de otro periodo.
    if (pedidoParam) updateFilter('pedidos', { query: pedidoParam, start: '', end: '' });
  }, [searchParams]);
  const [docRecargaDraft, setDocRecargaDraft] = useState<{
    compraId: number; codigo: string; comprador: string; tipo: string; folio: string;
    /** Fecha de emision del DTE, "YYYY-MM-DD": define el mes del F29. */
    fechaEmision: string;
    rut: string; razonSocial: string; archivo: File | null; yaCargado: boolean;
    // Lo que hay que tipear en el Portal MIPYME, para no ir a buscarlo a otra pantalla.
    email: string; giro: string; direccion: string; detalle: string;
    neto: number; iva: number; total: number;
    /** Lo que el comprador pidio al recargar. Null si no eligio. */
    solicitado: string | null;
  } | null>(null);
  const [docRecargaBusy, setDocRecargaBusy] = useState(false);
  const [docRecargaError, setDocRecargaError] = useState('');
  const [selectedAdvertisingOrder, setSelectedAdvertisingOrder] = useState<AdvertisingOrder | null>(null);
  const [partnerTab, setPartnerTab] = useState<PartnerTab>('ingresos');
  const [partnerIncomeFilter, setPartnerIncomeFilter] = useState<'todos' | 'pedidos' | 'publicidad' | 'planes'>('todos');
  const [selectedLiquidationSeller, setSelectedLiquidationSeller] = useState<LiquidationSellerGroup | null>(null);
  const [selectedPaidPeriod, setSelectedPaidPeriod] = useState<string>('');
  const [selectedPaidPayment, setSelectedPaidPayment] = useState<PagoProveedorResponse | null>(null);
  const [paidDocumentsPayment, setPaidDocumentsPayment] = useState<PagoProveedorResponse | null>(null);
  const [paidDetailQuery, setPaidDetailQuery] = useState('');
  const [paidDetailSeller, setPaidDetailSeller] = useState('');
  const [issuedDocuments, setIssuedDocuments] = useState<Record<string, IssuedDocument>>({});
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft | null>(null);
  const [orderDraft, setOrderDraft] = useState<OrderDraft | null>(null);
  const [withdrawalDraft, setWithdrawalDraft] = useState<WithdrawalDraft | null>(null);
  const [withdrawalError, setWithdrawalError] = useState('');
  const [socioBancoDraft, setSocioBancoDraft] = useState<SocioBancoDraft | null>(null);
  const [socioBancoError, setSocioBancoError] = useState('');

  const [documentDraft, setDocumentDraft] = useState<DocumentDraft | null>(null);
  const [registeredDocumentPreview, setRegisteredDocumentPreview] = useState<RegisteredDocumentPreview | null>(null);
  // 13-oct: la boleta/factura de una tienda usa el mismo modal que Pago a proveedores.
  const [docRetiroTienda, setDocRetiroTienda] = useState<{ retiro: RetiroAdminResponse; editing: boolean } | null>(null);
  /** Mes ("YYYY-MM") del export de documentos emitidos, para cuadrar el F29. */
  const [issuedDocumentsMonth, setIssuedDocumentsMonth] = useState(() => todayChile().slice(0, 7));
  const [issuedDocumentsBusy, setIssuedDocumentsBusy] = useState(false);
  const [paidDocumentPreview, setPaidDocumentPreview] = useState<PaidDocumentPreview | null>(null);
  const [receiptExpense, setReceiptExpense] = useState<Expense | null>(null);
  /**
   * El backend devuelve `receiptUrl` relativa a si mismo (/api/v1/administration/expenses/{id}/receipt)
   * y la ruta exige el token. Pegarla tal cual en un <iframe src> apuntaba al host del backoffice
   * (404 con la API en otro origen) y ademas una navegacion no lleva el Bearer. Se descarga con
   * apiClient y se muestra como blob, igual que el documento de liquidacion.
   */
  const [receiptObjectUrl, setReceiptObjectUrl] = useState<string | null>(null);
  const [receiptLoadError, setReceiptLoadError] = useState(false);
  useEffect(() => {
    const raw = receiptExpense?.receiptUrl;
    setReceiptLoadError(false);
    if (!raw) { setReceiptObjectUrl(null); return undefined; }
    if (/^(blob|data):/i.test(raw)) { setReceiptObjectUrl(raw); return undefined; }

    let cancelled = false;
    let objectUrl: string | null = null;
    setReceiptObjectUrl(null);
    // apiClient ya lleva el prefijo /api/v1: se le quita el origen y ese prefijo si vienen.
    const path = raw.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/?api\/v1/i, '');
    apiClient.get<Blob>(path, { responseType: 'blob' })
      .then((response) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(response.data);
        setReceiptObjectUrl(objectUrl);
      })
      .catch(() => { if (!cancelled) setReceiptLoadError(true); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [receiptExpense]);
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedDetailOrder, setSelectedDetailOrder] = useState<Order | null>(null);
  const [selectedDetailSettlement, setSelectedDetailSettlement] = useState<Settlement | null>(null);
  const [selectedHistoryOrderId, setSelectedHistoryOrderId] = useState<string | null>(null);
  const [selectedOrderCriticality, setSelectedOrderCriticality] = useState<Order | null>(null);
  const [backendWorkspace, setBackendWorkspace] = useState<{ module: string; status: string; views: string[]; persistenceMode: string } | null>(null);

  const { data: bootstrap, isLoading: bootstrapLoading, isError: bootstrapError, error: bootstrapErrorDetail, refetch: refetchBootstrap } = useQuery({
    queryKey: ['administration-bootstrap'],
    queryFn: administrationApi.getBootstrap,
  });
  const { data: adminWithdrawals = [], isLoading: withdrawalsLoading, isError: withdrawalsError, error: withdrawalsErrorDetail, refetch: refetchWithdrawals } = useQuery<RetiroAdminResponse[]>({
    queryKey: ['admin-withdrawals'],
    queryFn: administrationApi.getWithdrawals,
  });
  const { data: paidPayments = [], isError: paymentsError, refetch: refetchPayments } = useQuery({ queryKey: ['withdrawal-payments'], queryFn: administrationApi.getWithdrawalPayments });
  // Compras de Monedas (activación de agenda): ya no tienen tab en Pedidos, pero siguen entrando a Caja y a socios.
  const {
    data: advertising,
    isError: advertisingError,
    refetch: refetchAdvertising,
  } = useQuery({
    queryKey: ['advertising-orders'],
    queryFn: administrationApi.getAdvertisingOrders,
  });
  // Perfiles con compras sin boleta (planes y Tiendita): el número del acceso rápido y del Resumen.
  const { data: boletasPendientes, isLoading: boletasLoading, isError: boletasError, error: boletasErrorDetail, refetch: refetchBoletas } = useQuery({
    queryKey: ['boletas-pendientes'],
    queryFn: getBoletasPendientes,
    enabled: activeView === 'pedidos' || activeView === 'resumen',
  });

  // Implementación y mensualidad de los planes de las tiendas (I7): entran a Caja y a socios igual que las Monedas.
  const { data: ingresosPlanes = [], isError: planesError, refetch: refetchPlanes } = useQuery<IngresoPlan[]>({
    queryKey: ['ingresos-planes'],
    queryFn: administrationApi.getIngresosPlanes,
  });
  const { data: socios = [], isError: sociosError, refetch: refetchSocios } = useQuery<Socio[]>({
    queryKey: ['administration-socios'],
    queryFn: administrationApi.getSocios,
  });
  // SEC-BACKEND-147: quienes se reparten el 30% y el tope de cada uno los calcula el servidor.
  const { data: saldosSocios = [], isError: saldosSociosError, refetch: refetchSaldosSocios } = useQuery<SaldoSocio[]>({
    queryKey: ['administration-socios-saldos'],
    queryFn: administrationApi.getSaldosSocios,
    enabled: activeView === 'retiros',
  });
  const nombresSocios = saldosSocios.map((socio) => socio.nombre);

  /**
   * Un fallo de carga tiene que verse como fallo. Antes estas consultas no miraban `isError`,
   * asi que un 403 o un 500 dejaba la pantalla en "sin datos", igual que si no hubiera nada que
   * mostrar: el operador no tenia forma de distinguir una caja vacia de una caja que no cargo.
   */
  const queryErrors: Array<{ label: string; retry: () => unknown }> = [];
  if (bootstrapError) queryErrors.push({ label: 'pedidos, liquidaciones y gastos', retry: refetchBootstrap });
  if (withdrawalsError) queryErrors.push({ label: 'retiros de vendedores', retry: refetchWithdrawals });
  if (paymentsError) queryErrors.push({ label: 'pagos realizados', retry: refetchPayments });
  if (sociosError) queryErrors.push({ label: 'socios', retry: refetchSocios });
  if (saldosSociosError) queryErrors.push({ label: 'saldos de los socios', retry: refetchSaldosSocios });
  if (advertisingError) queryErrors.push({ label: 'compras de Monedas', retry: refetchAdvertising });
  if (planesError) queryErrors.push({ label: 'ingresos por planes de tiendas', retry: refetchPlanes });
  const { data: paidPaymentDetails = [] } = useQuery<RetiroDetalleResponse[]>({
    queryKey: ['withdrawal-payment-details', selectedPaidPayment?.pagoId],
    queryFn: () => Promise.all((selectedPaidPayment?.retiros ?? []).map((retiro) => administrationApi.getWithdrawalDetails(retiro.retiroId))),
    enabled: Boolean(selectedPaidPayment),
  });

  const settlements = useMemo(() => getSettlements(orders, settlementStatuses), [orders, settlementStatuses]);

  useEffect(() => {
    if (!bootstrap || hydratedRef.current) return;
    hydratedRef.current = true;
    setOrders(bootstrap.orders);
    setExpenses(bootstrap.expenses);
    setWithdrawals(bootstrap.withdrawals);
    // El rango del Resumen lo decide el cliente (mes actual): el backend aun manda "hoy".
    setFilters({ ...bootstrap.filters, resumen: initialFilters.resumen });
    setPagination((current) => ({ ...current, ...bootstrap.pagination }));
    setStatusHistory(bootstrap.statusHistory);
    setSettlementStatuses(bootstrap.settlementStatuses);
    setIssuedDocuments(bootstrap.issuedDocuments);
    setImports(bootstrap.imports);
    setBackendWorkspace(bootstrap.workspace);
  }, [bootstrap]);

  const filteredOrders = useMemo(() => {
    const filter = filters.pedidos;
    const query = normalizeText(filter.query);
    return orders.filter((order) => {
      // Los pedidos finalizados pasan a liquidaciones: no requieren gestión ni alerta en esta vista.
      // Salvo que se busque ese numero exacto (enlace desde Notas de credito).
      if (order.status === 'Finalizado' && String(order.id).replace(/\D/g, '') !== filter.query.replace(/\D/g, '')) return false;
      const matchesDate = isWithinRange(orderDate(order), filter.start, filter.end);
      // O72: el numero publico se busca con o sin espacios.
      const matchesQuery = !query || [orderNumberSearchText(order.id), order.buyer, order.seller, order.product].some((value) => normalizeText(value).includes(query));
      const matchesStatus = !selectedStatusFilter || order.status === selectedStatusFilter;
      const matchesCriticality = !criticalityFilter || (() => {
        const level = getOrderCriticality(order).level;
        return criticalityFilter === 'critical' ? level === 'critical' : level === 'critical' || level === 'warning';
      })();
      return matchesDate && matchesQuery && matchesStatus && matchesCriticality;
    }).sort((first, second) => {
      const firstUpdatedAt = Date.parse(first.updatedAt);
      const secondUpdatedAt = Date.parse(second.updatedAt);
      const firstTime = Number.isNaN(firstUpdatedAt) ? 0 : firstUpdatedAt;
      const secondTime = Number.isNaN(secondUpdatedAt) ? 0 : secondUpdatedAt;
      return updatedAtOrder === 'asc' ? firstTime - secondTime : secondTime - firstTime;
    });
  }, [filters.pedidos, orders, selectedStatusFilter, criticalityFilter, updatedAtOrder]);

  const summaryOrders = useMemo(
    () => orders.filter((order) => isWithinRange(orderDate(order), filters.resumen.start, filters.resumen.end)),
    [filters.resumen, orders],
  );

  const filteredSettlements = useMemo(() => {
    const filter = filters.liquidaciones;
    const query = normalizeText(filter.query);
    return settlements.filter((settlement) => {
      const matchesDate = isWithinRange(settlement.date, filter.start, filter.end);
      const matchesQuery = !query || [settlement.id, settlement.seller, orderNumberSearchText(settlement.orderId)].some((value) => normalizeText(value).includes(query));
      return matchesDate && matchesQuery && settlement.liquidationStatus === liquidationTab;
    });
  }, [filters.liquidaciones, liquidationTab, settlements]);

  const filteredExpenses = useMemo(() => {
    const filter = filters.gastos;
    const query = normalizeText(filter.query);
    return expenses.filter((expense) => {
      const matchesDate = isWithinRange(expense.date, filter.start, filter.end);
      const matchesQuery = !query || [expense.category, expense.description, expense.receipt, formatMoney(expense.amount)].some((value) => normalizeText(value).includes(query));
      return matchesDate && matchesQuery;
    });
  }, [expenses, filters.gastos]);

  /**
   * Convergencia total de ingresos (pedidos y publicidad):
   * - Pedidos: ganancia neta (comisión de servicio sin IVA ni pasarela: 7% estándar, 0% fundador en
   *   marcha blanca; la tasa la manda el servidor por venta) -> 70% a caja.
   * - Publicidad: venta sin IVA menos la comisión de Flow sin IVA (14-oct, decisión del usuario: la
   *   comisión de la pasarela la asume RepuesTop) -> 70% a caja. Lo calcula el backend (montoNeto).
   */
  /** Ingresos del periodo de Caja (pedidos finalizados + compras de Monedas), con cash.ts. */
  const cajaEntriesAll = useMemo<CashIncomeEntry[]>(
    () => buildCashEntries(settlements, advertising?.compras ?? [], orders, filters.gastos.start, filters.gastos.end, ingresosPlanes),
    [settlements, advertising?.compras, orders, filters.gastos.start, filters.gastos.end, ingresosPlanes],
  );

  /** Métricas de las 3 tarjetas superiores de la vista Caja. */
  const cajaMetrics = useMemo(() => summarizeCash(cajaEntriesAll), [cajaEntriesAll]);

  async function guardarDocumentoRecarga() {
    if (!docRecargaDraft || docRecargaBusy) return;
    if (!docRecargaDraft.archivo) {
      setDocRecargaError('Adjunta el PDF del documento emitido.');
      return;
    }
    // Sin folio ni fecha el documento no se concilia con el Registro de Compras y Ventas del SII.
    if (!docRecargaDraft.folio.trim() || !docRecargaDraft.fechaEmision) {
      setDocRecargaError('Ingresa el folio y la fecha de emisión que asignó el SII.');
      return;
    }
    setDocRecargaBusy(true);
    setDocRecargaError('');
    try {
      const form = new FormData();
      form.append('archivo', docRecargaDraft.archivo);
      form.append('tipo', docRecargaDraft.tipo);
      if (docRecargaDraft.folio.trim()) form.append('folio', docRecargaDraft.folio.trim());
      form.append('fechaEmision', docRecargaDraft.fechaEmision);
      if (docRecargaDraft.rut.trim()) form.append('rut', docRecargaDraft.rut.trim());
      if (docRecargaDraft.razonSocial.trim()) form.append('razonSocial', docRecargaDraft.razonSocial.trim());
      await administrationApi.registrarDocumentoRecarga(docRecargaDraft.compraId, form);
      await refetchAdvertising();
      setDocRecargaDraft(null);
    } catch (error) {
      setDocRecargaError(
        isAxiosError(error) && error.response?.data?.message
          ? String(error.response.data.message)
          : 'No se pudo registrar el documento.');
    } finally {
      setDocRecargaBusy(false);
    }
  }

  async function verDocumentoRecarga(compraId: number) {
    try {
      const url = await administrationApi.getDocumentoRecargaUrl(compraId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      window.alert('No se pudo abrir el documento.');
    }
  }

  /** Entradas filtradas por el filtro de 3 botones (Todos, Pedidos, Publicidad) y buscador. */
  const filteredCajaEntries = useMemo(() => {
    let list = cajaEntriesAll;
    if (cajaSourceFilter === 'pedidos') {
      list = list.filter((e) => e.type === 'pedido');
    } else if (cajaSourceFilter === 'publicidad') {
      list = list.filter((e) => e.type === 'publicidad');
    } else if (cajaSourceFilter === 'planes') {
      list = list.filter((e) => e.type === 'plan');
    }

    const term = normalizeText(cajaQuery);
    if (!term) return list;

    return list.filter((item) =>
      [item.id, item.concept, item.buyer, item.sellerOrPack, item.commissionOrDeduction, formatMoney(item.totalSale), formatMoney(item.cashAmount)]
        .some((val) => normalizeText(val ?? '').includes(term))
    );
  }, [cajaEntriesAll, cajaQuery, cajaSourceFilter]);

  const activeWithdrawals = useMemo(
    () => adminWithdrawals.filter((withdrawal) => withdrawal.estado === 'SOLICITADO'),
    [adminWithdrawals],
  );

  function findActiveWithdrawalId(seller: string, rut?: string, email?: string): number | null {
    const normalizedRut = normalizeText(rut).replace(/[^0-9k]/g, '');
    const normalizedEmail = normalizeText(email);
    const normalizedSeller = normalizeText(seller);

    const withdrawal = (normalizedEmail
      ? activeWithdrawals.find((candidate) => normalizeText(candidate.email) === normalizedEmail)
      : undefined)
      ?? (normalizedRut
        ? activeWithdrawals.find((candidate) => normalizeText(candidate.rut).replace(/[^0-9k]/g, '') === normalizedRut)
        : undefined)
      ?? (normalizedSeller
        ? activeWithdrawals.find((candidate) => normalizeText(candidate.nombreTienda) === normalizedSeller)
        : undefined);

    return withdrawal?.retiroId ?? null;
  }

  const enLiquidationGroups = useMemo(() => {
    const groups = new Map<string, LiquidationSellerGroup>();
    filteredSettlements.forEach((settlement) => {
      const key = settlement.sellerEmail || settlement.sellerTaxId || settlement.seller;
      const current = groups.get(key) ?? {
        key,
        seller: settlement.seller,
        sellerFounder: settlement.sellerFounder,
        rut: settlement.sellerTaxId || 'Sin RUT',
        legalName: settlement.sellerLegalName || settlement.seller,
        email: settlement.sellerEmail || 'Sin correo',
        settlements: [],
        total: 0,
        iva: 0,
        retiroId: findActiveWithdrawalId(
          settlement.seller,
          settlement.sellerTaxId,
          settlement.sellerEmail,
        ),
        retiroMonto: null,
      };
      if (current.retiroMonto === null && current.retiroId !== null) {
        current.retiroMonto = activeWithdrawals.find((candidate) => candidate.retiroId === current.retiroId)?.monto ?? null;
      }
      current.settlements.push(settlement);
      current.total += settlement.sellerPayout;
      current.iva += settlement.serviceCommissionIva;
      groups.set(key, current);
    });
    return [...groups.values()];
  }, [activeWithdrawals, filteredSettlements]);
  const paidPeriods = useMemo(() => [...new Map(paidPayments.map((payment) => {
    const period = getPaymentPeriod(payment.fechaPago);
    const key = `${period.start}|${period.end}`;
    return [key, { key, ...period }];
  })).values()], [paidPayments]);
  const activePaidPeriod = selectedPaidPeriod || paidPeriods[0]?.key || '';
  const paidPaymentsForPeriod = useMemo(() => paidPayments.filter((payment) => {
    const period = getPaymentPeriod(payment.fechaPago);
    return `${period.start}|${period.end}` === activePaidPeriod;
  }), [activePaidPeriod, paidPayments]);
  const paidRetiros = useMemo(() => paidPaymentsForPeriod.flatMap((payment) => payment.retiros), [paidPaymentsForPeriod]);
  // 13-oct: antes "Ganancia neta" e "IVA" del tab Liquidado se sumaban sobre las ventas con FECHA
  // DE PEDIDO dentro de la semana del pago, que no son las ventas de esos retiros (un retiro junta
  // ventas de semanas anteriores). Ahora se cruzan los pedidos de cada retiro pagado con sus filas.
  const { data: paidPeriodRetiroDetails = [] } = useQuery<RetiroDetalleResponse[]>({
    queryKey: ['withdrawal-period-details', activePaidPeriod, paidRetiros.map((retiro) => retiro.retiroId).join(',')],
    queryFn: () => Promise.all(paidRetiros.map((retiro) => administrationApi.getWithdrawalDetails(retiro.retiroId))),
    enabled: liquidationTab === 'LIQUIDADO' && paidRetiros.length > 0,
    staleTime: 60_000,
  });
  const paidPeriodSettlements = useMemo(() => {
    const claves = new Set<string>();
    paidPeriodRetiroDetails.forEach((detalle, index) => {
      const proveedorId = paidRetiros[index]?.proveedorId;
      detalle.pedidos.forEach((pedido) => {
        if (pedido.tipoCargo) return;
        // Con la tienda del retiro se cruza por (pedido, tienda); si un backend antiguo no la manda, solo por pedido.
        claves.add(proveedorId != null ? `${pedido.pedidoId}|${proveedorId}` : `${pedido.pedidoId}|*`);
      });
    });
    if (claves.size === 0) return [];
    return settlements.filter((settlement) => settlement.pedidoId !== undefined
      && (claves.has(`${settlement.pedidoId}|${settlement.proveedorId ?? ''}`) || claves.has(`${settlement.pedidoId}|*`)));
  }, [paidPeriodRetiroDetails, paidRetiros, settlements]);

  const filteredWithdrawals = useMemo(
    () => withdrawals
      .filter((withdrawal) => withdrawal.type === 'partner' && isWithinRange(withdrawal.date, filters.retiros.start, filters.retiros.end))
      .sort((first, second) => second.date.localeCompare(first.date)),
    [filters.retiros, withdrawals],
  );

  /** Pedidos finalizados dentro del periodo de filtro de Retiros/Socios. */
  const periodPartnerSettlements = useMemo(() => {
    return settlements.filter((settlement) => isWithinRange(settlement.date, filters.retiros.start, filters.retiros.end));
  }, [filters.retiros.start, filters.retiros.end, settlements]);

  /** Compras de Monedas dentro del periodo de filtro de Retiros/Socios. */
  const periodPartnerAds = useMemo(() => {
    const rows = advertising?.compras ?? [];
    return rows.filter((row) => isWithinRange(chileDay(row.fecha), filters.retiros.start, filters.retiros.end));
  }, [advertising?.compras, filters.retiros.start, filters.retiros.end]);

  /** Cobros de planes de tiendas dentro del periodo de filtro de Retiros/Socios. */
  const periodPartnerPlans = useMemo(
    () => ingresosPlanes.filter((row) => isWithinRange(chileDay(row.fecha), filters.retiros.start, filters.retiros.end)),
    [ingresosPlanes, filters.retiros.start, filters.retiros.end],
  );

  /**
   * Ingresos de socios: Convergencia de pedidos finalizados y compras de Monedas.
   * De cada ingreso neto, el 30% corresponde al pool repartible de los socios.
   */
  const partnerIncomesAll = useMemo<PartnerIncomeEntry[]>(() => {
    const ordersMap = new Map<string, Order>(orders.map((o) => [o.id, o]));

    const pedidosEntries: PartnerIncomeEntry[] = periodPartnerSettlements.map((settlement) => {
      const order = ordersMap.get(settlement.orderId) || ordersMap.get(settlement.id);
      // 18-oct: fundador por flag del servidor; la marcha blanca es 0% y las ventas fundadoras
      // antiguas conservan su tasa (5%).
      const ratePct = Math.round(settlement.serviceCommissionRate * 100);
      const commissionLabel = settlement.sellerFounder
        ? (ratePct > 0 ? `Tarifa Fundador (${ratePct}%)` : 'Tarifa Fundador (0% · marcha blanca)')
        : `Comisión (${ratePct}%)`;
      const netProfit = settlement.netSettlement;
      const partnerShare = Math.round(netProfit * 0.3);

      return {
        id: settlement.orderId,
        type: 'pedido',
        date: settlement.date,
        concept: order?.product ? `Repuesto: ${order.product}` : `Pedido ${formatOrderNumber(settlement.orderId)}`,
        sellerOrPack: settlement.seller,
        sellerFounder: settlement.sellerFounder,
        commissionLabel,
        gatewayFee: settlement.gatewayFeeSeller + settlement.gatewayFeeRepuestop,
        iva: settlement.serviceCommissionIva,
        netProfit,
        partnerShare,
        originalSettlement: settlement,
      };
    });

    const publicidadEntries: PartnerIncomeEntry[] = periodPartnerAds.map((ad) => {
      const netProfit = ad.montoNeto;
      const partnerShare = Math.round(netProfit * 0.3);

      return {
        id: ad.codigo,
        type: 'publicidad',
        date: ad.fecha,
        concept: ad.pack ? `Monedas · activación de agenda: ${ad.pack} (${ad.cantidadFichas.toLocaleString('es-CL')} Monedas)` : `Compra de Monedas (${ad.cantidadFichas.toLocaleString('es-CL')})`,
        sellerOrPack: ad.pack || 'Monedas',
        sellerFounder: false,
        // 14-oct: la comisión de Flow la asume RepuesTop: se resta sin IVA (su IVA es crédito fiscal).
        commissionLabel: `IVA de la venta (-${formatMoney(ad.ivaVenta ?? 0)}) · Flow sin IVA (-${formatMoney(ad.comisionPasarela - (ad.ivaPasarela ?? 0))})`,
        gatewayFee: ad.comisionPasarela,
        // O16: IVA débito de la venta (antes 0: se contaba como ganancia).
        iva: ad.ivaVenta ?? 0,
        netProfit,
        partnerShare,
        originalAdvertising: ad,
      };
    });

    // I7: implementación y mensualidad de las tiendas, con el mismo neto y el mismo 30% que las Monedas.
    const planesEntries: PartnerIncomeEntry[] = periodPartnerPlans.map((plan) => ({
      id: plan.codigo,
      type: 'plan',
      date: plan.fecha,
      concept: conceptoDelPlan(plan),
      sellerOrPack: pagadorDelPlan(plan),
      sellerFounder: false,
      commissionLabel: `IVA de la venta (-${formatMoney(plan.ivaVenta)}) · Flow sin IVA (-${formatMoney(plan.comisionPasarela - plan.ivaPasarela)})${plan.costoFlowPendiente ? ' · costo de Flow por confirmar' : ''}`,
      gatewayFee: plan.comisionPasarela,
      iva: plan.ivaVenta,
      netProfit: plan.montoNeto,
      partnerShare: Math.round(plan.montoNeto * 0.3),
      originalPlan: plan,
    }));

    return [...pedidosEntries, ...publicidadEntries, ...planesEntries].sort((a, b) => b.date.localeCompare(a.date));
  }, [periodPartnerSettlements, periodPartnerAds, periodPartnerPlans, orders]);

  /** Métricas para las 3 tarjetas del tab Ingresos de socios. */
  const partnerIncomeMetrics = useMemo(() => {
    const pedidosEntries = partnerIncomesAll.filter((e) => e.type === 'pedido');
    const publicidadEntries = partnerIncomesAll.filter((e) => e.type === 'publicidad');
    const planesEntries = partnerIncomesAll.filter((e) => e.type === 'plan');

    const sum = (items: PartnerIncomeEntry[], pick: (item: PartnerIncomeEntry) => number) =>
      items.reduce((total, item) => total + (pick(item) || 0), 0);

    const pedidosNet = sum(pedidosEntries, (e) => e.netProfit);
    const pedidosShare = sum(pedidosEntries, (e) => e.partnerShare);
    const publicidadNet = sum(publicidadEntries, (e) => e.netProfit);
    const publicidadShare = sum(publicidadEntries, (e) => e.partnerShare);
    const planesNet = sum(planesEntries, (e) => e.netProfit);
    const planesShare = sum(planesEntries, (e) => e.partnerShare);

    const totalNet = pedidosNet + publicidadNet + planesNet;
    const totalShare = pedidosShare + publicidadShare + planesShare;

    return {
      totalNet,
      totalShare,
      totalCount: partnerIncomesAll.length,
      pedidosNet,
      pedidosShare,
      pedidosCount: pedidosEntries.length,
      publicidadNet,
      publicidadShare,
      publicidadCount: publicidadEntries.length,
      planesNet,
      planesShare,
      planesCount: planesEntries.length,
    };
  }, [partnerIncomesAll]);

  /** Entradas filtradas por el filtro rápido de 3 botones (Todos, Pedidos, Publicidad). */
  const filteredPartnerIncomes = useMemo(() => {
    let list = partnerIncomesAll;
    if (partnerIncomeFilter === 'pedidos') {
      list = list.filter((e) => e.type === 'pedido');
    } else if (partnerIncomeFilter === 'publicidad') {
      list = list.filter((e) => e.type === 'publicidad');
    } else if (partnerIncomeFilter === 'planes') {
      list = list.filter((e) => e.type === 'plan');
    }
    return list;
  }, [partnerIncomesAll, partnerIncomeFilter]);

  // Los filtros de año y mes escriben sobre el mismo rango que ya usa la vista, para
  // que tabla y metricas queden siempre sincronizadas con el periodo elegido. El año
  // se deriva del mes seleccionado, asi no existe combinacion año/mes invalida.
  const selectedIncomeMonth = filters.retiros.start.slice(0, 7);
  const selectedIncomeYear = selectedIncomeMonth.slice(0, 4);
  const incomeMonthsWithSales = useMemo(() => {
    const months = new Set([
      ...settlements.map((settlement) => settlement.date.slice(0, 7)),
      ...(advertising?.compras ?? []).map((ad) => (ad.fecha ?? '').slice(0, 7)),
    ].filter(Boolean));
    if (selectedIncomeMonth) months.add(selectedIncomeMonth);
    // "YYYY-MM" con cero a la izquierda ordena cronologicamente incluso al cambiar de año.
    return [...months].sort((first, second) => second.localeCompare(first));
  }, [advertising?.compras, selectedIncomeMonth, settlements]);
  const incomeYearOptions = useMemo(
    () => [...new Set(incomeMonthsWithSales.map((month) => month.slice(0, 4)))]
      .sort((first, second) => second.localeCompare(first)),
    [incomeMonthsWithSales],
  );
  const incomeMonthOptions = useMemo(
    () => incomeMonthsWithSales.filter((month) => month.startsWith(selectedIncomeYear)),
    [incomeMonthsWithSales, selectedIncomeYear],
  );

  // Filtros de mes y año para la pestaña Caja (sincronizados con filters.gastos)
  const selectedCajaMonth = filters.gastos.start.slice(0, 7);
  const selectedCajaYear = selectedCajaMonth.slice(0, 4);
  const cajaMonthsWithSales = useMemo(() => {
    const months = new Set([
      ...settlements.map((settlement) => settlement.date.slice(0, 7)),
      ...(advertising?.compras ?? []).map((ad) => (ad.fecha ?? '').slice(0, 7)),
    ].filter(Boolean));
    if (selectedCajaMonth) months.add(selectedCajaMonth);
    return [...months].sort((first, second) => second.localeCompare(first));
  }, [advertising?.compras, selectedCajaMonth, settlements]);
  const cajaYearOptions = useMemo(
    () => [...new Set(cajaMonthsWithSales.map((month) => month.slice(0, 4)))]
      .sort((first, second) => second.localeCompare(first)),
    [cajaMonthsWithSales],
  );
  const cajaMonthOptions = useMemo(
    () => cajaMonthsWithSales.filter((month) => month.startsWith(selectedCajaYear)),
    [cajaMonthsWithSales, selectedCajaYear],
  );

  // Pedidos usa exactamente el mismo par de selectores mes/año de Caja y gastos.
  // El período se guarda en filters.pedidos para que métricas y tabla compartan el filtro.
  const selectedOrderMonth = filters.pedidos.start.slice(0, 7);
  const selectedOrderYear = selectedOrderMonth.slice(0, 4);
  const orderMonthsWithSales = useMemo(() => {
    const months = new Set(orders.map((order) => orderDate(order).slice(0, 7)).filter(Boolean));
    if (selectedOrderMonth) months.add(selectedOrderMonth);
    return [...months].sort((first, second) => second.localeCompare(first));
  }, [orders, selectedOrderMonth]);
  const orderYearOptions = useMemo(
    () => [...new Set(orderMonthsWithSales.map((month) => month.slice(0, 4)))]
      .sort((first, second) => second.localeCompare(first)),
    [orderMonthsWithSales],
  );
  const orderMonthOptions = useMemo(
    () => orderMonthsWithSales.filter((month) => month.startsWith(selectedOrderYear)),
    [orderMonthsWithSales, selectedOrderYear],
  );

  function updateFilter(view: AdminView, next: Partial<DateFilter>): void {
    setFilters((current) => ({ ...current, [view]: { ...current[view], ...next } }));
    if (view !== 'resumen') {
      setPagination((current) => ({ ...current, [view]: { ...current[view], page: 1 } }));
    }
  }

  function toggleSelection(view: SelectableView, id: string): void {
    setSelectedRows((current) => {
      const nextSet = new Set(current[view]);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return { ...current, [view]: nextSet };
    });
  }

  function toggleMassSelection(view: SelectableView, ids: string[]): void {
    setSelectedRows((current) => {
      const nextSet = new Set(current[view]);
      const allSelected = ids.length > 0 && ids.every((id) => nextSet.has(id));
      ids.forEach((id) => {
        if (allSelected) nextSet.delete(id);
        else nextSet.add(id);
      });
      return { ...current, [view]: nextSet };
    });
  }

  function updatePage(view: PageView, direction: 'prev' | 'next'): void {
    setPagination((current) => {
      const totalByView: Record<PageView, number> = {
        pedidos: filteredOrders.length,
        liquidaciones: filteredSettlements.length,
        gastos: filteredExpenses.length,
        retiros: filteredWithdrawals.length,
        ingresos: filteredPartnerIncomes.length,
        caja: filteredCajaEntries.length,
      };
      const state = current[view];
      const totalPages = Math.max(1, Math.ceil((totalByView[view] ?? 0) / state.pageSize));
      const page = direction === 'prev' ? Math.max(1, state.page - 1) : Math.min(totalPages, state.page + 1);
      return { ...current, [view]: { ...state, page } };
    });
  }

  function updatePageSize(view: PageView, pageSize: number): void {
    setPagination((current) => ({ ...current, [view]: { page: 1, pageSize } }));
  }

  function selectIncomeMonth(month: string): void {
    updateFilter('retiros', getMonthRange(month));
    setPagination((current) => ({ ...current, ingresos: { ...current.ingresos, page: 1 } }));
  }

  function selectIncomeYear(year: string): void {
    // incomeMonthsWithSales viene ordenado desc, asi que el primero del año elegido
    // es su mes con ventas mas reciente. Si ese año no tiene ventas, cae a enero.
    const latestMonth = incomeMonthsWithSales.find((month) => month.startsWith(year));
    selectIncomeMonth(latestMonth ?? `${year}-01`);
  }

  function selectCajaMonth(month: string): void {
    updateFilter('gastos', getMonthRange(month));
    setPagination((current) => ({ ...current, caja: { ...current.caja, page: 1 } }));
  }

  function selectCajaYear(year: string): void {
    const latestMonth = cajaMonthsWithSales.find((month) => month.startsWith(year));
    selectCajaMonth(latestMonth ?? `${year}-01`);
  }

  function selectOrderMonth(month: string): void {
    updateFilter('pedidos', getMonthRange(month));
  }

  function selectOrderYear(year: string): void {
    const latestMonth = orderMonthsWithSales.find((month) => month.startsWith(year));
    selectOrderMonth(latestMonth ?? `${year}-01`);
  }



  function openExpense(expense?: Expense): void {
    setExpenseDraft(expense
      ? {
          id: expense.id,
          date: expense.date,
          category: expense.category,
          description: expense.description,
          amount: String(expense.amount),
          receipt: expense.receipt ?? '',
          receiptUrl: expense.receiptUrl ?? '',
          receiptType: expense.receiptType ?? '',
        }
      : emptyExpenseDraft());
  }

  function handleReceiptChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    const validation = validateReceipt(file);
    if (validation) {
      window.alert(validation);
      event.target.value = '';
      return;
    }
    if (file) {
      setExpenseDraft((current) => current ? { ...current, receipt: file.name, receiptType: file.type } : current);
    }
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!expenseDraft) return;
    const file = receiptInputRef.current?.files?.[0];
    const validation = validateReceipt(file);
    const amount = Number(expenseDraft.amount);
    if (validation) {
      window.alert(validation);
      return;
    }
    if (!expenseDraft.date || !expenseDraft.category || !expenseDraft.description.trim() || !amount || amount <= 0) {
      window.alert('Completa fecha, categoría, descripción y un monto mayor a cero.');
      return;
    }
    // M (8-oct): sin comprobante a nombre de RepuesTop el gasto no se acepta ante el SII. Al editar
    // vale el que ya estaba cargado.
    if (!file && !expenseDraft.receipt) {
      window.alert('Adjunta el comprobante del gasto (PDF, JPG o PNG, a nombre de RepuesTop): sin respaldo el gasto no se acepta ante el SII.');
      return;
    }

    const exists = Boolean(expenseDraft.id);
    const requestPayload = {
      date: expenseDraft.date,
      category: expenseDraft.category,
      description: expenseDraft.description.trim(),
      amount,
      eliminarReceipt: false,
    };

    try {
      const saved = exists
        ? await administrationApi.updateExpense(expenseDraft.id, requestPayload, file)
        : await administrationApi.createExpense(requestPayload, file);
      setExpenses((current) => exists ? current.map((expense) => (expense.id === saved.id ? saved : expense)) : [saved, ...current]);
      setExpenseDraft(null);
    } catch (err) {
      window.alert('No se pudo guardar el gasto: ' + (mensajeDeError(err, 'Error desconocido.')));
    }
  }

  function saveOrder(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!orderDraft) return;
    const total = Number(orderDraft.total);
    if (!orderDraft.id.trim() || !orderDraft.date || !orderDraft.buyer.trim() || !orderDraft.seller.trim() || !orderDraft.product.trim() || !total || total <= 0) {
      window.alert('Completa todos los campos del pedido con un total mayor a cero.');
      return;
    }
    if (orders.some((order) => order.id === orderDraft.id.trim())) {
      window.alert('Ya existe un pedido con ese ID. No se crearán duplicados.');
      return;
    }
    const nextOrder: Order = {
      id: orderDraft.id.trim(),
      date: orderDraft.date,
      buyer: orderDraft.buyer.trim(),
      seller: orderDraft.seller.trim(),
      product: orderDraft.product.trim(),
      total,
      status: orderDraft.status,
      updatedAt: orderDraft.date,
    };
    setOrders((current) => [nextOrder, ...current]);
    setStatusHistory((current) => ({
      ...current,
      [nextOrder.id]: [{
        from: '',
        to: nextOrder.status,
        changedAt: nextOrder.updatedAt,
        actor: 'Administrador',
        source: 'Registro manual',
        note: 'Estado inicial registrado al crear el pedido.',
      }],
    }));
    setOrderDraft(null);
    navigate('/administracion/pedidos');
  }

  function getGroupDocument(group: LiquidationSellerGroup): RegisteredDocumentPreview | null {
    for (const settlement of group.settlements) {
      const document = issuedDocuments[settlement.orderId];
      if (document) return { orderId: settlement.orderId, document };
    }
    const withdrawal = activeWithdrawals.find((candidate) => candidate.retiroId === group.retiroId);
    if (withdrawal && (
      withdrawal.documentoLiquidacionNombre
      || withdrawal.documentoLiquidacionTipo
      || withdrawal.documentoLiquidacionRut
      || withdrawal.documentoLiquidacionRazonSocial
      || withdrawal.documentoLiquidacionEmail
      || withdrawal.documentoLiquidacionDetalle
      || withdrawal.documentoLiquidacionIva != null
    )) {
      return {
        orderId: group.settlements[0]?.orderId ?? '',
        document: {
          type: withdrawal.documentoLiquidacionTipo ?? '',
          rut: withdrawal.documentoLiquidacionRut ?? '',
          name: withdrawal.documentoLiquidacionRazonSocial ?? '',
          email: withdrawal.documentoLiquidacionEmail ?? '',
          detail: withdrawal.documentoLiquidacionDetalle ?? '',
          ivaLiquidado: withdrawal.documentoLiquidacionIva != null ? String(withdrawal.documentoLiquidacionIva) : '',
          // Documentos anteriores al registro de la fecha de carga muestran la del retiro.
          sentAt: withdrawal.documentoLiquidacionRegistradoAt ?? withdrawal.fecha,
          folio: withdrawal.documentoLiquidacionFolio ?? undefined,
          issuedAt: withdrawal.documentoLiquidacionFechaEmision ?? undefined,
          pdfName: withdrawal.documentoLiquidacionNombre,
        },
      };
    }
    return null;
  }

  /**
   * 13-oct: el documento de una tienda se carga con el mismo modal que usa Pago a proveedores
   * (DocumentoLiquidacionModal): mismos campos, misma puerta de pago y una sola implementacion.
   * El borrador generico de abajo queda solo para el respaldo de un retiro de socio.
   */
  function openGroupDocument(group: LiquidationSellerGroup, isEditing = false): void {
    const retiro = activeWithdrawals.find((candidate) => candidate.retiroId === group.retiroId);
    if (!retiro) {
      window.alert('No se encontró una solicitud de retiro activa para este vendedor. Actualiza la página y verifica que el retiro siga activo.');
      return;
    }
    setDocRetiroTienda({ retiro, editing: isEditing });
  }

  async function openPartnerWithdrawalDocument(withdrawal: Withdrawal, isEditing = false): Promise<void> {
    const socio = socioPorNombre(withdrawal.beneficiary);
    const existingDoc: IssuedDocument | null = (withdrawal.documentoLiquidacionNombre || withdrawal.documentoLiquidacionRut) ? {
      type: withdrawal.documentoLiquidacionTipo ?? 'Boleta de Honorarios',
      rut: withdrawal.documentoLiquidacionRut ?? socio?.rut ?? '',
      name: withdrawal.documentoLiquidacionRazonSocial ?? socio?.titular ?? etiquetaSocio(withdrawal.beneficiary),
      email: withdrawal.documentoLiquidacionEmail ?? socio?.email ?? withdrawal.email ?? '',
      detail: withdrawal.documentoLiquidacionDetalle ?? `Retiro de libre disposición socio - ${etiquetaSocio(withdrawal.beneficiary)}`,
      ivaLiquidado: withdrawal.documentoLiquidacionIva != null ? String(withdrawal.documentoLiquidacionIva) : '0',
      sentAt: withdrawal.date,
      pdfName: withdrawal.documentoLiquidacionNombre ?? '',
    } : null;

    if (existingDoc && isIssuedDocumentComplete(existingDoc) && !isEditing) {
      let document = existingDoc;
      if (!document.pdfUrl && withdrawal.id) {
        try {
          document = { ...document, pdfUrl: await administrationApi.getLiquidationDocumentFile('SOCIO', Number(withdrawal.id)) };
        } catch (error) {
          window.alert(mensajeDeError(error, 'No se pudo cargar el PDF registrado.'));
        }
      }
      setRegisteredDocumentPreview({ orderId: withdrawal.codigoRetiro || `SOCIO-${withdrawal.id}`, document });
      return;
    }

    setDocumentDraft({
      orderId: withdrawal.codigoRetiro || `SOCIO-${withdrawal.id}`,
      beneficiary: withdrawal.beneficiary,
      monto: withdrawal.amount,
      fecha: withdrawal.date,
      orderIds: [withdrawal.codigoRetiro || `SOCIO-${withdrawal.id}`],
      retiroId: Number(withdrawal.id),
      isEditing: Boolean(existingDoc),
      // Un retiro de utilidades no es una prestacion de servicios: no lleva boleta de honorarios.
      // Documentarlo asi deduce un gasto que el SII rechaza (art. 21 LIR, impuesto unico de 40%) y
      // le cobra al socio retencion por algo que es utilidad. La naturaleza tributaria del
      // movimiento ya se declara al registrar el retiro (SEC-BACKEND-121); aqui solo se adjunta el
      // respaldo interno.
      type: existingDoc?.type ?? 'Comprobante de retiro',
      rut: existingDoc?.rut ?? (socio?.rut ?? ''),
      name: existingDoc?.name ?? (socio?.titular ?? etiquetaSocio(withdrawal.beneficiary)),
      email: existingDoc?.email ?? (socio?.email ?? withdrawal.email ?? ''),
      detail: existingDoc?.detail ?? `Retiro de libre disposición socio - ${etiquetaSocio(withdrawal.beneficiary)}`,
      ivaLiquidado: existingDoc?.ivaLiquidado ?? '0',
      ivaLoCalculaElServidor: false,
      tipoRetiro: 'SOCIO',
      pdfName: existingDoc?.pdfName ?? '',
      pdfUrl: undefined,
      originalPdfName: existingDoc?.pdfName,
      // El respaldo de un retiro de socio no es un DTE: no lleva folio ni fecha del SII.
      folio: '',
      fechaEmision: '',
    });
  }

  async function saveDocument(event?: FormEvent<HTMLFormElement>): Promise<void> {
    event?.preventDefault();
    if (!documentDraft) return;
    const hasRequiredData = documentDraft.rut.trim()
      && documentDraft.name.trim()
      && documentDraft.email.trim()
      && documentDraft.detail.trim()
      && (documentDraft.ivaLoCalculaElServidor || documentDraft.ivaLiquidado.trim())
      && documentDraft.pdfName?.trim();
    const esDocumentoDeTienda = documentDraft.tipoRetiro === 'PROVEEDOR';
    // M11 (8-oct): el documento de una tienda se exige completo tambien al completarlo o editarlo.
    // Antes "Completar" dejaba guardarlo a medias y el pago del jueves quedaba bloqueado.
    if (!documentDraft.orderId || ((!documentDraft.isEditing || esDocumentoDeTienda) && !hasRequiredData)) {
      window.alert(esDocumentoDeTienda
        ? 'Completa RUT, razón social, correo y detalle, y adjunta el PDF de la boleta o factura: sin todo eso el retiro no se puede pagar.'
        : 'Completa los datos y adjunta el nombre del archivo de la boleta o factura.');
      return;
    }
    if (esDocumentoDeTienda && (!documentDraft.folio.trim() || !documentDraft.fechaEmision)) {
      window.alert('Ingresa el folio y la fecha de emisión que asignó el SII. Sin ellos el documento no se puede conciliar ni pagar el retiro.');
      return;
    }
    if (documentDraft.retiroId === null) {
      window.alert('No se encontró una solicitud de retiro activa para este registro. Actualiza la página y verifica que el retiro siga activo.');
      return;
    }
    try {
      await administrationApi.saveLiquidationDocument({
        tipoRetiro: documentDraft.tipoRetiro,
        retiroId: documentDraft.retiroId,
        tipoDocumento: documentDraft.type.trim(),
        rut: documentDraft.rut.trim(),
        razonSocial: documentDraft.name.trim(),
        email: documentDraft.email.trim(),
        detalle: documentDraft.detail.trim(),
        ivaLiquidado: documentDraft.ivaLiquidado.trim() ? Number(documentDraft.ivaLiquidado) : null,
        eliminarDocumento: Boolean(documentDraft.originalPdfName && !documentDraft.pdfName),
        folio: esDocumentoDeTienda ? documentDraft.folio.trim() : null,
        fechaEmision: esDocumentoDeTienda ? documentDraft.fechaEmision : null,
      }, documentDraft.pdfFile);
    } catch (error) {
      window.alert(mensajeDeError(error, 'No se pudo registrar la boleta o factura.'));
      return;
    }
    const savedDocument: IssuedDocument = {
      type: documentDraft.type,
      rut: documentDraft.rut.trim(),
      name: documentDraft.name.trim(),
      email: documentDraft.email.trim(),
      detail: documentDraft.detail.trim(),
      ivaLiquidado: documentDraft.ivaLiquidado,
      sentAt: new Date().toISOString(),
      folio: esDocumentoDeTienda ? documentDraft.folio.trim() : undefined,
      issuedAt: esDocumentoDeTienda ? documentDraft.fechaEmision : undefined,
      pdfName: documentDraft.pdfName,
      pdfUrl: documentDraft.pdfUrl,
    };
    setIssuedDocuments((current) => documentDraft.orderIds.reduce(
      (next, orderId) => ({ ...next, [orderId]: savedDocument }),
      current,
    ));
    setWithdrawals((current) => current.map((w) => {
      if (Number(w.id) === documentDraft.retiroId) {
        return {
          ...w,
          documentoLiquidacionNombre: documentDraft.pdfName,
          documentoLiquidacionTipo: documentDraft.type.trim(),
          documentoLiquidacionRut: documentDraft.rut.trim(),
          documentoLiquidacionRazonSocial: documentDraft.name.trim(),
          documentoLiquidacionEmail: documentDraft.email.trim(),
          documentoLiquidacionDetalle: documentDraft.detail.trim(),
          documentoLiquidacionIva: documentDraft.ivaLiquidado.trim() ? Number(documentDraft.ivaLiquidado) : 0,
          documentoLiquidacionCompleto: Boolean(
            documentDraft.rut.trim() &&
            documentDraft.name.trim() &&
            documentDraft.email.trim() &&
            documentDraft.detail.trim() &&
            documentDraft.pdfName?.trim()
          ),
        };
      }
      return w;
    }));
    // Los retiros de tienda vienen del servidor: se recargan para traer folio, fecha y si el
    // documento quedo completo segun la puerta de pago, en vez de suponerlo aca.
    if (esDocumentoDeTienda) void refetchWithdrawals();
    setDocumentDraft(null);
  }

  // Solo se usa desde el detalle de un pago, que lista unicamente retiros de vendedor: los de
  // socio viajan aparte en retirosSocios y no se pintan en esa tabla.
  async function previewPaidDocument(retiroId: number, fileName?: string): Promise<void> {
    if (!fileName) return;
    try {
      const fileUrl = await administrationApi.getLiquidationDocumentFile('PROVEEDOR', retiroId);
      setPaidDocumentPreview({ fileName, fileUrl });
    } catch (error) {
      window.alert(mensajeDeError(error, 'No se pudo cargar el PDF registrado.'));
    }
  }

  function closePaidDocumentPreview(): void {
    if (paidDocumentPreview?.fileUrl.startsWith('blob:')) {
      URL.revokeObjectURL(paidDocumentPreview.fileUrl);
    }
    setPaidDocumentPreview(null);
  }


  function showOrderDetail(order: Order): void {
    setSelectedDetailOrder(order);
  }

  function showOrderHistory(orderId: string): void {
    setSelectedHistoryOrderId(orderId);
  }

  function showSettlementDetail(settlement: Settlement): void {
    setSelectedDetailSettlement(settlement);
  }

  function showWithdrawalDetail(withdrawal: Withdrawal): void {
    const partnerPool = partnerIncomeMetrics.totalShare;
    const balances = getPartnerBalances(nombresSocios, withdrawals, partnerPool, filters.retiros.start, filters.retiros.end);
    window.alert([
      `Detalle retiro ${formatDate(withdrawal.date)}`,
      `Socio: ${etiquetaSocio(withdrawal.beneficiary)}`,
      `Motivo: ${withdrawal.reason}`,
      `Monto retirado: ${formatMoney(withdrawal.amount)}`,
      `Saldo anterior: ${formatMoney(withdrawal.balanceBefore)}`,
      `Saldo actual del socio: ${formatMoney(balances[withdrawal.beneficiary] ?? withdrawal.balanceAfter)}`,
    ].join('\n'));
  }

  function socioPorNombre(nombre: string): Socio | undefined {
    return socios.find((socio) => socio.nombre.toLowerCase() === nombre.toLowerCase());
  }

  /** BO-SOCIOS-001: un socio no puede solicitar un retiro nuevo si ya tiene uno pendiente. */
  function tieneRetiroEnCurso(partner: string): boolean {
    return withdrawals.some((w) => w.beneficiary === partner && (w.estado ?? 'PENDIENTE') === 'PENDIENTE');
  }

  /**
   * BO-SOCIOS-001: cada motivo precarga un monto distinto.
   * - Mensual: lo acumulado del socio en el periodo filtrado.
   * - Acumulado: todo su saldo historico.
   * - Parcial: vacio, lo escribe el socio.
   */
  function montoSugeridoPorMotivo(partner: string, reason: string): string {
    if (reason === WITHDRAWAL_REASON_MONTHLY) {
      return String(saldoDisponible(partner, reason));
    }
    if (reason === WITHDRAWAL_REASON_ACCUMULATED) {
      return String(saldoDisponible(partner, reason));
    }
    return '';
  }

  /** Tope segun el motivo elegido. Nunca mas que el saldo total del servidor, que es el que manda. */
  function saldoDisponible(partner: string, reason: string): number {
    const total = saldoTotalSocio(partner);
    const balance = reason === WITHDRAWAL_REASON_ACCUMULATED
      ? total
      : Math.min(total, withdrawalPartnerBalances[partner] ?? 0);
    return Math.max(0, Math.round(balance));
  }

  function openWithdrawal(): void {
    const partner = nombresSocios[0] ?? '';
    const reason = WITHDRAWAL_REASON_MONTHLY;
    setWithdrawalError('');
    // La fecha es la del retiro: hoy, nunca el fin del rango filtrado (que puede ser futuro: el
    // formulario proponia el 30 del mes estando a 23).
    const finRango = filters.retiros.end;
    setWithdrawalDraft({
      date: finRango && finRango < TODAY ? finRango : TODAY,
      beneficiary: partner,
      reason,
      amount: montoSugeridoPorMotivo(partner, reason),
      naturaleza: 'RETIRO_DE_UTILIDADES',
    });
  }

  function updateWithdrawalDraft(next: Partial<WithdrawalDraft>): void {
    setWithdrawalError('');
    setWithdrawalDraft((current) => {
      if (!current) return current;
      const merged = { ...current, ...next };
      // Al cambiar de socio o de motivo se recalcula el monto sugerido, salvo en
      // "parcial" donde el monto siempre lo escribe el socio.
      if (next.beneficiary !== undefined || next.reason !== undefined) {
        merged.amount = montoSugeridoPorMotivo(merged.beneficiary, merged.reason);
      }
      return merged;
    });
  }

  function openSocioBanco(partner: string): void {
    const socio = socioPorNombre(partner);
    setSocioBancoError('');
    setSocioBancoDraft({
      nombre: partner,
      rut: socio?.rut ?? '',
      banco: socio?.banco ?? '',
      bankCode: socio?.bankCode ?? null,
      tipoCuenta: socio?.tipoCuenta ?? tipoCuentaOptions[0] ?? 'Cuenta Corriente',
      numeroCuenta: socio?.numeroCuenta ?? '',
      titular: socio?.titular ?? etiquetaSocio(partner),
      email: socio?.email ?? '',
    });
  }

  async function saveSocioBanco(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!socioBancoDraft) return;
    if (!socioBancoDraft.rut.trim() || !socioBancoDraft.banco.trim() || !socioBancoDraft.numeroCuenta.trim()) {
      setSocioBancoError('RUT, banco y número de cuenta son obligatorios para poder pagar por la nómina BCI.');
      return;
    }
    // H16: misma regla que el backend (CuentaBancariaValidator); se avisa antes de enviar.
    if (!validateRut(socioBancoDraft.rut)) {
      setSocioBancoError('El RUT del titular no es válido. Revisa el número y el dígito verificador.');
      return;
    }
    const numeroCuentaSocio = socioBancoDraft.numeroCuenta.replace(/[\s.-]/g, '');
    if (!/^\d{6,20}$/.test(numeroCuentaSocio)) {
      setSocioBancoError('El número de cuenta debe tener solo dígitos (6 a 20), sin letras.');
      return;
    }
    try {
      await administrationApi.saveSocio(socioBancoDraft.nombre, {
        rut: formatRut(socioBancoDraft.rut),
        banco: socioBancoDraft.banco.trim(),
        bankCode: socioBancoDraft.bankCode,
        tipoCuenta: socioBancoDraft.tipoCuenta,
        numeroCuenta: numeroCuentaSocio,
        titular: socioBancoDraft.titular.trim() || socioBancoDraft.nombre,
        email: socioBancoDraft.email.trim(),
      });
      await refetchSocios();
      setSocioBancoDraft(null);
    } catch (err) {
      setSocioBancoError('No se pudieron guardar los datos bancarios: ' + (mensajeDeError(err, 'error desconocido.')));
    }
  }

  async function saveWithdrawal(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!withdrawalDraft) return;
    const amount = Number(withdrawalDraft.amount);
    if (!withdrawalDraft.date || !withdrawalDraft.beneficiary || !withdrawalDraft.reason) {
      setWithdrawalError('Completa fecha, socio y motivo.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setWithdrawalError('El monto debe ser mayor a cero.');
      return;
    }

    // BO-SOCIOS-001: sin datos bancarios el retiro no puede pagarse por la nomina BCI.
    const socio = socioPorNombre(withdrawalDraft.beneficiary);
    if (!socio?.tieneDatosBancarios) {
      setWithdrawalError(`${etiquetaSocio(withdrawalDraft.beneficiary)} no tiene datos bancarios registrados. Regístralos desde su tarjeta antes de retirar.`);
      return;
    }

    // BO-SOCIOS-001: no se puede solicitar un retiro nuevo mientras haya uno sin pagar.
    if (tieneRetiroEnCurso(withdrawalDraft.beneficiary)) {
      setWithdrawalError(`${etiquetaSocio(withdrawalDraft.beneficiary)} ya tiene una solicitud de retiro en curso. Debe esperar a que se procese antes de solicitar otra.`);
      return;
    }

    // Tope duro: un socio nunca puede retirar mas de su saldo disponible.
    const disponible = saldoDisponible(withdrawalDraft.beneficiary, withdrawalDraft.reason);
    if (amount > disponible) {
      setWithdrawalError(
        `Fondos insuficientes: ${etiquetaSocio(withdrawalDraft.beneficiary)} tiene ${formatMoney(disponible)} disponibles y se intenta retirar ${formatMoney(amount)}.`,
      );
      return;
    }

    const requestPayload = {
      period: withdrawalDraft.date.slice(0, 7),
      date: withdrawalDraft.date,
      beneficiary: withdrawalDraft.beneficiary,
      reason: withdrawalDraft.reason,
      naturaleza: withdrawalDraft.naturaleza,
      amount,
    };

    try {
      const saved = await administrationApi.createPartnerWithdrawal(requestPayload);
      setWithdrawals((current) => [saved, ...current]);
      void refetchSaldosSocios();
      setPagination((current) => ({ ...current, retiros: { ...current.retiros, page: 1 } }));
      setWithdrawalDraft(null);
      setWithdrawalError('');
    } catch (err) {
      // El backend revalida el tope; su mensaje es el que manda.
      const apiMessage = isAxiosError(err) && typeof err.response?.data?.message === 'string'
        ? err.response.data.message
        : mensajeDeError(err, 'Error desconocido.');
      setWithdrawalError('No se pudo registrar el retiro: ' + apiMessage);
    }
  }

  async function deleteExpense(expenseId: string): Promise<void> {
    if (!window.confirm('¿Eliminar este gasto? Esta acción no se puede deshacer.')) return;
    try {
      await administrationApi.deleteExpense(expenseId);
      setExpenses((current) => current.filter((expense) => expense.id !== expenseId));
      setSelectedRows((current) => {
        const next = new Set(current.gastos);
        next.delete(expenseId);
        return { ...current, gastos: next };
      });
    } catch (err) {
      window.alert('No se pudo eliminar el gasto: ' + (mensajeDeError(err, 'Error desconocido.')));
    }
  }


  function exportExpensesCsv(): void {
    const header = ['Fecha', 'Categoría', 'Descripción', 'Monto', 'Comprobante'];
    const rows = filteredExpenses.map((expense) => [
      formatDate(expense.date),
      expense.category,
      expense.description,
      Number(expense.amount || 0),
      expense.receipt || 'Sin archivo',
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
    downloadFile(`gastos-repuestop-${filters.gastos.start}-${filters.gastos.end}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
  }

  function includeImportedDates(importedDates: string[]): void {
    const dates = importedDates.filter(Boolean);
    if (!dates.length) return;
    setFilters((current) => {
      const next = { ...current };
      (['pedidos', 'liquidaciones', 'gastos'] as const).forEach((view) => {
        const existing = next[view];
        next[view] = {
          ...existing,
          start: existing.start && existing.start < dates.reduce((min, value) => value < min ? value : min, dates[0] ?? existing.start) ? existing.start : dates.reduce((min, value) => value < min ? value : min, dates[0] ?? existing.start),
          end: existing.end && existing.end > dates.reduce((max, value) => value > max ? value : max, dates[0] ?? existing.end) ? existing.end : dates.reduce((max, value) => value > max ? value : max, dates[0] ?? existing.end),
        };
      });
      return next;
    });
  }

  function importCsvFile(file: File, content: string): void {
    const rows = parseCsv(content);
    if (rows.length < 2) {
      window.alert('El archivo CSV no contiene registros procesables.');
      return;
    }
    const [rawHeaders = [], ...records] = rows;
    const headers = rawHeaders.map(normalizeHeader);
    const required = ['order_id', 'date', 'buyer_name', 'seller_name', 'product_summary', 'total_amount', 'status', 'updated_at'];
    const missing = required.filter((header) => !headers.includes(header));
    if (missing.length) {
      window.alert(`El archivo no tiene las columnas requeridas: ${missing.join(', ')}`);
      return;
    }

    let imported = 0;
    let updated = 0;
    let errors = 0;
    const importedDates: string[] = [];
    const nextHistory: Record<string, StatusHistoryItem[]> = { ...statusHistory };
    const nextOrders = [...orders];

    records.forEach((row) => {
      const record = Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']));
      const id = String(record.order_id ?? '').trim();
      const date = normalizeCsvDate(String(record.date ?? ''));
      const updatedAt = normalizeCsvDate(String(record.updated_at ?? '')) || date;
      const total = Number(String(record.total_amount ?? '').replace(/\./g, '').replace(',', '.'));
      const status = String(record.status ?? '').trim() as OrderStatus;
      const isStatusValid = ORDER_STATUS_OPTIONS.includes(status);

      if (!id || !date || !record.buyer_name || !record.seller_name || !record.product_summary || !total || !isStatusValid || !updatedAt) {
        errors += 1;
        return;
      }

      const nextOrder: Order = {
        id,
        date,
        buyer: String(record.buyer_name).trim(),
        seller: String(record.seller_name).trim(),
        product: String(record.product_summary).trim(),
        total,
        status,
        updatedAt,
      };
      importedDates.push(orderDate(nextOrder));
      const existingIndex = nextOrders.findIndex((order) => order.id === id);

      if (existingIndex >= 0) {
        const current = nextOrders[existingIndex];
        if (!current) return;
        if (nextOrder.updatedAt >= current.updatedAt) {
          nextOrders[existingIndex] = nextOrder;
          if (current.status !== nextOrder.status) {
            nextHistory[id] = [
              ...(nextHistory[id] ?? []),
              {
                from: current.status,
                to: nextOrder.status,
                changedAt: updatedAt,
                actor: 'Sistema',
                source: `Importación CSV: ${file.name}`,
                note: 'Estado actualizado desde archivo importado.',
              },
            ];
          }
          updated += 1;
        }
        return;
      }

      nextOrders.unshift(nextOrder);
      nextHistory[id] = [{
        from: '',
        to: nextOrder.status,
        changedAt: updatedAt,
        actor: 'Sistema',
        source: `Importación CSV: ${file.name}`,
        note: 'Estado registrado al importar el pedido.',
      }];
      imported += 1;
    });

    const importRecord: ImportRecord = {
      id: createId(),
      fileName: file.name,
      importedAt: formatDateTime(`${TODAY}T09:00`),
      processed: records.length,
      imported,
      updated,
      errors,
      status: errors ? 'Completada con errores' : 'Completada',
    };

    setOrders(nextOrders);
    setStatusHistory(nextHistory);
    setImports((current) => [importRecord, ...current]);
    includeImportedDates(importedDates);
    window.alert(`Importación finalizada\nProcesados: ${importRecord.processed}\nImportados: ${imported}\nActualizados: ${updated}\nCon error: ${errors}`);
  }

  function handleOrderImport(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['csv', 'xlsx', 'xls'].includes(extension ?? '')) {
      window.alert('El archivo debe ser CSV, XLS o XLSX.');
      return;
    }
    if (extension !== 'csv') {
      window.alert('La importación Excel queda preparada para backend. En este MVP local, sube un CSV con las columnas definidas.');
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => importCsvFile(file, String(reader.result || '')));
    reader.addEventListener('error', () => window.alert('No se pudo leer el archivo.'));
    reader.readAsText(file, 'UTF-8');
  }

  const selectedOrderRows = selectMetricRows(filteredOrders, selectedRows.pedidos, (order) => order.id);
  const selectedSettlementRows = selectMetricRows(filteredSettlements, selectedRows.liquidaciones, (settlement) => settlement.id);
  const selectedExpenseRows = selectMetricRows(filteredExpenses, selectedRows.gastos, (expense) => expense.id);
  const orderPage = getPage(filteredOrders, pagination.pedidos);
  const settlementPage = getPage(filteredSettlements, pagination.liquidaciones);
  const expensePage = getPage(filteredExpenses, pagination.gastos);
  const cajaPage = getPage(filteredCajaEntries, pagination.caja);
  const withdrawalPage = getPage(filteredWithdrawals, pagination.retiros);
  const partnerIncomePage = getPage(filteredPartnerIncomes, pagination.ingresos);

  /**
   * Pendiente C (revision contable 2026-10-08): los DTE que emitio RepuesTop en el mes, por fecha
   * de emision, para que el contador los cuadre contra el Registro de Compras y Ventas del SII y
   * arme el debito del F29. Neto e IVA vienen calculados del servidor. Los documentos sin folio o
   * sin fecha van al final con su observacion y no suman al total, porque no tienen periodo.
   */
  async function exportIssuedDocumentsCsv(): Promise<void> {
    if (issuedDocumentsBusy || !issuedDocumentsMonth) return;
    setIssuedDocumentsBusy(true);
    try {
      const rows = await administrationApi.getIssuedDocuments(issuedDocumentsMonth);
      if (rows.length === 0) {
        window.alert(`No hay documentos emitidos en ${formatMonthName(issuedDocumentsMonth)} ${issuedDocumentsMonth.slice(0, 4)}.`);
        return;
      }
      const header = ['Fecha de emisión', 'Tipo', 'Código SII', 'Folio', 'RUT receptor', 'Razón social', 'Neto', 'IVA', 'Total', 'Origen', 'Referencia', 'Observación'];
      const body = rows.map((row) => [
        row.fechaEmision ? formatDate(row.fechaEmision) : '',
        row.tipoDocumento ?? '',
        row.codigoSii ?? '',
        row.folio ?? '',
        row.rutReceptor ?? '',
        row.razonSocialReceptor ?? '',
        row.neto,
        row.iva,
        row.total,
        { COMISION_SERVICIO: 'Comisión de servicio', RECARGA_MONEDAS: 'Recarga de Monedas', NOTA_CREDITO_COMISION: 'Nota de crédito por comisión' }[row.origen] ?? row.origen,
        row.referencia,
        row.observacion,
      ]);
      const conPeriodo = rows.filter((row) => row.fechaEmision);
      const suma = (pick: (row: administrationApi.IssuedDocumentRow) => number) => conPeriodo.reduce((acc, row) => acc + pick(row), 0);
      const totals = ['Total del mes', '', '', '', '', '', suma((row) => row.neto), suma((row) => row.iva), suma((row) => row.total), '', `${conPeriodo.length} documentos`, ''];
      const csv = [header, ...body, totals].map((row) => row.map(csvCell).join(',')).join('\r\n');
      downloadFile(`documentos-emitidos-repuestop-${issuedDocumentsMonth}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    } catch (error) {
      window.alert(mensajeDeError(error, 'No se pudieron obtener los documentos emitidos del mes.'));
    } finally {
      setIssuedDocumentsBusy(false);
    }
  }

  function exportCajaCsv(): void {
    const rows = [
      ['Tipo', 'Código', 'Fecha', 'Concepto', 'Comprador', 'Vendedor / Pack', 'Venta Total', 'Comisión / Retención', 'Ganancia Neta RepuesTop', 'Aporte Caja 70% (Sueldos y Operación)'],
      ...filteredCajaEntries.map((entry) => [
        entry.type === 'pedido' ? 'Pedido Repuesto' : entry.type === 'plan' ? 'Plan' : 'Monedas (activación de agenda)',
        entry.id,
        formatDateTimeLocal(entry.date),
        entry.concept,
        entry.buyer,
        entry.sellerOrPack,
        entry.totalSale,
        entry.commissionOrDeduction,
        entry.netProfit,
        entry.cashAmount,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    downloadFile(`caja-repuestop-${filters.gastos.start}-${filters.gastos.end}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
  }
  // La ganancia neta del backend ya viene con la comisión de pasarela absorbida por
  // RepuesTop descontada y sin el IVA de la comisión (que se entera al SII).
  // Para los socios corresponde el 30% del total convergente (pedidos y publicidad).
  const partnerIncomeShare = partnerIncomeMetrics.totalShare;
  // ---- Resumen: resultado del periodo (rango `filters.resumen`) ----
  const summaryExpenses = expenses
    .filter((expense) => isWithinRange(expense.date, filters.resumen.start, filters.resumen.end))
    .sort((first, second) => second.date.localeCompare(first.date));
  const totalCollected = summaryOrders.reduce((sum, order) => sum + order.total, 0);
  const avgTicket = summaryOrders.length ? Math.round(totalCollected / summaryOrders.length) : 0;
  // Misma cuenta que la vista Caja: ganancia neta (sin IVA ni pasarela) de pedidos finalizados y
  // compras de Monedas. Antes aqui se sumaba `commission` y el Resumen no cuadraba con Caja.
  const summaryCash = summarizeCash(buildCashEntries(settlements, advertising?.compras ?? [], orders, filters.resumen.start, filters.resumen.end, ingresosPlanes));
  const summaryProfit = summaryCash.totalProfit;
  const summaryCashFund = summaryCash.totalCaja;
  const summaryPartnerFund = summaryProfit - summaryCashFund;
  const summaryExpenseTotal = getExpenseTotal(summaryExpenses);
  const summaryCashAvailable = summaryCashFund - summaryExpenseTotal;
  const summaryPartnerWithdrawals = withdrawals.filter((withdrawal) => withdrawal.type === 'partner' && isWithinRange(withdrawal.date, filters.resumen.start, filters.resumen.end));
  const summaryPartnerWithdrawn = summaryPartnerWithdrawals.reduce((sum, withdrawal) => sum + withdrawal.amount, 0);
  const summaryPartnerPending = summaryPartnerWithdrawals.filter((withdrawal) => withdrawal.estado === 'PENDIENTE');
  const summaryPartnerAvailable = summaryPartnerFund - summaryPartnerWithdrawn;
  const statusRows = ORDER_STATUS_OPTIONS
    .map((status) => ({ status, count: summaryOrders.filter((order) => order.status === status).length }))
    .filter((row) => row.count > 0);
  const summaryPeriodLabel = `${formatDate(filters.resumen.start)} a ${formatDate(filters.resumen.end)}`;

  // ---- Resumen: pendientes ahora (no dependen del rango) ----
  const lateOrders = orders
    .map((order) => ({ order, criticality: getOrderCriticality(order) }))
    .filter(({ criticality }) => criticality.level === 'critical' || criticality.level === 'warning')
    .sort((first, second) => (second.criticality.elapsedHours ?? 0) - (first.criticality.elapsedHours ?? 0));
  const criticalOrdersCount = lateOrders.filter(({ criticality }) => criticality.level === 'critical').length;
  const warningOrdersCount = lateOrders.length - criticalOrdersCount;
  const pendingSettlements = settlements.filter((settlement) => settlement.liquidationStatus === 'PENDIENTE_LIQUIDACION');
  const pendingSettlementsAmount = pendingSettlements.reduce((sum, settlement) => sum + settlement.sellerPayout, 0);
  const withdrawalsToPayAmount = activeWithdrawals.reduce((sum, withdrawal) => sum + withdrawal.monto, 0);
  const withdrawalsWithoutDocument = activeWithdrawals.filter((withdrawal) => !withdrawal.documentoLiquidacionCompleto).length;
  const withdrawalsRetained = activeWithdrawals.filter((withdrawal) => withdrawal.fondosRetenidos).length;
  const expensesWithoutReceipt = expenses.filter((expense) => !expense.receipt && !expense.receiptUrl).length;
  const isSuperAdmin = user?.role === Role.SUPER_ADMIN;
  const adminInsights = buildAdminInsights({
    criticalOrders: criticalOrdersCount,
    warningOrders: warningOrdersCount,
    withdrawalsToPay: activeWithdrawals.length,
    withdrawalsToPayAmount,
    withdrawalsWithoutDocument,
    withdrawalsRetained,
    weekday: new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' })).getDay(),
    pendingSettlements: pendingSettlements.length,
    pendingSettlementsAmount,
    rechargesWithoutDocument: boletasPendientes?.length ?? 0,
    expensesWithoutReceipt,
    cashAvailable: summaryCashAvailable,
    partnerWithdrawalsPending: withdrawals.filter((withdrawal) => withdrawal.estado === 'PENDIENTE').length,
    isSuperAdmin,
  });
  // La franja de arriba dice lo más urgente de hoy (la primera sugerencia en rojo o, si no hay, en ámbar).
  const insightUrgente = adminInsights.find((item) => item.tone === 'alert') ?? adminInsights.find((item) => item.tone === 'warn');
  // En el Resumen, «Tu día» ya ordena lo urgente: no hace falta la franja roja de arriba.
  const consejoAdmin: { texto: string; boton?: string; to?: string; alTocar?: () => void; tono?: 'rojo' | 'ambar' } | null = null;
  const totalGenerated = selectedSettlementRows.reduce((sum, settlement) => sum + settlement.saleTotal, 0);
  const totalCommission = selectedSettlementRows.reduce((sum, settlement) => sum + settlement.netSettlement, 0);
  const totalIvaAccumulated = selectedSettlementRows.reduce((sum, settlement) => sum + settlement.serviceCommissionIva, 0);
  const paidTotal = paidPaymentsForPeriod.reduce((sum, payment) => sum + payment.montoTotal, 0);
  const paidNetProfit = paidPeriodSettlements.reduce((sum, settlement) => sum + settlement.netSettlement, 0);
  const paidIva = paidPeriodSettlements.reduce((sum, settlement) => sum + settlement.serviceCommissionIva, 0);
  /** Desglose agregado de las ventas del tab (la "i" de las tarjetas de Liquidaciones). */
  const desglosePeriodo = () => {
    const rows = liquidationTab === 'LIQUIDADO' ? paidPeriodSettlements : selectedSettlementRows;
    const etiqueta = liquidationTab === 'LIQUIDADO' ? 'pagadas en el período' : liquidationTab === 'EN_LIQUIDACION' ? 'en liquidación' : 'por solicitar';
    return desgloseGrupo(rows, {
      titulo: `Desglose de las ventas ${etiqueta}`,
      subtitulo: `${rows.length} venta${rows.length === 1 ? '' : 's'} · todas las tiendas`,
      recibeEtiqueta: 'Las tiendas reciben',
    });
  };
  const selectedLiquidationPeriod = selectedLiquidationSeller?.settlements[0] ? getLiquidationPeriod(selectedLiquidationSeller.settlements[0].date) : '';
  const activeLiquidationPeriod = liquidationTab === 'EN_LIQUIDACION' && filteredSettlements[0] ? getLiquidationPeriod(filteredSettlements[0].date) : '';
  const expenseTotal = getExpenseTotal(selectedExpenseRows);
  const totalCajaIncome = cajaMetrics.totalCaja;
  const cashBalance = totalCajaIncome - expenseTotal;
  // BO-SOCIOS-001: el pool de socios se calcula sobre los ingresos del periodo de ESTA
  // vista (filters.retiros). Antes salia de filteredSettlements, que depende del filtro y
  // del sub-tab de Liquidaciones, por lo que las tarjetas mostraban $0 salvo que el tab
  // de Liquidaciones estuviera justo en el estado que coincidia con los datos.
  const withdrawalPartnerBalances = getPartnerBalances(nombresSocios, withdrawals, partnerIncomeShare, filters.retiros.start, filters.retiros.end);
  /** Todo lo que el socio tiene por retirar, sin filtro de fecha (lo calcula el servidor). */
  function saldoTotalSocio(partner: string): number {
    return Number(saldosSocios.find((socio) => socio.nombre === partner)?.saldo ?? 0);
  }
  // ---- Comparativo: el período anterior, de igual largo, para decir «sube» o «baja» ----
  const rangoPrevio = (() => {
    const { start, end } = filters.resumen;
    if (!start || !end) return null;
    const dia = 86_400_000;
    const ini = Date.parse(start);
    const fin = Date.parse(end);
    if (Number.isNaN(ini) || Number.isNaN(fin) || fin < ini) return null;
    const largo = fin - ini + dia;
    return { start: new Date(ini - largo).toISOString().slice(0, 10), end: new Date(ini - dia).toISOString().slice(0, 10) };
  })();
  const pctCambio = (actual: number, previo: number): number | null => (previo === 0 ? null : ((actual - previo) / Math.abs(previo)) * 100);
  const ventasPrevias = rangoPrevio ? orders.filter((order) => isWithinRange(orderDate(order), rangoPrevio.start, rangoPrevio.end)).reduce((sum, order) => sum + order.total, 0) : 0;
  const cajaPrevia = rangoPrevio ? summarizeCash(buildCashEntries(settlements, advertising?.compras ?? [], orders, rangoPrevio.start, rangoPrevio.end, ingresosPlanes)) : null;
  const gastosPrevios = rangoPrevio ? getExpenseTotal(expenses.filter((expense) => isWithinRange(expense.date, rangoPrevio.start, rangoPrevio.end))) : 0;
  const variacionVentas = rangoPrevio ? pctCambio(totalCollected, ventasPrevias) : null;
  const variacionGanancia = cajaPrevia ? pctCambio(summaryProfit, cajaPrevia.totalProfit) : null;
  const variacionCaja = cajaPrevia ? pctCambio(summaryCashAvailable, cajaPrevia.totalCaja - gastosPrevios) : null;

  return {
    variacionVentas, variacionGanancia, variacionCaja, abrirDesglose, isMobile, location, navigate, user, bancosBci, tipoCuentaOptions, orderImportRef, receiptInputRef, hydratedRef, pathSegments, lastSegment, activeView, selectedStatusFilter, setSelectedStatusFilter, updatedAtOrder, setUpdatedAtOrder, orders, setOrders, expenses, setExpenses, withdrawals, setWithdrawals, setImports, filters, setFilters, pagination, setPagination, selectedRows, setSelectedRows, statusHistory, setStatusHistory, settlementStatuses, setSettlementStatuses, liquidationTab, setLiquidationTab, searchParams, ordersTab, setOrdersTab, boletasOpen, setBoletasOpen, cajaExpenseTab, setCajaExpenseTab, cajaSourceFilter, setCajaSourceFilter, cajaQuery, setCajaQuery, criticalityFilter, setCriticalityFilter, docRecargaDraft, setDocRecargaDraft, docRecargaBusy, setDocRecargaBusy, docRecargaError, setDocRecargaError, selectedAdvertisingOrder, setSelectedAdvertisingOrder, partnerTab, setPartnerTab, partnerIncomeFilter, setPartnerIncomeFilter, selectedLiquidationSeller, setSelectedLiquidationSeller, selectedPaidPeriod, setSelectedPaidPeriod, selectedPaidPayment, setSelectedPaidPayment, paidDocumentsPayment, setPaidDocumentsPayment, paidDetailQuery, setPaidDetailQuery, paidDetailSeller, setPaidDetailSeller, issuedDocuments, setIssuedDocuments, expenseDraft, setExpenseDraft, orderDraft, setOrderDraft, withdrawalDraft, setWithdrawalDraft, withdrawalError, setWithdrawalError, socioBancoDraft, setSocioBancoDraft, socioBancoError, setSocioBancoError, documentDraft, setDocumentDraft, registeredDocumentPreview, setRegisteredDocumentPreview, docRetiroTienda, setDocRetiroTienda, issuedDocumentsMonth, setIssuedDocumentsMonth, issuedDocumentsBusy, setIssuedDocumentsBusy, paidDocumentPreview, setPaidDocumentPreview, receiptExpense, setReceiptExpense, receiptObjectUrl, setReceiptObjectUrl, receiptLoadError, setReceiptLoadError, reportOpen, setReportOpen, selectedDetailOrder, setSelectedDetailOrder, selectedDetailSettlement, setSelectedDetailSettlement, selectedHistoryOrderId, setSelectedHistoryOrderId, selectedOrderCriticality, setSelectedOrderCriticality, backendWorkspace, setBackendWorkspace, bootstrap, bootstrapLoading, bootstrapError, bootstrapErrorDetail, refetchBootstrap, adminWithdrawals, withdrawalsLoading, withdrawalsError, withdrawalsErrorDetail, refetchWithdrawals, paidPayments, paymentsError, refetchPayments, advertising, advertisingError, refetchAdvertising, boletasPendientes, boletasLoading, boletasError, boletasErrorDetail, refetchBoletas, ingresosPlanes, planesError, refetchPlanes, socios, sociosError, refetchSocios, queryErrors, paidPaymentDetails, settlements, filteredOrders, summaryOrders, filteredSettlements, filteredExpenses, cajaEntriesAll, cajaMetrics, filteredCajaEntries, activeWithdrawals, enLiquidationGroups, paidPeriods, activePaidPeriod, paidPaymentsForPeriod, paidRetiros, paidPeriodRetiroDetails, paidPeriodSettlements, filteredWithdrawals, periodPartnerSettlements, periodPartnerAds, periodPartnerPlans, partnerIncomesAll, partnerIncomeMetrics, filteredPartnerIncomes, selectedIncomeMonth, selectedIncomeYear, incomeMonthsWithSales, incomeYearOptions, incomeMonthOptions, selectedCajaMonth, selectedCajaYear, cajaMonthsWithSales, cajaYearOptions, cajaMonthOptions, selectedOrderMonth, selectedOrderYear, orderMonthsWithSales, orderYearOptions, orderMonthOptions, selectedOrderRows, selectedSettlementRows, selectedExpenseRows, orderPage, settlementPage, expensePage, cajaPage, withdrawalPage, partnerIncomePage, partnerIncomeShare, summaryExpenses, totalCollected, avgTicket, summaryCash, summaryProfit, summaryCashFund, summaryPartnerFund, summaryExpenseTotal, summaryCashAvailable, summaryPartnerWithdrawals, summaryPartnerWithdrawn, summaryPartnerPending, summaryPartnerAvailable, statusRows, summaryPeriodLabel, lateOrders, criticalOrdersCount, warningOrdersCount, pendingSettlements, pendingSettlementsAmount, withdrawalsToPayAmount, withdrawalsWithoutDocument, withdrawalsRetained, expensesWithoutReceipt, isSuperAdmin, adminInsights, insightUrgente, consejoAdmin, totalGenerated, totalCommission, totalIvaAccumulated, paidTotal, paidNetProfit, paidIva, desglosePeriodo, selectedLiquidationPeriod, activeLiquidationPeriod, expenseTotal, totalCajaIncome, cashBalance, withdrawalPartnerBalances, nombresSocios, saldoTotalSocio, guardarDocumentoRecarga, verDocumentoRecarga, findActiveWithdrawalId, updateFilter, toggleSelection, toggleMassSelection, updatePage, updatePageSize, selectIncomeMonth, selectIncomeYear, selectCajaMonth, selectCajaYear, selectOrderMonth, selectOrderYear, openExpense, handleReceiptChange, saveExpense, saveOrder, getGroupDocument, openGroupDocument, openPartnerWithdrawalDocument, saveDocument, previewPaidDocument, closePaidDocumentPreview, showOrderDetail, showOrderHistory, showSettlementDetail, showWithdrawalDetail, socioPorNombre, tieneRetiroEnCurso, montoSugeridoPorMotivo, saldoDisponible, openWithdrawal, updateWithdrawalDraft, openSocioBanco, saveSocioBanco, saveWithdrawal, deleteExpense, exportExpensesCsv, includeImportedDates, importCsvFile, handleOrderImport, exportIssuedDocumentsCsv, exportCajaCsv,
  };
}

export type AdminFinanzas = ReturnType<typeof useAdminFinanzas>;
