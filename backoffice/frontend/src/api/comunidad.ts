import apiClient from './client';

// Moderacion de la Comunidad (ComunidadBackofficeController, bajo /reports: Mediacion y Confianza).
export type ComunidadTipo = 'publicacion' | 'comentario' | 'venta';
export type ComunidadFiltro = 'TODAS' | 'VISIBLE' | 'OCULTA' | 'DESTACADAS';
export type ComunidadEstado = 'VISIBLE' | 'OCULTA' | 'ELIMINADA';

export interface ComunidadFila {
  id: number;
  titulo: string;
  autorNombre: string;
  autorEmail?: string | null;
  perfil: 'COMPRADOR' | 'TIENDA' | 'TALLER';
  estado: ComunidadEstado;
  destacada: boolean;
  reportes: number;
  comentarios: number;
  creadoEn: string;
}

export interface ComunidadLista {
  items: ComunidadFila[];
  total: number;
  paginas: number;
}

export interface ComunidadDetalle {
  tipo: ComunidadTipo;
  id: number;
  publicacionId: number | null;
  titulo?: string | null;
  texto: string;
  fotos: string[];
  autorId: number;
  autorNombre: string;
  autorEmail?: string | null;
  perfil: 'COMPRADOR' | 'TIENDA' | 'TALLER';
  estado: ComunidadEstado;
  destacada: boolean;
  autorSuspendido: boolean;
  reportes: number;
  creadoEn: string;
  revisadoPor?: string | null;
  revisadoEn?: string | null;
  motivoRevision?: string | null;
}

const ruta = (tipo: ComunidadTipo, id: number) => `/reports/comunidad/${tipo}/${encodeURIComponent(String(id))}`;

export async function getPublicaciones(filtro: ComunidadFiltro, q: string, pagina: number): Promise<ComunidadLista> {
  const response = await apiClient.get<ComunidadLista>('/reports/comunidad/publicaciones', { params: { filtro, q, pagina } });
  return response.data;
}

export async function getContenido(tipo: ComunidadTipo, id: number): Promise<ComunidadDetalle> {
  return (await apiClient.get<ComunidadDetalle>(ruta(tipo, id))).data;
}

export async function ocultarContenido(tipo: ComunidadTipo, id: number, motivo: string): Promise<ComunidadDetalle> {
  return (await apiClient.post<ComunidadDetalle>(`${ruta(tipo, id)}/ocultar`, { motivo })).data;
}

export async function restaurarContenido(tipo: ComunidadTipo, id: number): Promise<ComunidadDetalle> {
  return (await apiClient.post<ComunidadDetalle>(`${ruta(tipo, id)}/restaurar`)).data;
}

export async function destacarPublicacion(id: number, destacada: boolean): Promise<ComunidadDetalle> {
  return (await apiClient.post<ComunidadDetalle>(`/reports/comunidad/publicaciones/${id}/destacar`, { destacada })).data;
}

export async function suspenderAutor(usuarioId: number, suspendido: boolean, motivo?: string): Promise<void> {
  await apiClient.post(`/reports/comunidad/autores/${usuarioId}/suspension`, { suspendido, motivo });
}
