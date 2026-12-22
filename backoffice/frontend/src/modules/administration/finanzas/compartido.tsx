import { useState, type ReactNode } from 'react';
import { formatOrderNumber } from '@/utils/orderNumber';
import { useQuery } from '@tanstack/react-query';
import UiIcon from '@/components/shared/UiIcon';
import * as administrationApi from '@/api/administration';
import type { TipoRetiro } from '@/api/administration';
import { EXPENSE_CATEGORIES, TODAY } from '../constants';
import type { AdvertisingOrder, DateFilter, IssuedDocument, Order, OrderStatus, Settlement, RetiroAdminResponse } from '../types';
import { formatDate, chileDay, formatMoney } from '../utils';
import { DesgloseResumen, MontoInfo } from '../desglose/DesgloseModal';
import { boletaDeVenta, desgloseGrupo, desgloseRecarga, desgloseVenta } from '../desglose/desglose';
import { Hoja } from '@/components/vista';

export type SelectableView = 'pedidos' | 'liquidaciones' | 'gastos';
export type PageView = SelectableView | 'retiros' | 'ingresos' | 'caja';
/** Pestañas de la vista exclusiva de socios (/retiros). */
export type PartnerTab = 'ingresos' | 'retiros';
/** Pestañas del menú Caja y gastos (/administracion/gastos). */
export type CajaExpenseTab = 'caja' | 'gastos';
/** Filtro de origen de ingresos en la tabla de Caja. */
export type CajaSourceFilter = 'todos' | 'pedidos' | 'publicidad' | 'planes';

/** Tabs del menú Pedidos. Las Monedas ya no se muestran aquí: el enlace antiguo ?tab=publicidad abre Extras. */
export type PedidosTab = 'pedidos' | 'suscripciones' | 'extras';
export function pedidosTabDe(tab: string | null): PedidosTab | null {
  if (tab === 'pedidos' || tab === 'suscripciones' || tab === 'extras') return tab;
  return tab === 'publicidad' ? 'extras' : null;
}

/** El despacho integra la venta gravada: todos los cobros siguientes usan esta base. */
/**
 * 13-oct: reembolsos y saldos en contra, visibles en las tres pestañas. `saleTotal` ya viene neto del
 * reembolso por mediación (lo calcula el servidor), pero sin esta marca nada decía que la venta se
 * redujo; y si el reembolso llegó después de pagarle a la tienda, lo pagado de más es un saldo en
 * contra que se descuenta del retiro siguiente.
 */
export const SettlementAdjustmentPills = ({ settlement }: { settlement: Settlement }) => {
  if (!(settlement.montoReembolsado > 0) && !(settlement.saldoEnContra > 0)) return null;
  const estadoSaldo = settlement.saldoEnContraEstado === 'PENDIENTE'
    ? 'pendiente de descontar'
    : settlement.saldoEnContraEstado === 'DESCONTADO'
      ? 'descontado del retiro siguiente'
      : settlement.saldoEnContraEstado === 'COBRADO' ? 'cobrado' : '';
  return (
    <span className="settlement-adjustments">
      {settlement.montoReembolsado > 0 && (
        <span className="status-pill tone-amber" title="Devuelto al comprador por un veredicto de mediación; el total de la venta ya lo descuenta.">
          Reembolso −{formatMoney(settlement.montoReembolsado)}
        </span>
      )}
      {settlement.saldoEnContra > 0 && (
        <span className="status-pill tone-red" title={`La venta ya se había pagado cuando llegó el reembolso: ${formatMoney(settlement.saldoEnContra)} ${estadoSaldo}.`}>
          Saldo en contra {formatMoney(settlement.saldoEnContra)}{estadoSaldo ? ` · ${estadoSaldo}` : ''}
        </span>
      )}
    </span>
  );
};

/**
 * 13-oct: monto de la boleta o factura del retiro (comisión de servicio + cargo por procesamiento
 * de pago, cada uno con su IVA), calculado por el servidor. La "i" abre el desglose del grupo.
 */
export const useFacturaRetiro = (retiroId: number | null) => useQuery<administrationApi.FacturaComision>({
  queryKey: ['factura-comision', retiroId],
  queryFn: () => administrationApi.getFacturaComision(retiroId!),
  enabled: retiroId !== null,
  staleTime: 60_000,
});

