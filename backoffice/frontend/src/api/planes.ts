import apiClient from './client';

export type EstadoPlan =
  | 'ANTERIOR' | 'POR_ACTIVAR' | 'EN_GRATIS' | 'AL_DIA' | 'CON_DEUDA' | 'CON_PLAZO' | 'EN_PAUSA' | 'EN_BAJA';

export interface CobroPlan {
  id: number;
  concepto: 'IMPLEMENTACION' | 'MENSUALIDAD';
  estado: 'PENDIENTE' | 'PAGADO' | 'RECHAZADO' | 'ANULADO';
  monto: number;
  fecha?: string | null;
  periodoDesde?: string | null;
  periodoHasta?: string | null;
  /** Pagado y sin factura o boleta emitida. */
  porFacturar: boolean;
  documentoTipo?: 'FACTURA' | 'BOLETA' | null;
  documentoFolio?: string | null;
}

export interface PlanTienda {
  proveedorId: number;
  estado: EstadoPlan;
  planNombre?: string | null;
  mensualidad?: number | null;
  primerCobro?: string | null;
  plazoHasta?: string | null;
  dentroCupo?: boolean | null;
  tarjeta?: string | null;
  activadaAt?: string | null;
  garantiaMotivo?: string | null;
  garantiaSolicitadaAt?: string | null;
  bajaMotivo?: string | null;
  bajaSolicitadaAt?: string | null;
  cobros: CobroPlan[];
  acciones: { darPlazo: boolean; extender: boolean; plazoDias: number; mesesMaximos: number };
}

export interface ResumenPlanes {
  modeloActivo: boolean;
  cupoUsado: number;
  cupoTotal: number;
  porActivar: number;
  enGratis: number;
  alDia: number;
  conDeuda: number;
  /** Cobros pagados a los que aún falta emitirles su factura o boleta. */
  porFacturar: number;
}

export interface SugerenciaDocumentoCobro {
  tipo: 'FACTURA' | 'BOLETA';
  rut: string | null;
  razonSocial: string | null;
  email: string | null;
  giro: string | null;
  direccion: string | null;
  detalle: string;
  neto: number;
  iva: number;
  total: number;
  tienda: string | null;
}

export type AccionPlan = 'plazo' | 'extender';

export async function getPlanTienda(proveedorId: number) {
  const { data } = await apiClient.get<PlanTienda>(`/sellers/${proveedorId}/plan`);
  return data;
}

export async function getResumenPlanes() {
  const { data } = await apiClient.get<ResumenPlanes>('/backoffice/planes/resumen');
  return data;
}

export async function aplicarAccionPlan(proveedorId: number, accion: AccionPlan, cuerpo: { motivo: string; meses?: number }) {
  const { data } = await apiClient.post<PlanTienda>(`/backoffice/planes/${proveedorId}/${accion}`, cuerpo);
  return data;
}

/** Lo que hay que tipear en el Portal MIPYME para emitir el documento de un cobro. */
export async function getSugerenciaDocumentoCobro(cobroId: number) {
  const { data } = await apiClient.get<SugerenciaDocumentoCobro>(`/administration/cobros-tienda/${cobroId}/documento/sugerencia`);
  return data;
}

/**
 * Carga el documento emitido y se lo despacha a la tienda. El `Content-Type` es obligatorio: sin él axios
 * serializa el FormData a JSON y el PDF no sale del navegador (mismo cuidado que las recargas de Monedas).
 */
export async function registrarDocumentoCobro(cobroId: number, form: FormData): Promise<void> {
  await apiClient.post(`/administration/cobros-tienda/${cobroId}/documento`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/** Enlace de descarga de un solo uso del documento ya cargado. */
export async function getUrlDocumentoCobro(cobroId: number) {
  const { data } = await apiClient.get<{ url: string }>(`/administration/cobros-tienda/${cobroId}/documento/url`);
  return data.url;
}

export interface PasoGuiaInicio {
  clave: string;
  titulo: string;
  completo: boolean;
}

export interface GuiaInicio {
  completados: number;
  total: number;
  pasos: PasoGuiaInicio[];
}

/** Guía de inicio de una tienda (I10): los pasos que lleva y los que le faltan. */
export async function getGuiaInicioTienda(proveedorId: number) {
  const { data } = await apiClient.get<GuiaInicio>(`/sellers/${proveedorId}/guia-inicio`);
  return data;
}

export interface PreciosTiendas {
  codigo: string;
  nombre: string;
  moneda: string;
  implementacion: number;
  mensualidad: number;
  mesesGratis: number;
  cupoMesesGratis: number;
  diasGratisFueraCupo: number;
  garantiaMeses: number;
  cupoUsado: number;
}

export interface PreciosTalleres {
  moneda: string;
  activo: boolean;
  inscripcion: number;
  mensualidad: number;
  mesesGratis: number;
  cupo: number;
}

export interface PreciosPlanes {
  tiendas: PreciosTiendas;
  talleres: PreciosTalleres;
}

export interface CambioPreciosTiendas {
  implementacion: number;
  mensualidad: number;
  mesesGratis: number;
  cupoMesesGratis: number;
  diasGratisFueraCupo: number;
  garantiaMeses: number;
  motivo: string;
}

export interface CambioPreciosTalleres {
  inscripcion: number;
  mensualidad: number;
  mesesGratis: number;
  cupo: number;
  motivo: string;
}

/** Precios vigentes de los planes de tiendas y de talleres (solo super administrador). */
export async function getPreciosPlanes() {
  const { data } = await apiClient.get<PreciosPlanes>('/backoffice/planes/precios');
  return data;
}

export async function guardarPreciosTiendas(cuerpo: CambioPreciosTiendas) {
  const { data } = await apiClient.put<PreciosPlanes>('/backoffice/planes/precios/tiendas', cuerpo);
  return data;
}

export async function guardarPreciosTalleres(cuerpo: CambioPreciosTalleres) {
  const { data } = await apiClient.put<PreciosPlanes>('/backoffice/planes/precios/talleres', cuerpo);
  return data;
}
