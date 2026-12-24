import apiClient from './client';

/**
 * Pedidos de Administración contable: suscripciones a planes, compras de la Tiendita y las boletas que faltan,
 * juntas por perfil (rutas bajo /administration, con super administrador o el permiso contable).
 */

export type PerfilCuenta = 'TIENDA' | 'TALLER' | 'AUTOMOTORA' | 'COMPRADOR';

export interface Suscripcion {
  id: number;
  perfil: 'TIENDA' | 'TALLER' | 'GARAGE' | 'AUTOMOTORA';
  duenoId: number;
  nombre: string | null;
  email: string | null;
  planCodigo: string | null;
  planNombre: string | null;
  estado: 'PENDIENTE' | 'PRUEBA' | 'ACTIVA' | 'IMPAGA' | 'PAUSADA' | 'CANCELADA';
  inscripcion: number | null;
  mensualidad: number | null;
  dentroCupo: boolean | null;
  primerCobro: string | null;
  descuentoHasta: string | null;
  tarjeta: string | null;
  aceptadaAt: string | null;
  activadaAt: string | null;
  bajaSolicitadaAt: string | null;
  bajaMotivo: string | null;
  cobrosPagados: number;
  totalPagado: number;
  ultimoPago: string | null;
  porFacturar: number;
  montoPorFacturar: number;
}

export interface CompraExtra {
  id: number;
  codigo: string;
  perfil: PerfilCuenta;
  duenoId: number;
  nombre: string | null;
  email: string | null;
  extraCodigo: string;
  extraNombre: string;
  categoria: string;
  cantidad: number;
  periodo: string | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  monto: number;
  estado: string;
  metodoPago: string | null;
  costoPasarela: number | null;
  pagadoAt: string | null;
  createdAt: string;
  documentoTipo: string | null;
  documentoFolio: string | null;
  documentoFechaEmision: string | null;
  porFacturar: boolean;
  /** Compras pagadas juntas en la Tiendita comparten carrito (TDT-…). */
  carrito: string | null;
  /** Lo que pidió al pagar: BOLETA o FACTURA (con sus datos, que «Boletas pendientes» ya sugiere). */
  documentoSolicitado: string | null;
  /** Dónde usa lo comprado por uso: REPUESTO:id, ENCARGO:id o FALLA:id, y su nombre. */
  usadoEn: string | null;
  usadoDetalle: string | null;
}

export interface ItemPendiente {
  /** PLAN_TIENDA-id, PLAN_TALLER-id, PLAN_GARAGE-id (también los de automotora) o EXTRA-id. */
  clave: string;
  origen: 'PLAN' | 'EXTRA';
  concepto: string;
  detalle: string;
  monto: number;
  pagadoAt: string | null;
}

export interface PerfilPendiente {
  perfil: PerfilCuenta;
  duenoId: number;
  nombre: string | null;
  email: string | null;
  rut: string | null;
  cantidad: number;
  total: number;
  desde: string | null;
  items: ItemPendiente[];
}

export interface SugerenciaAgrupada {
  tipo: 'FACTURA' | 'BOLETA';
  rut: string | null;
  razonSocial: string | null;
  email: string | null;
  giro: string | null;
  direccion: string | null;
  detalle: string[];
  neto: number;
  iva: number;
  total: number;
  nombre: string | null;
}

export async function getSuscripciones() {
  const { data } = await apiClient.get<Suscripcion[]>('/administration/suscripciones');
  return data;
}

export async function getComprasExtra() {
  const { data } = await apiClient.get<CompraExtra[]>('/administration/compras-extra');
  return data;
}

export async function getUrlDocumentoExtra(compraId: number) {
  const { data } = await apiClient.get<{ url: string }>(`/administration/compras-extra/${compraId}/documento/url`);
  return data.url;
}

export async function getBoletasPendientes() {
  const { data } = await apiClient.get<PerfilPendiente[]>('/administration/boletas-pendientes');
  return data;
}

export async function getSugerenciaAgrupada(perfil: PerfilCuenta, duenoId: number, items: string[]) {
  const { data } = await apiClient.get<SugerenciaAgrupada>(`/administration/boletas-pendientes/${perfil}/${duenoId}/sugerencia`, {
    params: { items: items.join(',') },
  });
  return data;
}

/** Un documento por todo lo elegido. El `Content-Type` es obligatorio: sin él axios manda el FormData como JSON. */
export async function registrarDocumentoAgrupado(perfil: PerfilCuenta, duenoId: number, form: FormData): Promise<void> {
  await apiClient.post(`/administration/boletas-pendientes/${perfil}/${duenoId}/documento`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

export const ETIQUETA_PERFIL: Record<PerfilCuenta, string> = {
  TIENDA: 'Tienda',
  TALLER: 'Taller',
  AUTOMOTORA: 'Automotora',
  COMPRADOR: 'Comprador',
};

// ------------------------------------------------------------------ peticiones de reel (Gestión de Confianza)

export type EstadoReel = 'NUEVA' | 'EN_PRODUCCION' | 'POR_APROBAR' | 'PUBLICADA' | 'CANCELADA';

export interface PeticionReel {
  id: number;
  codigo: string;
  perfil: PerfilCuenta;
  /** La tienda (proveedor) o el usuario. */
  duenoId: number;
  /** Con qué id se abre su ficha en Confianza; null en un comprador. */
  fichaId: number | null;
  usuarioId: number;
  nombre: string | null;
  email: string | null;
  rut: string | null;
  extraCodigo: string;
  extraNombre: string;
  cantidad: number;
  periodo: string | null;
  monto: number;
  metodoPago: string | null;
  pagadoAt: string | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  solicitud: string | null;
  estado: EstadoReel;
  notas: string | null;
  link: string | null;
  responsable: string | null;
  actualizadaAt: string | null;
  publicadaAt: string | null;
  /** Lo que se lee bajo el círculo de su perfil. */
  titulo?: string | null;
}

export async function getPeticionesReel() {
  const { data } = await apiClient.get<PeticionReel[]>('/sellers/reels');
  return Array.isArray(data) ? data : [];
}

export async function actualizarPeticionReel(id: number, cambio: { estado: EstadoReel; notas: string | null; link: string | null; titulo: string | null }) {
  const { data } = await apiClient.patch<PeticionReel>(`/sellers/reels/${id}`, cambio);
  return data;
}

/** Lo que alumbra el menú y el tab: reels pagados sin tomar, los abiertos y desde cuándo espera el más antiguo. */
export interface AlertaReels {
  nuevas: number;
  abiertas: number;
  nuevaMasAntigua: string | null;
}

export async function getAlertaReels() {
  const { data } = await apiClient.get<AlertaReels>('/sellers/reels/alerta');
  return data;
}