export const desgloseDelGrupo = (group: LiquidationSellerGroup, factura: administrationApi.FacturaComision | null | undefined) => desgloseGrupo(group.settlements, {
  titulo: `Desglose de ${group.seller}`,
  subtitulo: `${group.legalName} · ${group.settlements.length} venta${group.settlements.length === 1 ? '' : 's'}`,
  retiroMonto: group.retiroMonto,
  factura: factura ?? null,
});

/** Lo que recibe el vendedor en su retiro (ya descuenta saldos en contra), con su "i". */
export const GrupoRecibeMonto = ({ group }: { group: LiquidationSellerGroup }) => {
  const { data } = useFacturaRetiro(group.retiroId);
  return <MontoInfo value={group.retiroMonto ?? group.total} strong foco="recibe" fuente={() => desgloseDelGrupo(group, data)} label="Vendedor recibe" />;
};

/** Vista previa del grupo: las tres cifras clave y el cuadre antes de la tabla por venta. */
export const LiquidationPreviewSummary = ({ group }: { group: LiquidationSellerGroup }) => {
  const { data } = useFacturaRetiro(group.retiroId);
  return <DesgloseResumen desglose={desgloseDelGrupo(group, data)} />;
};

/** Monto de la boleta de un retiro ya pagado, con su "i". */
export const RetiroBoletaMonto = ({ retiro }: { retiro: RetiroAdminResponse }) => {
  const { data, isError } = useFacturaRetiro(retiro.retiroId);
  if (isError) return <span style={{ color: '#64748b' }}>—</span>;
  if (!data) return <span style={{ color: '#64748b' }}>Calculando…</span>;
  return <MontoInfo value={data.total} foco="boleta" fuente={{ retiro }} label="Boleta" />;
};

export const GrupoFacturaCell = ({ group }: { group: LiquidationSellerGroup }) => {
  const { data, isError, isLoading } = useFacturaRetiro(group.retiroId);
  if (group.retiroId !== null && isLoading) return <span style={{ color: '#64748b' }}>Calculando…</span>;
  const desglose = () => desgloseDelGrupo(group, data);
  const total = data?.total ?? group.settlements.reduce((sum, settlement) => sum + boletaDeVenta(settlement).total, 0);
  return (
    <span className="grupo-factura-cell">
      <MontoInfo value={total} strong foco="boleta" fuente={desglose} label="Boleta a emitir" />
      {data ? <small>neto {formatMoney(data.neto)} · IVA {formatMoney(data.iva)}</small> : <small style={{ color: isError ? '#b45309' : '#64748b' }}>{isError ? 'calculado por venta' : 'sin retiro activo'}</small>}
    </span>
  );
};

/** Ganancia de una compra de Monedas con su "i" (tab Monedas, Caja y socios). */
export const GananciaRecargaValue = ({ ad, value, strong = false }: { ad: AdvertisingOrder; value: number; strong?: boolean }) => (
  <MontoInfo value={value} strong={strong} foco="ganancia" fuente={() => desgloseRecarga(ad)} label="Ganancia" />
);

/** Un monto de una venta con su "i": abre el desglose de la liquidación en el paso indicado. */
export const SettlementMonto = ({ settlement, value, foco, strong = false }: { settlement: Settlement; value: number; foco: 'venta' | 'descuentos' | 'recibe' | 'boleta' | 'ganancia'; strong?: boolean }) => (
  <MontoInfo value={value} strong={strong} foco={foco} fuente={() => desgloseVenta(settlement, { pedido: formatOrderNumber(settlement.orderId) })} />
);

export interface PaginationState {
  page: number;
  pageSize: number;
}

export type OrderCriticalityLevel = 'normal' | 'warning' | 'critical' | 'not-applicable';

export interface OrderCriticality {
  level: OrderCriticalityLevel;
  label: string;
  elapsedHours: number | null;
  reason: string;
  expectedAction: string;
}

export interface LiquidationSellerGroup {
  key: string;
  seller: string;
  sellerFounder?: boolean;
  rut: string;
  legalName: string;
  email: string;
  settlements: Settlement[];
  total: number;
  iva: number;
  retiroId: number | null;
  /** 13-oct: lo que pide el retiro (ya con los saldos en contra descontados), para cuadrarlo con Σ pagos. */
  retiroMonto: number | null;
}

