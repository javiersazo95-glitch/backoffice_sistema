import apiClient from './client';
import type { PerfilCuenta } from './pedidosCuenta';

/** Un reel que se muestra (o se mostró). Sin `perfil` es de RepuesTop y va al inicio de la web. */
export interface ReelPublicado {
  id: number;
  perfil: PerfilCuenta | null;
  usuarioId: number | null;
  nombre: string | null;
  compraId: number | null;
  titulo: string;
  link: string;
  imagenUrl: string;
  /** Hasta cuándo sale también en el inicio, si pagó por eso. */
  inicioHasta: string | null;
  visible: boolean;
  publicadoPor: string | null;
  publicadoAt: string;
}

export interface NegocioReel {
  usuarioId: number;
  perfil: PerfilCuenta;
  nombre: string;
  comuna: string | null;
}

/** Lo que cabe bajo el círculo del perfil; el servidor valida lo mismo. */
export const LARGO_TITULO_REEL = 24;

const YOUTUBE = /^https:\/\/((www\.|m\.)?youtube\.com\/(shorts|embed|live)\/|(www\.|m\.)?youtube\.com\/watch\?\S*v=|youtu\.be\/)[\w-]{11}/;
export const esEnlaceYoutube = (link: string) => YOUTUBE.test(link.trim());

export async function getReelsPublicados() {
  const { data } = await apiClient.get<ReelPublicado[]>('/sellers/reels/publicados');
  return Array.isArray(data) ? data : [];
}

export async function agregarReel(nuevo: { usuarioId: number | null; titulo: string | null; link: string }) {
  const { data } = await apiClient.post<ReelPublicado>('/sellers/reels/publicados', nuevo);
  return data;
}

export async function cambiarReel(id: number, cambio: { titulo?: string; visible?: boolean }) {
  const { data } = await apiClient.patch<ReelPublicado>(`/sellers/reels/publicados/${id}`, cambio);
  return data;
}

export async function buscarNegociosReel(texto: string) {
  const { data } = await apiClient.get<NegocioReel[]>('/sellers/reels/negocios', { params: { texto } });
  return Array.isArray(data) ? data : [];
}
