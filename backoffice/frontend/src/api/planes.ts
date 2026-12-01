import apiClient from './client';

export type EstadoPlan =
  | 'ANTERIOR' | 'POR_ACTIVAR' | 'EN_GRATIS' | 'AL_DIA' | 'CON_DEUDA' | 'CON_PLAZO' | 'EN_PAUSA' | 'EN_BAJA';

export interface CobroPlan {
  concepto: 'IMPLEMENTACION' | 'MENSUALIDAD';
  estado: 'PENDIENTE' | 'PAGADO' | 'RECHAZADO' | 'ANULADO';
  monto: number;
  fecha?: string | null;
  periodoDesde?: string | null;
  periodoHasta?: string | null;
}

export interface PlanTienda {
  proveedorId: number;
  estado: EstadoPlan;
  planNombre?: string | null;
  mensualidad?: number | null;
  primerCobro?: string | null;
  plazoHasta?: string | null;
  dentroCupo?: boolean | null;
  tarjeta?: string | null;
  activadaAt?: string | null;
  garantiaMotivo?: string | null;
  garantiaSolicitadaAt?: string | null;
  bajaMotivo?: string | null;
  bajaSolicitadaAt?: string | null;
  cobros: CobroPlan[];
  acciones: { darPlazo: boolean; extender: boolean; plazoDias: number; mesesMaximos: number };
}

export interface ResumenPlanes {
  modeloActivo: boolean;
  cupoUsado: number;
  cupoTotal: number;
  porActivar: number;
  enGratis: number;
  alDia: number;
  conDeuda: number;
}

export type AccionPlan = 'plazo' | 'extender';

export async function getPlanTienda(proveedorId: number) {
  const { data } = await apiClient.get<PlanTienda>(`/sellers/${proveedorId}/plan`);
  return data;
}

export async function getResumenPlanes() {
  const { data } = await apiClient.get<ResumenPlanes>('/backoffice/planes/resumen');
  return data;
}

export async function aplicarAccionPlan(proveedorId: number, accion: AccionPlan, cuerpo: { motivo: string; meses?: number }) {
  const { data } = await apiClient.post<PlanTienda>(`/backoffice/planes/${proveedorId}/${accion}`, cuerpo);
  return data;
}