export interface ExpenseDraft {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: string;
  receipt: string;
  receiptUrl: string;
  receiptType: string;
}

export interface OrderDraft {
  id: string;
  date: string;
  buyer: string;
  seller: string;
  product: string;
  total: string;
  status: OrderStatus;
}

export interface DocumentDraft {
  orderId: string;
  /** Socio y monto del retiro, para mostrar qué se respalda. */
  beneficiary?: string;
  monto?: number | null;
  fecha?: string;
  orderIds: string[];
  retiroId: number | null;
  isEditing: boolean;
  type: string;
  rut: string;
  name: string;
  email: string;
  detail: string;
  ivaLiquidado: string;
  /**
   * Si el backend recalcula el IVA de este documento y descarta lo que mande el cliente.
   *
   * Es true para retiros de vendedor: el servidor lo deriva de la comision de servicio. Es
   * false para retiros de SOCIO, que quedan fuera del recalculo a proposito --un socio no tiene
   * comision de servicio y su base no esta definida-- y ahi el valor sigue viniendo de aqui.
   * El mismo modal atiende los dos casos, asi que la distincion tiene que viajar en el borrador.
   */
  ivaLoCalculaElServidor: boolean;
  /** De que tabla es retiroId. Ver TipoRetiro en api/administration. */
  tipoRetiro: TipoRetiro;
  pdfName?: string;
  pdfUrl?: string;
  pdfFile?: File;
  originalPdfName?: string;
  /**
   * Folio y fecha de emision ("YYYY-MM-DD") que asigno el SII. Solo para retiros de PROVEEDOR: sin
   * ellos el documento no se concilia con el Registro de Compras y Ventas y el retiro no se paga.
   */
  folio: string;
  fechaEmision: string;
  /** Fecha del retiro, para advertir si el documento se emite en otro mes (art. 55 DL 825). */
  retiroFecha?: string;
  /** Y: lineas, neto e IVA de la factura de la tienda, calculados por el servidor. */
  factura?: administrationApi.FacturaComision;
  /** Y: si no se pudo traer la factura sugerida (el registro sigue funcionando). */
  facturaError?: string;
}

/** Hoy en Chile, "YYYY-MM-DD": el valor por defecto de la fecha de emision de un DTE. */
export function todayChile(): string {
  return chileDay(new Date().toISOString());
}

export interface RegisteredDocumentPreview {
  orderId: string;
  document: IssuedDocument;
}

export interface PaidDocumentPreview {
  fileName: string;
  fileUrl: string;
}

/**
 * Mismo criterio que la puerta de pago del backend (documentoLiquidacionCompleto). El documento de
 * una tienda ademas exige folio y fecha de emision: sin ellos no se concilia con el SII y el
 * servidor no deja pagar el retiro, asi que la pantalla no puede mostrarlo como completo.
 */
export function isIssuedDocumentComplete(document?: IssuedDocument, esDeTienda = false): boolean {
  if (!document) return false;
  if (esDeTienda && (!document.folio?.trim() || !document.issuedAt)) return false;
  return Boolean(
    document.type.trim()
    && document.rut.trim()
    && document.name.trim()
    && document.email.trim()
    && document.detail.trim()
    && document.ivaLiquidado?.trim()
    && document.pdfName?.trim(),
  );
}

