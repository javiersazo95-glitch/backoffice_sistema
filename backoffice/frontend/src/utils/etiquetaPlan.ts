import type { EtiquetaPlanCuenta } from '@/api/planes';
import { CHILE_TIME_ZONE, toChileIso } from './formatters';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «3 ene 2027», en hora de Chile. */
export function fechaCorta(valor?: string | null): string {
  const partes = valor ? /^(\d{4})-(\d{2})-(\d{2})/.exec(toChileIso(valor)) : null;
  if (!partes) return '';
  return `${Number(partes[3])} ${MESES[Number(partes[2]) - 1] ?? ''} ${partes[1]}`;
}

const hoyChile = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: CHILE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;
const cuando = (n: number) => (n <= 0 ? 'hoy' : `en ${dias(n)}`);

/** El texto y el color de la etiqueta de plan; null si el servidor no la manda. */
export function textoEtiquetaPlan(plan?: EtiquetaPlanCuenta | null): { texto: string; tono: string } | null {
  if (!plan) return null;
  const nombre = plan.planNombre || 'Plan';
  const n = plan.dias ?? null;
  switch (plan.estado) {
    case 'AL_DIA':
      return { texto: `${nombre} · ${n == null ? 'al día' : `se renueva ${cuando(n)}`}`, tono: 'green' };
    case 'PRUEBA':
      return { texto: `${nombre} · ${n == null ? 'en período gratis' : n <= 0 ? 'gratis hasta hoy' : `gratis ${dias(n)} más`}`, tono: 'blue' };
    case 'CANCELADO':
      return { texto: `${nombre} · cancelado${n == null ? '' : `, termina ${cuando(n)}`}`, tono: 'orange' };
    case 'IMPAGO': {
      // Con el plazo vencido el servidor también manda 0 días: no es lo mismo que vencer hoy.
      const plazo = n == null || !plan.fecha ? '' : plan.fecha < hoyChile() ? ', plazo vencido' : `, vence ${cuando(n)}`;
      return { texto: `${nombre} · pago pendiente${plazo}`, tono: 'red' };
    }
    case 'PAUSADO':
      return { texto: `${nombre} · cobro en pausa`, tono: '' };
    case 'GRATIS':
      return { texto: plan.canceladaAt ? `Gratis · canceló el ${fechaCorta(plan.canceladaAt)}` : 'Gratis', tono: '' };
    case 'CONDICIONES_ANTERIORES':
      return { texto: n == null ? 'Condiciones anteriores' : n <= 0 ? 'Igual que antes, hasta hoy' : `Igual que antes, ${dias(n)} más`, tono: '' };
    case 'POR_ACTIVAR':
      return { texto: 'Por activar', tono: 'amber' };
    case 'EN_BAJA':
      return { texto: 'En baja', tono: 'amber' };
    case 'SIN_COBRO':
      return { texto: 'Planes sin encender', tono: '' };
    default:
      return { texto: nombre, tono: '' };
  }
}

export const TODOS_LOS_PLANES = 'Todos';
export type FiltroPlan = typeof TODOS_LOS_PLANES | 'CON_PLAN' | 'GRATIS' | 'CANCELADO' | 'IMPAGO';

/** Filtro de plan de talleres y automotoras, que se aplica sobre la lista ya cargada. */
export const FILTROS_PLAN: Array<{ value: FiltroPlan; label: string }> = [
  { value: TODOS_LOS_PLANES, label: 'Todos los planes' },
  { value: 'CON_PLAN', label: 'Con plan' },
  { value: 'GRATIS', label: 'Gratis' },
  { value: 'CANCELADO', label: 'Cancelados' },
  { value: 'IMPAGO', label: 'Pago pendiente' },
];

const CON_PLAN: string[] = ['AL_DIA', 'PRUEBA', 'CANCELADO', 'IMPAGO', 'PAUSADO'];

/** «Cancelados» junta a quienes aún usan lo que pagaron y a quienes ya quedaron sin plan por eso. */
export function pasaFiltroPlan(plan: EtiquetaPlanCuenta | null | undefined, filtro: string): boolean {
  if (filtro === TODOS_LOS_PLANES) return true;
  if (!plan) return false;
  if (filtro === 'CON_PLAN') return CON_PLAN.includes(plan.estado);
  if (filtro === 'CANCELADO') return plan.estado === 'CANCELADO' || Boolean(plan.canceladaAt);
  return plan.estado === filtro;
}

/** Cuándo canceló, por qué y hasta cuándo lo usa; null si no ha cancelado. */
export function detalleCancelacion(plan?: EtiquetaPlanCuenta | null): { texto: string; motivo: string } | null {
  if (!plan || (plan.estado !== 'CANCELADO' && !plan.canceladaAt)) return null;
  const vigente = plan.estado === 'CANCELADO';
  const cual = vigente && plan.planNombre ? `su plan ${plan.planNombre}` : 'su plan';
  const fecha = plan.canceladaAt ? ` el ${fechaCorta(plan.canceladaAt)}` : '';
  const uso = !vigente ? 'Ya terminó.'
    : plan.fecha ? `Lo usa hasta el ${fechaCorta(plan.fecha)}; después pasa al Gratis.` : 'Lo usa hasta que termine lo que pagó.';
  return { texto: `Canceló ${cual}${fecha}. ${uso}`, motivo: plan.cancelacionMotivo?.trim() || 'No indicó un motivo.' };
}
