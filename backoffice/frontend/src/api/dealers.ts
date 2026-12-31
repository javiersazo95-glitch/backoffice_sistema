import apiClient from './client';
import { getValidationDocument, previewDocument, saveDocument } from './capturers';
import type { ReportResponse } from '@/types/report';
import type { CompraExtra } from './pedidosCuenta';
import type { EtiquetaPlanCuenta } from './planes';

/** Expediente de una automotora (`AutomotoraDTOs.Respuesta` del backend, `/api/v1/sellers/dealers`). */
export type DealerStatus = 'SIN_SOLICITUD' | 'PENDIENTE' | 'POR_CORREGIR' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';

export interface DealerRecord {
  id: number;
  usuarioId: number;
  email: string | null;
  nombreFantasia: string;
  razonSocial: string | null;
  rutEmpresa: string | null;
  giro: string | null;
  responsable: string | null;
  regionId: number | null;
  region: string | null;
  comunaId: number | null;
  comuna: string | null;
  direccion: string | null;
  telefono: string | null;
  logoUrl: string | null;
  documentoIdentidadNombre: string | null;
  inicioActividadesNombre: string | null;
  patenteMunicipalNombre: string | null;
  estado: DealerStatus;
  notasRevision: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  /** Avisos de vehículos que tiene activos. */
  avisosActivos: number;
}

export type DealerDocumentType = 'identidad' | 'inicio-actividades' | 'patente-municipal';
/** Con notas: corregir, rechazar y suspender. Sin notas: aprobar y reactivar. */
export type DealerAction = 'aprobar' | 'corregir' | 'rechazar' | 'suspender' | 'reactivar';

const BASE = '/sellers/dealers';

/** Todos los expedientes enviados (el servidor deja fuera los que nunca se enviaron). */
export async function listDealers(): Promise<DealerRecord[]> {
  const response = await apiClient.get<DealerRecord[]>(BASE);
  return Array.isArray(response.data) ? response.data : [];
}

export async function decideDealer(id: number, action: DealerAction, notas = ''): Promise<DealerRecord> {
  const conNotas = action === 'corregir' || action === 'rechazar' || action === 'suspender';
  const response = await apiClient.post<DealerRecord>(`${BASE}/${id}/${action}`, conNotas ? { notas } : undefined);
  return response.data;
}

export async function viewDealerDocument(id: number, tipo: DealerDocumentType) {
  return previewDocument(`${BASE}/${id}/documents/${tipo}`);
}

export async function downloadDealerDocument(id: number, tipo: DealerDocumentType, nombre: string) {
  saveDocument(await getValidationDocument(`${BASE}/${id}/documents/${tipo}`), nombre);
}

// ------------------------------------------------------------------ seguimiento (Vendedores y talleres → Automotoras)


/** Una automotora en el listado de seguimiento (`GET /sellers/dealers/seguimiento`). */
export interface DealerTracking {
  automotora: DealerRecord;
  cuentaActiva: boolean;
  userProfileUrl: string | null;
  reportes: number;
  avisosActivos: number;
  avisosPausados: number;
  vendidos: number;
  comprasTiendita: number;
  montoTiendita: number;
  createdAt: string | null;
  ultimaActividad: string | null;
  plan?: EtiquetaPlanCuenta | null;
}

export interface DealerFleetAd {
  id: number;
  estado: string;
  precio: number | null;
  modalidad: string;
  publicadoEn: string | null;
  vendidoEn: string | null;
  diasPublicado: number;
  vistas: number;
  vistas7d: number;
  favoritos: number;
  preguntasSinResponder: number;
  ofertasActivas: number;
  mejorOferta: number | null;
  mensajesSinLeer: number;
  fotosPropias: boolean;
  mensajes: number;
  ofertasRecibidas: number;
}

export interface DealerFleetCar {
  garageVehiculoId: number;
  enGarage: boolean;
  titulo: string;
  patente: string | null;
  anio: number | null;
  km: number | null;
  imagenUrl: string | null;
  version: string | null;
  combustible: string | null;
  aviso: DealerFleetAd | null;
}

export interface DealerPanel {
  cupos: { vehiculos: number; vehiculosMax: number; avisos: number; avisosMax: number };
  conteos: { sinPublicar: number; publicados: number; pausados: number; vendidos: number };
  totales: {
    vistas: number; vistas7d: number; vistas30d: number; favoritos: number; preguntasSinResponder: number;
    ofertasPorResponder: number; mensajesSinLeer: number; mensajes: number; ofertasRecibidas: number;
  };
  flota: DealerFleetCar[];
}

export interface DealerProfileData {
  resumen: DealerTracking;
  /** null si la flota no se pudo armar: la ficha se muestra igual. */
  panel: DealerPanel | null;
  reportes: ReportResponse[];
  compras: CompraExtra[];
}

/** El padrón y la declaración con que respaldó un auto (`GET /sellers/dealers/{id}/papeles`). */
export interface DealerCarPapers {
  id: number;
  garageVehiculoId: number;
  patente: string;
  tipo: string;
  declaracion: string;
  subidoAt: string;
  /** Del certificado de anotaciones opcional: "YYYY-MM-DD". */
  certificadoFecha: string | null;
  certificadoFolio: string | null;
  /** false si después subió otro padrón del mismo auto. */
  vigente: boolean;
}

export async function getDealerPapers(id: number): Promise<DealerCarPapers[]> {
  const response = await apiClient.get<DealerCarPapers[]>(`${BASE}/${id}/papeles`);
  return Array.isArray(response.data) ? response.data : [];
}

export async function viewDealerPaper(id: number, papelesId: number) {
  return previewDocument(`${BASE}/${id}/papeles/${papelesId}`);
}

export async function getDealerTracking(): Promise<DealerTracking[]> {
  const response = await apiClient.get<DealerTracking[]>(`${BASE}/seguimiento`);
  return Array.isArray(response.data) ? response.data : [];
}

export async function getDealerProfile(id: number): Promise<DealerProfileData> {
  const response = await apiClient.get<DealerProfileData>(`${BASE}/${id}/ficha`);
  return response.data;
}