export function getOrderCriticality(order: Order): OrderCriticality {
  const updatedAt = Date.parse(order.updatedAt);
  if (Number.isNaN(updatedAt)) {
    return {
      level: 'warning',
      label: 'Revisar fecha',
      elapsedHours: null,
      reason: 'El pedido no tiene una fecha de última actualización válida.',
      expectedAction: 'Registrar o corregir la última actualización del pedido.',
    };
  }

  const elapsedHours = Math.max(0, (Date.now() - updatedAt) / (1000 * 60 * 60));
  const terminalStatuses: OrderStatus[] = ['Finalizado', 'Cancelado', 'Cancelado parcialmente', 'En mediación'];
  if (terminalStatuses.includes(order.status)) {
    return {
      level: 'not-applicable',
      label: 'Sin seguimiento',
      elapsedHours,
      reason: order.status === 'En mediación'
        ? 'El caso está bajo seguimiento de mediación.'
        : `El pedido está ${order.status.toLowerCase()}.`,
      expectedAction: 'No requiere avance operativo automático.',
    };
  }

  const ruleByStatus: Record<Exclude<OrderStatus, 'Finalizado' | 'Cancelado' | 'Cancelado parcialmente' | 'En mediación'>, { warning: number; critical: number; action: string }> = {
    Pendiente: { warning: 24, critical: 48, action: 'Confirmar y avanzar la preparación del pedido.' },
    Preparando: { warning: 48, critical: 72, action: 'Despachar el pedido o registrar el motivo del retraso.' },
    Enviado: { warning: 72, critical: 120, action: 'Revisar transporte y confirmar la entrega al comprador.' },
    Recibido: { warning: 48, critical: 72, action: 'Finalizar el pedido o registrar una incidencia.' },
  };
  const rule = ruleByStatus[order.status as keyof typeof ruleByStatus];
  if (!rule) {
    return {
      level: 'not-applicable',
      label: 'Sin seguimiento',
      elapsedHours,
      reason: `El pedido está ${order.status}.`,
      expectedAction: 'No requiere avance operativo automático.',
    };
  }

  if (elapsedHours >= rule.critical) {
    return { level: 'critical', label: 'Crítico', elapsedHours, reason: `Lleva ${formatElapsedHours(elapsedHours)} sin pasar de “${order.status}”; supera el límite de ${rule.critical} h.`, expectedAction: rule.action };
  }
  if (elapsedHours >= rule.warning) {
    return { level: 'warning', label: 'Atención', elapsedHours, reason: `Lleva ${formatElapsedHours(elapsedHours)} sin pasar de “${order.status}”; se acerca al límite de ${rule.critical} h.`, expectedAction: rule.action };
  }
  return { level: 'normal', label: 'En plazo', elapsedHours, reason: `Lleva ${formatElapsedHours(elapsedHours)} en “${order.status}”, dentro del plazo operativo.`, expectedAction: rule.action };
}

export function formatElapsedHours(hours: number): string {
  if (hours < 24) return `${Math.max(0, Math.floor(hours))} h`;
  const days = Math.floor(hours / 24);
  const remainingHours = Math.floor(hours % 24);
  return `${days} d${remainingHours ? ` ${remainingHours} h` : ''}`;
}

export interface WithdrawalDraft {
  date: string;
  beneficiary: string;
  reason: string;
  amount: string;
  naturaleza: NaturalezaRetiroSocio;
}

/**
 * SEC-BACKEND-121: naturaleza tributaria del retiro de un socio. El backend la exige desde que se
 * agrego, pero este formulario nunca la mando: registrar el retiro de un socio daba 400 y ningun
 * socio podia retirar (pruebas de lanzamiento, H17). Las opciones son las del enum del backend.
 */
export type NaturalezaRetiroSocio = 'RETIRO_DE_UTILIDADES' | 'DEVOLUCION_DE_CAPITAL' | 'PRESTAMO' | 'REMUNERACION' | 'GASTO_RECHAZADO';
export const NATURALEZA_RETIRO_OPTIONS: Array<{ value: NaturalezaRetiroSocio; label: string }> = [
  { value: 'RETIRO_DE_UTILIDADES', label: 'Retiro de utilidades' },
  { value: 'DEVOLUCION_DE_CAPITAL', label: 'Devolución de capital' },
  { value: 'PRESTAMO', label: 'Préstamo al socio' },
  { value: 'REMUNERACION', label: 'Remuneración' },
  { value: 'GASTO_RECHAZADO', label: 'Gasto rechazado' },
];

/** BO-SOCIOS-001: formulario de datos bancarios de un socio. */
export interface SocioBancoDraft {
  nombre: string;
  rut: string;
  banco: string;
  bankCode: number | null;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  email: string;
}

export const DATE_PRESETS = [
  { label: 'Hoy', start: TODAY, end: TODAY },
  { label: '7 días', start: 'last7', end: TODAY },
  { label: '30 días', start: 'last30', end: TODAY },
  { label: 'Mes actual', start: 'month', end: 'month' },
  { label: 'Todo', start: '', end: '' },
] as const;

