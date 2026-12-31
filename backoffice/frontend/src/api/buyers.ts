import apiClient from './client';
import type { PageResponse } from '@/types/common';
import type { BuyerFilter, BuyerProfileData, BuyerSummary, Purchase, PurchaseFilter } from '@/types/buyer';

const BASE = '/sellers/buyers';

export async function getBuyers(params: BuyerFilter): Promise<PageResponse<BuyerSummary>> {
  const response = await apiClient.get<PageResponse<BuyerSummary>>(BASE, { params });
  return response.data;
}

/** Todas las compras del sistema. Sin `estado` el servidor deja fuera las que nunca se pagaron. */
export async function getPurchases(params: PurchaseFilter): Promise<PageResponse<Purchase>> {
  const response = await apiClient.get<PageResponse<Purchase>>(`${BASE}/purchases`, { params });
  return response.data;
}

export async function getBuyerProfile(id: number): Promise<BuyerProfileData> {
  const response = await apiClient.get<BuyerProfileData>(`${BASE}/${id}`);
  return response.data;
}

export async function suspendBuyer(id: number, motivo: string, duracion: string): Promise<BuyerProfileData> {
  const response = await apiClient.post<BuyerProfileData>(`${BASE}/${id}/suspender`, { motivo, duracion });
  return response.data;
}

export async function reactivateBuyer(id: number, motivo: string): Promise<BuyerProfileData> {
  const response = await apiClient.post<BuyerProfileData>(`${BASE}/${id}/reactivar`, { motivo });
  return response.data;
}
