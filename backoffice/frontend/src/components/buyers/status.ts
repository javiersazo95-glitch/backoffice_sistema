import type { BuyerSuspension } from '@/types/buyer';

type Par = [etiqueta: string, tono: string];

const de = (mapa: Record<string, Par>, valor?: string | null): { text: string; variant: string } => {
  const [text, variant] = (valor ? mapa[valor] : undefined) ?? [valor || '—', ''];
  return { text, variant };
};

const CUENTA: Record<string, Par> = {
  ACTIVA: ['Activa', 'green'],
  SUSPENDIDA: ['Suspendida', 'red'],
  INACTIVA: ['Inactiva', 'amber'],
};

/** Los nombres de la lista de Pedidos, salvo que aquí se distingue lo pagado de lo que nunca se pagó. */
const PEDIDO: Record<string, Par> = {
  PAGADO: ['Pagado', 'blue'],
  EN_PREPARACION: ['Preparando', 'amber'],
  ENVIADO: ['Enviado', 'blue'],
  ENTREGADO: ['Recibido', 'green'],
  FINALIZADO: ['Finalizado', 'green'],
  EN_MEDIACION: ['En mediación', 'violet'],
  CANCELADO: ['Cancelado', 'red'],
  PENDIENTE: ['Sin pagar', 'amber'],
};

const PAGO: Record<string, Par> = {
  SIN_PAGO: ['Sin pago', 'amber'],
  PAGADO: ['Pagado', 'green'],
  DEVUELTO_EN_PARTE: ['Devuelto en parte', 'orange'],
  DEVUELTO: ['Devuelto', 'red'],
};

const MEDIACION: Record<string, Par> = {
  EN_MEDIACION: ['En mediación', 'violet'],
  RESUELTA: ['Resuelta', 'green'],
  CERRADA: ['Cerrada', ''],
};

const TICKET: Record<string, Par> = {
  ABIERTO: ['Abierto', 'blue'],
  EN_PROCESO: ['En proceso', 'amber'],
  PENDIENTE_VENDEDOR: ['Pendiente vendedor', 'violet'],
  PENDIENTE_COMPRADOR: ['Pendiente comprador', 'violet'],
  SLA_VENCIDO: ['SLA vencido', 'red'],
  RESUELTO: ['Resuelto', 'green'],
  CERRADO: ['Cerrado', ''],
  CANCELADO: ['Cancelado', ''],
};

export const buyerBadge = (estado: string) => de(CUENTA, estado);
export const orderBadge = (estado?: string | null) => de(PEDIDO, estado);
export const paymentBadge = (pago: string) => de(PAGO, pago);
export const mediationBadge = (estado?: string | null) => de(MEDIACION, estado);
export const ticketBadge = (estado: string) => de(TICKET, estado);

const opciones = (mapa: Record<string, Par>) => Object.entries(mapa).map(([value, [label]]) => ({ value, label }));
export const BUYER_STATUS_OPTIONS = opciones(CUENTA);
export const ORDER_STATUS_OPTIONS = opciones(PEDIDO);

export const DURACIONES_SUSPENSION: Array<[string, string]> = [
  ['3_DIAS', '3 días'],
  ['7_DIAS', '7 días'],
  ['15_DIAS', '15 días'],
  ['1_MES', '1 mes'],
  ['3_MESES', '3 meses'],
  ['INDEFINIDO', 'Sin fecha de término'],
];

export function suspensionVigente(s: BuyerSuspension): boolean {
  return !s.levantadaAt && (!s.hasta || new Date(s.hasta).getTime() > Date.now());
}