export const paginationDefaults: Record<PageView, PaginationState> = {
  pedidos: { page: 1, pageSize: 5 },
  liquidaciones: { page: 1, pageSize: 5 },
  gastos: { page: 1, pageSize: 5 },
  retiros: { page: 1, pageSize: 5 },
  ingresos: { page: 1, pageSize: 5 },
  caja: { page: 1, pageSize: 10 },
};

export function emptyExpenseDraft(): ExpenseDraft {
  return {
    id: '',
    date: TODAY,
    category: EXPENSE_CATEGORIES[0] ?? 'Otros',
    description: '',
    amount: '',
    receipt: '',
    receiptUrl: '',
    receiptType: '',
  };
}



export function getPage<T>(source: T[], pagination: PaginationState): { rows: T[]; totalPages: number } {
  const totalPages = Math.max(1, Math.ceil(source.length / pagination.pageSize));
  const page = Math.min(Math.max(1, pagination.page), totalPages);
  const start = (page - 1) * pagination.pageSize;
  return { rows: source.slice(start, start + pagination.pageSize), totalPages };
}

export function selectMetricRows<T>(source: T[], selected: Set<string>, getId: (row: T) => string): T[] {
  const selectedRows = source.filter((row) => selected.has(getId(row)));
  return selectedRows.length ? selectedRows : source;
}

