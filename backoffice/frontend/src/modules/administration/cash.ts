import { formatOrderNumber } from '@/utils/orderNumber';
import type { AdvertisingOrder, CashIncomeEntry, Order, Settlement } from './types';
import { chileDay, formatMoney, isWithinRange } from './utils';
import type { IngresoPlan } from './types';

/**
 * Ingresos reales de RepuesTop en un rango de fechas: la ganancia neta de cada pedido
 * finalizado (`netSettlement`, ya sin IVA ni pasarela) mas la de cada compra de Monedas
 * (`montoNeto`). De cada entrada el 70% va a caja operativa y el 30% a socios.
 *
 * Es una funcion pura para que la vista Caja y el Resumen usen exactamente la misma cuenta:
 * antes el Resumen sumaba `commission` (comision + IVA + pasarela del vendedor) y daba otra
 * "ganancia" que la de Caja.
 */
export function buildCashEntries(
  settlements: Settlement[],
  ads: AdvertisingOrder[],
  orders: Order[],
  start: string,
  end: string,
  plans: IngresoPlan[] = [],
): CashIncomeEntry[] {
  const ordersMap = new Map<string, Order>(orders.map((order) => [order.id, order]));

  const pedidosEntries: CashIncomeEntry[] = settlements
    .filter((settlement) => isWithinRange(settlement.date, start, end))
    .map((settlement) => {
      const order = ordersMap.get(settlement.orderId) || ordersMap.get(settlement.id);
      // 18-oct: fundador por flag del servidor; la marcha blanca es 0% y las ventas fundadoras
      // antiguas conservan su tasa (5%).
      const ratePct = Math.round(settlement.serviceCommissionRate * 100);
      const commissionLabel = settlement.sellerFounder
        ? (ratePct > 0 ? `Tarifa Fundador (${ratePct}%)` : 'Tarifa Fundador (0% · marcha blanca)')
        : `Comisión RepuesTop (${ratePct}%)`;
      const netProfit = settlement.netSettlement;
      return {
        id: settlement.orderId,
        type: 'pedido',
        date: settlement.date,
        concept: order?.product ? `Repuesto: ${order.product}` : `Pedido ${formatOrderNumber(settlement.orderId)}`,
        buyer: order?.buyer || 'Cliente',
        sellerOrPack: settlement.seller,
        sellerFounder: settlement.sellerFounder,
        totalSale: settlement.saleTotal,
        commissionOrDeduction: commissionLabel,
        commissionAmount: settlement.commission,
        netProfit,
        cashAmount: Math.round(netProfit * 0.7),
        orderId: settlement.orderId,
        originalOrder: order,
        originalSettlement: settlement,
      };
    });

  const publicidadEntries: CashIncomeEntry[] = ads
    // O77 (27-sep): el dia de la compra en hora de Chile, no el de la marca UTC.
    .filter((ad) => isWithinRange(chileDay(ad.fecha), start, end))
    .map((ad) => {
      // 14-oct (decision del usuario): la comision de Flow la asume RepuesTop. Ganancia = venta sin
      // IVA - Flow sin IVA (el IVA de Flow es credito fiscal); el backend ya manda montoNeto asi.
      const netProfit = ad.montoNeto;
      const ivaVenta = (ad.ivaVenta ?? Math.round(ad.montoPagado - ad.montoPagado / 1.19));
      const flowNeto = ad.comisionPasarela - (ad.ivaPasarela ?? Math.round(ad.comisionPasarela - ad.comisionPasarela / 1.19));
      return {
        id: ad.codigo,
        type: 'publicidad',
        date: ad.fecha,
        concept: ad.pack ? `Monedas · activación de agenda: ${ad.pack} (${ad.cantidadFichas.toLocaleString('es-CL')} Monedas)` : `Compra de Monedas (${ad.cantidadFichas.toLocaleString('es-CL')})`,
        buyer: ad.comprador ? `${ad.comprador}${ad.correo ? ` (${ad.correo})` : ''}` : (ad.correo || 'Avisador'),
        sellerOrPack: ad.pack || 'Monedas',
        sellerFounder: false,
        totalSale: ad.montoPagado,
        commissionOrDeduction: `IVA de la venta (-${formatMoney(ivaVenta)}) · Flow sin IVA (-${formatMoney(flowNeto)})`,
        commissionAmount: ivaVenta + flowNeto,
        netProfit,
        cashAmount: Math.round(netProfit * 0.7),
        originalAdvertising: ad,
      };
    });

  // I7: implementación y mensualidad de los planes de las tiendas. Mismo criterio que las Monedas:
  // la venta sin IVA menos el costo de Flow sin IVA, y el backend ya manda el neto calculado.
  const planEntries: CashIncomeEntry[] = plans
    .filter((plan) => isWithinRange(chileDay(plan.fecha), start, end))
    .map((plan) => ({
      id: plan.codigo,
      type: 'plan',
      date: plan.fecha,
      concept: `${etiquetaConceptoPlan(plan.concepto)} del plan${plan.perfil === 'TALLER' ? ' de taller' : ''}`,
      buyer: plan.tienda ?? (plan.perfil === 'TALLER' ? 'Taller' : 'Tienda'),
      sellerOrPack: plan.tienda ?? (plan.perfil === 'TALLER' ? 'Taller' : 'Tienda'),
      sellerFounder: false,
      totalSale: plan.montoPagado,
      commissionOrDeduction: `IVA de la venta (-${formatMoney(plan.ivaVenta)}) · Flow sin IVA (-${formatMoney(plan.comisionPasarela - plan.ivaPasarela)})${plan.costoFlowPendiente ? ' · costo de Flow por confirmar' : ''}`,
      commissionAmount: plan.ivaVenta + (plan.comisionPasarela - plan.ivaPasarela),
      netProfit: plan.montoNeto,
      cashAmount: Math.round(plan.montoNeto * 0.7),
      originalPlan: plan,
    }));

  return [...pedidosEntries, ...publicidadEntries, ...planEntries].sort((a, b) => b.date.localeCompare(a.date));
}

