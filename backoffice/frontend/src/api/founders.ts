import apiClient from './client';
import type { PageResponse } from '@/types/common';
import type { EstadoPlan } from './planes';

export interface FounderSeller {
  sellerId: number;
  storeName: string;
  userName: string;
  email: string;
  founder: boolean;
  founderSince?: string | null;
  /** Fin del 0% de las que ya lo tenían el 1-ene-2027; las nuevas no lo reciben. */
  founderUntil?: string | null;
  /** Días transcurridos desde que es fundador (antigüedad), no los que quedan. */
  founderDays: number;
  registeredAt: string;
  /** Estado de su plan comercial (`utils/planes.ts`). */
  planEstado?: EstadoPlan | null;
}

/** La corona es para las primeras `storeQuota` tiendas; los meses son del 0% antiguo, que ya no se entrega. */
export interface FounderConfig {
  founderForNewSellers: boolean;
  durationMonths?: number | null;
  /** 10-nov: meses que conservan las tiendas que postularon antes de `durationChangedAt` (2). */
  previousDurationMonths?: number | null;
  /** Desde cuándo una postulación recibe `durationMonths` (2026-11-11 00:00 de Chile). */
  durationChangedAt?: string | null;
  storeQuota?: number | null;
  /** SEC-BACKEND-154: tiendas que ya recibieron la corona (consumen el cupo). */
  grantedStores?: number | null;
}

export async function getFounderConfig() {
  const { data } = await apiClient.get<FounderConfig>('/backoffice/founders/config');
  return data;
}

export async function updateFounderConfig(founderForNewSellers: boolean) {
  const { data } = await apiClient.put<FounderConfig>('/backoffice/founders/config', { founderForNewSellers });
  return data;
}

export async function listFounders(params: { search?: string; status?: string; plan?: string; page?: number; size?: number }) {
  const { data } = await apiClient.get<PageResponse<FounderSeller>>('/backoffice/founders', { params });
  return data;
}

export async function setFounder(sellerId: number, founder: boolean) {
  const { data } = await apiClient.patch<FounderSeller>(`/backoffice/founders/${sellerId}`, { founder });
  return data;
}