export function getLiquidationPeriod(dateValue: string): string {
  const [year, month, day] = chileDay(dateValue).split('-').map(Number);
  if (!year || !month || !day) return dateValue;
  const start = new Date(year, month - 1, day);
  start.setDate(start.getDate() - ((start.getDay() - 4 + 7) % 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const toDateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return `${formatDate(toDateString(start))} - ${formatDate(toDateString(end))}`;
}

// O77 (27-sep): el ciclo semanal se corta con el dia del pago en Chile (la fecha de pago trae zona).
export function getPaymentPeriod(dateValue: string): { start: string; end: string } {
  const [year, month, day] = chileDay(dateValue).split('-').map(Number);
  if (!year || !month || !day) return { start: dateValue, end: dateValue };
  const start = new Date(year, month - 1, day);
  start.setDate(start.getDate() - ((start.getDay() - 4 + 7) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const toIsoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

export function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Modal({
  title,
  subtitle,
  badges,
  children,
  onClose,
  wide = false,
}: {
  title: ReactNode;
  subtitle?: string;
  badges?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  /** Para documentos (PDF): el panel de 760px los dejaba ilegibles. */
  wide?: boolean;
}) {
  // Mismo cuerpo de siempre, dentro de la hoja común (centrada en escritorio, desde abajo en celular).
  return (
    <Hoja titulo={typeof title === 'string' ? title : 'Detalle'} bajada={subtitle} ancha={wide} onCerrar={onClose}>
      {typeof title !== 'string' && <h2 className="bo-hoja-titulo-rico">{title}</h2>}
      {badges && <div className="modal-header-badges">{badges}</div>}
      {children}
    </Hoja>
  );
}

export function DateRangeControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: DateFilter;
  onChange: (next: Partial<DateFilter>) => void;
}) {
  const [open, setOpen] = useState(false);

  const summary = value.start && value.end
    ? `${formatDate(value.start)} - ${formatDate(value.end)}`
    : value.start
      ? `Desde ${formatDate(value.start)}`
      : value.end
        ? `Hasta ${formatDate(value.end)}`
        : 'Todo el periodo';

  function applyPreset(preset: typeof DATE_PRESETS[number]): void {
    if (preset.start === 'last7') {
      const start = new Date(`${TODAY}T00:00:00`);
      start.setDate(start.getDate() - 6);
      onChange({ start: start.toISOString().slice(0, 10), end: TODAY });
    } else if (preset.start === 'last30') {
      const start = new Date(`${TODAY}T00:00:00`);
      start.setDate(start.getDate() - 29);
      onChange({ start: start.toISOString().slice(0, 10), end: TODAY });
    } else if (preset.start === 'month') {
      const base = new Date(`${TODAY}T00:00:00`);
      const start = new Date(base.getFullYear(), base.getMonth(), 1);
      const end = new Date(base.getFullYear(), base.getMonth() + 1, 0);
      onChange({ start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) });
    } else {
      onChange({ start: preset.start, end: preset.end });
    }
    setOpen(false);
  }

  return (
    <div className="date-range-control">
      <button
        className="date-range-trigger"
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="date-range-trigger-icon"><UiIcon name="calendar" /></span>
        <span className="date-range-trigger-copy">
          <strong>{label}</strong>
          <small>{summary}</small>
        </span>
        <UiIcon name="chevronDown" className={`date-range-chevron${open ? ' open' : ''}`} />
      </button>

      {open && (
        <div className="date-range-popover" role="dialog" aria-label={`${label} - filtro de fecha`}>
          <div className="date-range-popover-head">
            <div>
              <strong>Filtrar por fecha</strong>
              <span>Aplica solo a la vista de Administración Contable activa.</span>
            </div>
            <button className="icon-button" type="button" onClick={() => setOpen(false)} aria-label="Cerrar filtro">
              <UiIcon name="close" />
            </button>
          </div>

          <div className="date-range-presets">
            {DATE_PRESETS.map((preset) => (
              <button key={preset.label} type="button" className="date-range-preset" onClick={() => applyPreset(preset)}>
                {preset.label}
              </button>
            ))}
          </div>

          <div className="date-range-fields">
            <FieldLabel label="Inicio">
              <input className="input" type="date" value={value.start} onChange={(event) => onChange({ start: event.target.value })} />
            </FieldLabel>
            <FieldLabel label="Fin">
              <input className="input" type="date" value={value.end} onChange={(event) => onChange({ end: event.target.value })} />
            </FieldLabel>
          </div>

          <div className="date-range-actions">
            <button className="secondary-button" type="button" onClick={() => onChange({ start: '', end: '' })}>Limpiar</button>
            <button className="primary-button" type="button" onClick={() => setOpen(false)}>Listo</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SelectionHeader({
  view,
  sourceIds,
  selected,
  onToggle,
}: {
  view: SelectableView;
  sourceIds: string[];
  selected: Set<string>;
  onToggle: (view: SelectableView, ids: string[]) => void;
}) {
  const allSelected = sourceIds.length > 0 && sourceIds.every((id) => selected.has(id));
  return (
    <th className="selection-cell selection-heading">
      <span>Sel.</span>
      <button
        className="selection-icon-button"
        type="button"
        title={allSelected ? 'Limpiar selección masiva' : 'Seleccionar masivo'}
        onClick={() => onToggle(view, sourceIds)}
        disabled={!sourceIds.length}
      >
        <UiIcon name={allSelected ? 'clearSelection' : 'selectAll'} />
      </button>
    </th>
  );
}

export function TablePager({
  view,
  state,
  totalPages,
  onPage,
  onPageSize,
}: {
  view: PageView;
  state: PaginationState;
  totalPages: number;
  onPage: (view: PageView, direction: 'prev' | 'next') => void;
  onPageSize: (view: PageView, pageSize: number) => void;
}) {
  return (
    <div className="table-pager">
      <div className="pagination subtle">
        <button type="button" onClick={() => onPage(view, 'prev')} disabled={state.page <= 1}>‹</button>
        <span>Página {state.page} de {totalPages}</span>
        <button type="button" onClick={() => onPage(view, 'next')} disabled={state.page >= totalPages}>›</button>
      </div>
      <select className="select page-size-select" value={state.pageSize} onChange={(event) => onPageSize(view, Number(event.target.value))} aria-label="Registros por página">
        {[5, 10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
      </select>
    </div>
  );
}

export const VISTA_GUIA: Record<string, string> = { resumen: 'admin-resumen', pedidos: 'admin-pedidos', liquidaciones: 'admin-liquidaciones', gastos: 'admin-caja', retiros: 'admin-socios' };
export const VISTA_BAJADA: Record<string, string> = {
  resumen: 'Qué atender hoy y cómo va el periodo.',
  pedidos: 'Pedidos, suscripciones y extras.',
  liquidaciones: 'Lo que se paga a cada tienda.',
  gastos: 'Ingresos, caja y gastos de RepuesTop.',
};

