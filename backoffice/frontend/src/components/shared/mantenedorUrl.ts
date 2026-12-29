import { MANTENEDOR_URL_FALLBACK } from '@/components/layout/navConfig';

/**
 * URL del Mantenedor común para los enlaces del shell. Vive fuera de `navConfig.ts` porque ese
 * archivo se copia a Backoffice_movil y allí `import.meta` no existe. Una variable vacía en el
 * `.env` cae también al dominio por defecto.
 *
 * El backoffice de dev abre siempre el mantenedor de dev: antes llevaba al de producción (29-dic).
 */
export const MANTENEDOR_URL: string = window.location.hostname.startsWith('dev-')
  ? 'https://dev-mantenedor.repuestop.cl'
  : (import.meta.env.VITE_MANTENEDOR_URL ?? '').trim() || MANTENEDOR_URL_FALLBACK;
