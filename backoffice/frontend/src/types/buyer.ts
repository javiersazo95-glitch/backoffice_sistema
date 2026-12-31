import type { EtiquetaPlanCuenta } from '@/api/planes';
import type { ReportResponse } from './report';
import type { TicketResponse } from './ticket';

/** Espejo de `CompradorBackofficeDTOs` del backend. */
export type BuyerStatus = 'ACTIVA' | 'SUSPENDIDA' | 'INACTIVA';

export interface BuyerSummary {
  /** Id de la cuenta (usuario). */
  id: number;
  nombre: string | null;
  email: string;
  telefono: string | null;
  userProfileUrl: string | null;
  estado: BuyerStatus;
  /** Bloqueada por intentos fallidos de entrar. */
  bloqueada: boolean;
  createdAt: string | null;
  plan?: EtiquetaPlanCuenta | null;
  pedidos: number;
  /** Lo pagado menos lo devuelto. */
  gasto: number;
  ultimaCompra: string | null;
  reportes: number;
  mediaciones: number;
}

export type OrderStatus =
  | 'PENDIENTE' | 'PAGADO' | 'EN_PREPARACION' | 'ENVIADO' | 'ENTREGADO' | 'FINALIZADO' | 'EN_MEDIACION' | 'CANCELADO';
export type PurchasePayment = 'SIN_PAGO' | 'PAGADO' | 'DEVUELTO_EN_PARTE' | 'DEVUELTO';

export interface PurchaseProduct {
  nombre: string;
  cantidad: number;
  precio: number;
}

/** Lo que se le compró a una tienda; `estado` es el de su envío y `monto` no incluye el envío. */
export interface PurchaseStore {
  proveedorId: number;
  tienda: string;
  estado: OrderStatus | null;
  monto: number;
  productos: PurchaseProduct[];
}

export interface Purchase {
  pedidoId: number;
  codigo: string | null;
  fecha: string;
  compradorId: number;
  comprador: string | null;
  compradorEmail: string;
  estado: OrderStatus;
  pago: PurchasePayment;
  total: number;
  reembolsado: number;
  tiendas: PurchaseStore[];
}

export interface BuyerStats {
  pedidos: number;
  gasto: number;
  promedio: number;
  tiendas: number;
  cancelados: number;
  reembolsado: number;
  primeraCompra: string | null;
  ultimaCompra: string | null;
  vehiculos: number;
}

export interface BuyerMediation {
  id: number;
  externalId: string | null;
  titulo: string | null;
  tienda: string | null;
  proveedorId: number | null;
  estado: string | null;
  pedido: string | null;
  fecha: string | null;
}

export interface BuyerSuspension {
  /** DIRECTA: desde su ficha. MEDIACION: nació de un caso. */
  origen: 'DIRECTA' | 'MEDIACION';
  motivo: string | null;
  desde: string | null;
  /** null: sin fecha de término. */
  hasta: string | null;
  por: string | null;
  levantadaAt: string | null;
  levantadaPor: string | null;
  levantadaMotivo: string | null;
}

export interface BuyerProfileData {
  cuenta: BuyerSummary;
  resumen: BuyerStats;
  mediaciones: BuyerMediation[];
  reportes: ReportResponse[];
  tickets: TicketResponse[];
  suspensiones: BuyerSuspension[];
}

export interface BuyerFilter {
  search?: string;
  estado?: string;
  plan?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  size?: number;
}

export interface PurchaseFilter {
  search?: string;
  estado?: string;
  startDate?: string;
  endDate?: string;
  compradorId?: number;
  proveedorId?: number;
  page?: number;
  size?: number;
}
