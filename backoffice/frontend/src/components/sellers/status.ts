import { SellerStatus } from '@/types/seller';
import type { EstadoPlan } from '@/api/planes';
import { ESTADOS_PLAN } from '@/utils/planes';

export type SellerOperationalStatus =
  | SellerStatus.APROBADO
  | SellerStatus.POR_CORREGIR
  | SellerStatus.RECHAZADO
  | SellerStatus.SUSPENDIDO;

interface SellerStatusSource {
  status: SellerStatus | string;
  mediationCount?: number;
  activeMediationCount?: number;
}

export function getSellerOperationalStatus(seller: SellerStatusSource): SellerOperationalStatus {
  return seller.status as SellerOperationalStatus;
}

export function getSellerStatusLabel(status: SellerOperationalStatus): string {
  const labels: Record<SellerOperationalStatus, string> = {
    [SellerStatus.APROBADO]: 'Aprobado',
    [SellerStatus.POR_CORREGIR]: 'Por corregir',
    [SellerStatus.RECHAZADO]: 'Rechazado',
    // H62: una tienda suspendida no es una rechazada (esa es la negativa a su alta).
    [SellerStatus.SUSPENDIDO]: 'Suspendido',
  };

  return labels[status] ?? String(status);
}

/** Estados del plan que piden atención: una tienda al día o en período gratis no necesita marca en el listado. */
const PLAN_CON_ATENCION: EstadoPlan[] = ['CON_DEUDA', 'CON_PLAZO', 'POR_ACTIVAR', 'EN_PAUSA', 'EN_BAJA'];

export function getSellerPlanBadge(seller: { planEstado?: EstadoPlan | null }): { text: string; variant: string } | null {
  const estado = seller.planEstado;
  if (!estado || !PLAN_CON_ATENCION.includes(estado)) return null;
  const { etiqueta, color } = ESTADOS_PLAN[estado];
  return { text: etiqueta, variant: color || estado };
}

export function getSellerStatusTone(status: SellerOperationalStatus): string {
  if (status === SellerStatus.APROBADO) return 'green';
  if (status === SellerStatus.POR_CORREGIR) return 'orange';
  return 'red';
}
