import apiClient from './client';

// Concursos de la Comunidad (ComunidadConcursosAdmin).
export type ConcursoSituacion = 'BORRADOR' | 'PROXIMO' | 'VIGENTE' | 'EN_REVISION' | 'FINALIZADO' | 'CANCELADO';

export interface ConcursoDatos {
  titulo: string;
  premio: string;
  descripcion: string;
  bases: string;
  iniciaEn: string;
  terminaEn: string;
  soloCompradores: boolean;
  /** Imagen del premio que se ve en la tarjeta de la app (ruta que devuelve subirImagenConcurso). */
  imagenUrl?: string | null;
  /** Valor del premio en pesos: se muestra en el detalle y suma en "en premios entregados". */
  premioValor?: number | null;
}

export interface ConcursoFicha extends ConcursoDatos {
  id: number;
  situacion: ConcursoSituacion;
  participaciones: number;
  creadoPor: string;
  publicadoPor?: string | null;
  motivoCancelacion?: string | null;
  ganadorPublicacionId?: number | null;
  ganadorNombre?: string | null;
  ganadorEmail?: string | null;
  ganadorMetodo?: 'ELEGIDO' | 'SORTEO' | null;
  ganadorElegidoPor?: string | null;
  ganadorElegidoEn?: string | null;
}

export interface ConcursoParticipante {
  publicacionId: number;
  titulo: string;
  autorNombre: string;
  autorEmail?: string | null;
  meGusta: number;
  comentarios: number;
  creadoEn: string;
}

const base = '/reports/comunidad/concursos';

export async function getConcursos(): Promise<ConcursoFicha[]> {
  return (await apiClient.get<ConcursoFicha[]>(base)).data;
}

export async function guardarConcurso(id: number | null, datos: ConcursoDatos): Promise<ConcursoFicha> {
  const response = id == null
    ? await apiClient.post<ConcursoFicha>(base, datos)
    : await apiClient.put<ConcursoFicha>(`${base}/${id}`, datos);
  return response.data;
}

/** Sube la imagen del premio (JPG o PNG, hasta 5 MB) y devuelve la ruta para guardar en el concurso. */
export async function subirImagenConcurso(archivo: File): Promise<string> {
  const form = new FormData();
  form.append('imagen', archivo);
  // El Content-Type es obligatorio: con el application/json por defecto, axios serializa el FormData a JSON.
  const response = await apiClient.post<{ url: string }>(`${base}/imagen`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return response.data.url;
}

export async function publicarConcurso(id: number): Promise<ConcursoFicha> {
  return (await apiClient.post<ConcursoFicha>(`${base}/${id}/publicar`)).data;
}

export async function cancelarConcurso(id: number, motivo: string): Promise<ConcursoFicha> {
  return (await apiClient.post<ConcursoFicha>(`${base}/${id}/cancelar`, { motivo })).data;
}

export async function getParticipantes(id: number): Promise<ConcursoParticipante[]> {
  return (await apiClient.get<ConcursoParticipante[]>(`${base}/${id}/participantes`)).data;
}

export async function elegirGanador(id: number, publicacionId: number | null, sorteo: boolean): Promise<ConcursoFicha> {
  return (await apiClient.post<ConcursoFicha>(`${base}/${id}/ganador`, { publicacionId, sorteo })).data;
}
