/**
 * Antiguedad de un registro a partir de su fecha ISO. Los dashboards la usan para decir
 * "hace 3 h" o "hace 2 d" y para colorear por urgencia. Todo en milisegundos reales: no importa
 * la zona horaria porque se compara con `Date.now()`.
 */

const HOUR = 3_600_000;

export function hoursSince(iso?: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return Math.max(0, (now - time) / HOUR);
}

export function daysSince(iso?: string | null, now = Date.now()): number | null {
  const hours = hoursSince(iso, now);
  return hours === null ? null : hours / 24;
}

/** "hace 40 min", "hace 3 h", "hace 2 d" o "sin fecha". */
export function formatAge(iso?: string | null, now = Date.now()): string {
  const hours = hoursSince(iso, now);
  if (hours === null) return 'sin fecha';
  if (hours < 1) return `hace ${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `hace ${Math.round(hours)} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

/** Azul mientras es reciente, ambar desde `warnHours`, rojo desde `critHours`. */
export function ageTone(hours: number | null, warnHours: number, critHours: number): 'blue' | 'amber' | 'red' {
  if (hours === null) return 'blue';
  if (hours >= critHours) return 'red';
  if (hours >= warnHours) return 'amber';
  return 'blue';
}

/** "24h" -> 24. El backend manda el SLA de un ticket como texto segun su categoria. */
export function slaHours(sla?: string | null): number | null {
  if (!sla) return null;
  const match = /(\d+)\s*h/i.exec(sla);
  return match?.[1] ? Number(match[1]) : null;
}

/** "YYYY-MM-DD" de hoy en hora de Chile, para filtros de "hoy" contra el backend. */
export function hoyChile(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/* ---- Lenguaje claro para personas que no son de informática ---- */

/** Plazos de cada tipo de caso, en horas: desde `ambar` se vigila y desde `rojo` hay que actuar. */
export const PLAZOS = {
  mediacion: { ambar: 48, rojo: 120 },
  validacion: { ambar: 72, rojo: 168 },
  retiro: { ambar: 72, rojo: 144 },
  boleta: { ambar: 24, rojo: 48 },
  ticket: { ambar: 24, rojo: 48 },
  alerta: { ambar: 24, rojo: 48 },
} as const;
export type TipoPlazo = keyof typeof PLAZOS;

/** «hace unos minutos», «hace 3 horas», «ayer», «hace 6 días»: sin abreviaturas. */
export function haceCuanto(iso?: string | null, now = Date.now()): string {
  const hours = hoursSince(iso, now);
  if (hours === null) return 'sin fecha';
  if (hours < 1) return 'hace unos minutos';
  if (hours < 24) return `hace ${Math.round(hours)} ${Math.round(hours) === 1 ? 'hora' : 'horas'}`;
  const dias = Math.floor(hours / 24);
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}

/** verde mientras va bien, ámbar cuando hay que vigilarlo, rojo cuando ya pasó el plazo. */
export function semaforo(hours: number | null, tipo: TipoPlazo): 'verde' | 'ambar' | 'rojo' {
  if (hours === null) return 'verde';
  const p = PLAZOS[tipo];
  return hours >= p.rojo ? 'rojo' : hours >= p.ambar ? 'ambar' : 'verde';
}

/** Días que faltan hasta el próximo jueves (día de pago) en hora de Chile: 0 = hoy es jueves. */
export function diasHastaJueves(now = new Date()): number {
  const dia = new Date(now.toLocaleString('en-US', { timeZone: 'America/Santiago' })).getDay();
  return (4 - dia + 7) % 7;
}

/** «hoy», «mañana» o «en 3 días» para un vencimiento. Si ya pasó: «venció hace 2 días». */
export function vencimiento(iso?: string | null, now = Date.now()): { texto: string; tono: 'verde' | 'ambar' | 'rojo' } {
  if (!iso) return { texto: 'sin fecha límite', tono: 'verde' };
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return { texto: 'sin fecha límite', tono: 'verde' };
  const horas = (t - now) / 3_600_000;
  if (horas < 0) {
    const dias = Math.floor(-horas / 24);
    return { texto: dias < 1 ? 'venció hoy' : `venció hace ${dias} ${dias === 1 ? 'día' : 'días'}`, tono: 'rojo' };
  }
  if (horas < 24) return { texto: 'vence hoy', tono: 'ambar' };
  if (horas < 48) return { texto: 'vence mañana', tono: 'ambar' };
  return { texto: `vence en ${Math.floor(horas / 24)} días`, tono: 'verde' };
}
