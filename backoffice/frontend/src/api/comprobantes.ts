import apiClient from './client';
import type { PageResponse } from '@/types/common';

/** Una boleta de venta que una tienda debe emitir (GET /receipts). Se cierra sola cuando la tienda la sube. */
export interface Comprobante {
  id: number;
  externalId: string;
  sellerId: number;
  sellerName: string;
  sellerFounder?: boolean;
  orderId: string;
  amount: number;
  status: string;
  priority?: string;
  dueInformation?: string;
  detail?: string;
  /** Fecha límite real: creación + 2 días. Puede venir vacía en filas muy antiguas. */
  dueAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** `status`: PENDIENTE, RESUELTO o varios separados por coma; sin él, solo los pendientes. */
export async function getComprobantes(status?: string, page = 0, size = 100): Promise<PageResponse<Comprobante>> {
  const response = await apiClient.get<PageResponse<Comprobante>>('/receipts', { params: { status, page, size } });
  return response.data;
}

export async function resolverComprobante(id: number): Promise<Comprobante> {
  const response = await apiClient.patch<Comprobante>(`/receipts/${id}/resolve`);
  return response.data;
}