/** Nombre de lo que se cobró en un plan, para las listas de Caja y socios. */
export function etiquetaConceptoPlan(concepto: 'IMPLEMENTACION' | 'INSCRIPCION' | 'MENSUALIDAD'): string {
  return concepto === 'IMPLEMENTACION' ? 'Implementación' : concepto === 'INSCRIPCION' ? 'Inscripción' : 'Mensualidad';
}

/** Rótulo del origen de un ingreso en las listas de Caja y socios. */
export function etiquetaIngreso(tipo: 'pedido' | 'publicidad' | 'plan'): string {
  return tipo === 'pedido' ? 'Pedido' : tipo === 'plan' ? 'Plan' : 'Monedas';
}

export interface CashSummary {
  totalProfit: number;
  totalCaja: number;
  totalCount: number;
  pedidosProfit: number;
  pedidosCaja: number;
  pedidosCount: number;
  publicidadProfit: number;
  publicidadCaja: number;
  publicidadCount: number;
  planesProfit: number;
  planesCaja: number;
  planesCount: number;
}

/** Totales de las tarjetas de Caja y del Resumen a partir de las entradas de ingreso. */
export function summarizeCash(entries: CashIncomeEntry[]): CashSummary {
  const pedidosEntries = entries.filter((entry) => entry.type === 'pedido');
  const publicidadEntries = entries.filter((entry) => entry.type === 'publicidad');
  const planesEntries = entries.filter((entry) => entry.type === 'plan');
  const sum = (items: CashIncomeEntry[], pick: (item: CashIncomeEntry) => number) =>
    items.reduce((total, item) => total + (pick(item) || 0), 0);

  const pedidosProfit = sum(pedidosEntries, (entry) => entry.netProfit);
  const pedidosCaja = sum(pedidosEntries, (entry) => entry.cashAmount);
  const publicidadProfit = sum(publicidadEntries, (entry) => entry.netProfit);
  const publicidadCaja = sum(publicidadEntries, (entry) => entry.cashAmount);
  const planesProfit = sum(planesEntries, (entry) => entry.netProfit);
  const planesCaja = sum(planesEntries, (entry) => entry.cashAmount);

  return {
    totalProfit: pedidosProfit + publicidadProfit + planesProfit,
    totalCaja: pedidosCaja + publicidadCaja + planesCaja,
    totalCount: entries.length,
    pedidosProfit,
    pedidosCaja,
    pedidosCount: pedidosEntries.length,
    publicidadProfit,
    publicidadCaja,
    publicidadCount: publicidadEntries.length,
    planesProfit,
    planesCaja,
    planesCount: planesEntries.length,
  };
}
