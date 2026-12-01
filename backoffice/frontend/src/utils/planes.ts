import type { EstadoPlan } from '@/api/planes';

/** Nombre y color de cada estado del plan, iguales en la ficha y en la lista. */
export const ESTADOS_PLAN: Record<EstadoPlan, { etiqueta: string; color: string }> = {
  ANTERIOR: { etiqueta: 'Condiciones anteriores', color: '' },
  POR_ACTIVAR: { etiqueta: 'Por activar', color: 'amber' },
  EN_GRATIS: { etiqueta: 'En período gratis', color: 'blue' },
  AL_DIA: { etiqueta: 'Al día', color: 'green' },
  CON_DEUDA: { etiqueta: 'Oculta por deuda', color: 'red' },
  CON_PLAZO: { etiqueta: 'Con plazo', color: 'orange' },
  EN_PAUSA: { etiqueta: 'Cobro en pausa', color: '' },
  EN_BAJA: { etiqueta: 'En baja', color: 'amber' },
};
