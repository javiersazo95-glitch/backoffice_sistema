import type { EstadoPlan } from '@/api/planes';

/** Nombre y color de cada estado del plan de una tienda, iguales en la ficha y en Permisos. */
const ESTADOS_PLAN: Record<EstadoPlan, { etiqueta: string; color: string }> = {
  ANTERIOR: { etiqueta: 'Condiciones anteriores', color: '' },
  PLAN_GRATIS: { etiqueta: 'Plan Gratis', color: '' },
  POR_ACTIVAR: { etiqueta: 'Por activar', color: 'amber' },
  EN_GRATIS: { etiqueta: 'En período gratis', color: 'blue' },
  AL_DIA: { etiqueta: 'Al día', color: 'green' },
  CON_DEUDA: { etiqueta: 'Pago pendiente', color: 'red' },
  CON_PLAZO: { etiqueta: 'Con plazo para pagar', color: 'orange' },
  EN_PAUSA: { etiqueta: 'Cobro en pausa', color: '' },
  EN_BAJA: { etiqueta: 'En baja', color: 'amber' },
};

/** Un estado que esta versión no conoce se muestra tal cual, sin romper la pantalla. */
export function estadoPlanTienda(estado: string): { etiqueta: string; color: string } {
  return ESTADOS_PLAN[estado as EstadoPlan] ?? { etiqueta: estado ? estado.replace(/_/g, ' ').toLowerCase() : 'Sin dato', color: '' };
}
