import type { ConcursoDatos } from '@/api/concursos';

/** Los campos del formulario de concursos que pueden quedar en rojo. Coinciden con los que nombra el servidor. */
export type CampoConcurso = 'titulo' | 'premio' | 'descripcion' | 'bases' | 'iniciaEn' | 'terminaEn' | 'imagenUrl' | 'premioValor';

export type ErroresConcurso = Partial<Record<CampoConcurso, string>>;

/** Igual que el servidor (ComunidadConcursosAdmin.MIN_BASES). */
export const MIN_BASES = 200;

/** El orden en que se recorren los errores: el primero es al que se lleva la vista. */
export const ORDEN_CAMPOS: CampoConcurso[] = ['titulo', 'premio', 'premioValor', 'descripcion', 'imagenUrl', 'iniciaEn', 'terminaEn', 'bases'];

export const NOMBRE_CAMPO: Record<CampoConcurso, string> = {
  titulo: 'Título',
  premio: 'Premio',
  premioValor: 'Valor del premio',
  descripcion: 'Descripción corta',
  imagenUrl: 'Imagen del premio',
  iniciaEn: 'Comienza',
  terminaEn: 'Cierra',
  bases: 'Bases',
};

/** Cada texto entre corchetes que sigue en las bases ("[fecha]", "[monto]"), sin repetir, en el orden en que aparecen. */
export function pendientesEntreCorchetes(bases: string): string[] {
  const vistos: string[] = [];
  for (const m of bases.matchAll(/\[[^\]\n]{0,80}\]/g)) {
    if (!vistos.includes(m[0])) vistos.push(m[0]);
  }
  return vistos;
}

const largo = (valor: string | null | undefined) => (valor ?? '').replace(/\s+/g, ' ').trim().length;

/**
 * Lo que falta o hay que corregir, campo por campo, con las mismas reglas del servidor. Para guardar el borrador basta
 * con los datos básicos; para publicar, además, las bases completas (sin corchetes) y un cierre que no haya pasado.
 */
export function validarConcurso(datos: ConcursoDatos, paraPublicar: boolean, ahora = Date.now()): ErroresConcurso {
  const errores: ErroresConcurso = {};
  const texto = (campo: CampoConcurso, valor: string, maximo: number, que: string) => {
    const n = largo(valor);
    if (n === 0) errores[campo] = `Completa ${que}.`;
    else if (n > maximo) errores[campo] = `${que.charAt(0).toUpperCase()}${que.slice(1)} no puede superar ${maximo} caracteres.`;
  };
  texto('titulo', datos.titulo, 120, 'el título');
  texto('premio', datos.premio, 160, 'el premio');
  texto('descripcion', datos.descripcion, 300, 'la descripción');

  if (datos.premioValor != null && datos.premioValor < 0) errores.premioValor = 'El valor del premio no puede ser negativo.';

  if (!datos.iniciaEn) errores.iniciaEn = 'Indica cuándo comienza.';
  if (!datos.terminaEn) errores.terminaEn = 'Indica cuándo cierra.';
  else if (datos.iniciaEn && new Date(datos.terminaEn) <= new Date(datos.iniciaEn)) errores.terminaEn = 'El cierre debe ser posterior al inicio.';
  else if (paraPublicar && new Date(datos.terminaEn).getTime() <= ahora) errores.terminaEn = 'La fecha de cierre ya pasó.';

  const bases = datos.bases.trim();
  if (!bases) errores.bases = 'Escribe las bases del concurso.';
  else if (bases.length > 20_000) errores.bases = 'Las bases no pueden superar los 20.000 caracteres.';
  else if (paraPublicar) {
    const pendientes = pendientesEntreCorchetes(bases);
    if (bases.length < MIN_BASES) errores.bases = `Las bases están incompletas (mínimo ${MIN_BASES} caracteres).`;
    else if (pendientes.length > 0 || /[[\]]/.test(bases)) {
      errores.bases = pendientes.length > 0
        ? `Completa lo que está entre corchetes (${pendientes.length}): reemplaza cada uno por el dato real.`
        : 'Hay un corchete suelto en las bases: bórralo o complétalo.';
    }
  }
  return errores;
}

/** Los errores por campo que manda el servidor en `errors` ("campo::motivo"); vacío si no vienen así. */
export function erroresDelServidor(err: unknown): ErroresConcurso {
  const lista = (err as { response?: { data?: { errors?: unknown } } }).response?.data?.errors;
  const errores: ErroresConcurso = {};
  if (!Array.isArray(lista)) return errores;
  for (const item of lista) {
    if (typeof item !== 'string') continue;
    const [campo = '', ...resto] = item.split('::');
    if (resto.length > 0 && (ORDEN_CAMPOS as string[]).includes(campo)) errores[campo as CampoConcurso] = resto.join('::');
  }
  return errores;
}

export const hayErrores = (errores: ErroresConcurso) => Object.keys(errores).length > 0;
