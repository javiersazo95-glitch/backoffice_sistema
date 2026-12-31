import apiClient from './client';

export type EstadoPlan =
  | 'ANTERIOR' | 'PLAN_GRATIS' | 'POR_ACTIVAR' | 'EN_GRATIS' | 'AL_DIA' | 'CON_DEUDA' | 'CON_PLAZO' | 'EN_PAUSA' | 'EN_BAJA';

/** Estado de la etiqueta de plan, igual para tiendas, talleres, automotoras y compradores. */
export type EstadoEtiquetaPlan =
  | 'SIN_COBRO' | 'CONDICIONES_ANTERIORES' | 'POR_ACTIVAR' | 'GRATIS' | 'PRUEBA' | 'AL_DIA' | 'CANCELADO' | 'IMPAGO' | 'PAUSADO' | 'EN_BAJA';

/** El plan de una cuenta en una línea (`EtiquetaPlanDTO`). Un servidor antiguo no lo manda. */
export interface EtiquetaPlanCuenta {
  estado: EstadoEtiquetaPlan;
  planCodigo?: string | null;
  planNombre?: string | null;
  /** Según el estado: próximo cobro, último día con el plan, fin del plazo para pagar o de los días iguales. */
  fecha?: string | null;
  dias?: number | null;
  canceladaAt?: string | null;
  cancelacionMotivo?: string | null;
}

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
  /** Tiendas en el plan Gratis; no llega de un servidor antiguo. */
  planGratis?: number;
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
export type PerfilCobro = 'tienda' | 'taller';

/** Los cobros de tiendas y de talleres tienen el mismo recorrido (I7 e I16/T5), cada uno en su ruta. */
const rutaCobros = (perfil: PerfilCobro) => (perfil === 'taller' ? '/administration/cobros-taller' : '/administration/cobros-tienda');

export async function getSugerenciaDocumentoCobro(cobroId: number, perfil: PerfilCobro = 'tienda') {
  const { data } = await apiClient.get<SugerenciaDocumentoCobro>(`${rutaCobros(perfil)}/${cobroId}/documento/sugerencia`);
  return data;
}

/**
 * Carga el documento emitido y se lo despacha a la tienda. El `Content-Type` es obligatorio: sin él axios
 * serializa el FormData a JSON y el PDF no sale del navegador (mismo cuidado que las recargas de Monedas).
 */
export async function registrarDocumentoCobro(cobroId: number, form: FormData, perfil: PerfilCobro = 'tienda'): Promise<void> {
  await apiClient.post(`${rutaCobros(perfil)}/${cobroId}/documento`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

/** Enlace de descarga de un solo uso del documento ya cargado. */
export async function getUrlDocumentoCobro(cobroId: number, perfil: PerfilCobro = 'tienda') {
  const { data } = await apiClient.get<{ url: string }>(`${rutaCobros(perfil)}/${cobroId}/documento/url`);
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

export type EstadoPlanTaller = 'PRUEBA' | 'ACTIVA' | 'IMPAGA' | 'PAUSADA';

export interface CobroPlanTaller {
  id: number;
  concepto: 'INSCRIPCION' | 'MENSUALIDAD';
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

/** El plan de un taller en su ficha (I16): vacío el estado si nunca lo activó. */
export interface PlanTaller {
  usuarioId: number;
  estado?: EstadoPlanTaller | null;
  mensualidad?: number | null;
  primerCobro?: string | null;
  plazoHasta?: string | null;
  dentroCupo?: boolean | null;
  tarjeta?: string | null;
  activadaAt?: string | null;
  bajaMotivo?: string | null;
  bajaSolicitadaAt?: string | null;
  cobros: CobroPlanTaller[];
  acciones: { darPlazo: boolean; extender: boolean; plazoDias: number; mesesMaximos: number };
}

export async function getPlanTaller(usuarioId: number) {
  const { data } = await apiClient.get<PlanTaller>(`/sellers/workshops/${usuarioId}/plan`);
  return data;
}

/** Dar plazo o sumar meses sin mensualidad al plan de un taller (solo super administrador, con motivo). */
export async function aplicarAccionPlanTaller(usuarioId: number, accion: AccionPlan, cuerpo: { motivo: string; meses?: number }) {
  const { data } = await apiClient.post<PlanTaller>(`/backoffice/planes/talleres/${usuarioId}/${accion}`, cuerpo);
  return data;
}

/** Un cobro pagado al que aún falta emitirle su factura o boleta, de una tienda o de un taller. */
export interface CobroPorFacturar {
  cobroId: number;
  perfil: PerfilCobro;
  /** Proveedor (tienda) o usuario (taller). */
  duenoId: number;
  nombre: string | null;
  concepto: 'IMPLEMENTACION' | 'INSCRIPCION' | 'MENSUALIDAD';
  total: number;
  pagadoAt: string | null;
}

type FilaTienda = { cobroId: number; proveedorId: number; tienda: string | null; concepto: CobroPorFacturar['concepto']; total: number; pagadoAt: string | null };
type FilaTaller = { cobroId: number; usuarioId: number; taller: string | null; concepto: CobroPorFacturar['concepto']; total: number; pagadoAt: string | null };

/** Junta los pendientes de tiendas y de talleres, el pago más antiguo primero. */
export async function getCobrosPorFacturar(): Promise<CobroPorFacturar[]> {
  const [tiendas, talleres] = await Promise.all([
    apiClient.get<FilaTienda[]>('/administration/cobros-tienda/por-facturar'),
    apiClient.get<FilaTaller[]>('/administration/cobros-taller/por-facturar'),
  ]);
  return [
    ...tiendas.data.map((f) => ({ cobroId: f.cobroId, perfil: 'tienda' as const, duenoId: f.proveedorId, nombre: f.tienda, concepto: f.concepto, total: f.total, pagadoAt: f.pagadoAt })),
    ...talleres.data.map((f) => ({ cobroId: f.cobroId, perfil: 'taller' as const, duenoId: f.usuarioId, nombre: f.taller, concepto: f.concepto, total: f.total, pagadoAt: f.pagadoAt })),
  ].sort((a, b) => (a.pagadoAt ?? '').localeCompare(b.pagadoAt ?? ''));
}

export interface MarketingPlan {
  proveedorId: number;
  tienda: string;
  plan: string;
  publicacionesDebidas: number;
  reelsDebidos: number;
  pautaDebida: boolean;
  /** En un taller o una automotora, proveedorId es el id de su cuenta y «tienda» su nombre. */
  taller?: boolean;
  automotora?: boolean;
  publicaciones: number;
  reels: number;
  pauta: boolean;
}

export async function getMarketingPlanes(mes: string): Promise<MarketingPlan[]> {
  const response = await apiClient.get<MarketingPlan[]>('/administration/marketing-planes', { params: { mes } });
  return response.data;
}

export async function anotarMarketingPlan(fila: MarketingPlan, mes: string, hecho: Partial<MarketingPlan>): Promise<void> {
  const cuenta = fila.automotora ? `automotoras/${fila.proveedorId}` : fila.taller ? `talleres/${fila.proveedorId}` : `${fila.proveedorId}`;
  await apiClient.put(`/administration/marketing-planes/${cuenta}`, hecho, { params: { mes } });
}
