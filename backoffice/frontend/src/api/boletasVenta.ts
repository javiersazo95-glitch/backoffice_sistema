import apiClient from './client';
import type { PageResponse } from '@/types/common';

/** Una subventa y si su boleta existe (GET /administration/sale-receipts). Sirve para responder al SII o al SERNAC. */
export interface BoletaVenta {
  subordenId: number;
  pedidoId: number;
  codigoPedido: string;
  proveedorId: number;
  tienda: string;
  comprador: string;
  compradorEmail?: string | null;
  fechaPedido: string;
  estado: string;
  tipoDocumentoTributario?: string | null;
  boletaCargada: boolean;
  boletaNombre?: string | null;
  boletaSubidaAt?: string | null;
}

export interface FiltroBoletasVenta { conBoleta?: boolean; desde?: string; hasta?: string; page?: number; size?: number }

export async function getBoletasVenta(filtro: FiltroBoletasVenta = {}): Promise<PageResponse<BoletaVenta>> {
  const response = await apiClient.get<PageResponse<BoletaVenta>>('/administration/sale-receipts', { params: { size: 25, ...filtro } });
  return response.data;
}

/** Dirección temporal de descarga de la boleta (se usa una sola vez). */
export async function getUrlBoletaVenta(subordenId: number): Promise<string> {
  const response = await apiClient.get<{ url: string }>(`/administration/sale-receipts/${subordenId}/url`);
  return response.data.url;
}
