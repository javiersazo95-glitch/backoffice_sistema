import apiClient from './client';
import { previewDocument } from './capturers';

/** Reclamo de un auto que ya está en el Garage de otra cuenta, o certificado de dueño que no se validó solo (`/api/v1/sellers/vehicle-claims`). */
export type VehicleClaimStatus = 'ESPERANDO_RESPUESTA' | 'POR_REVISAR' | 'APROBADO' | 'RECHAZADO' | 'CANCELADO';
export type VehicleClaimFilter = 'ABIERTAS' | 'RESUELTAS';

export interface VehicleClaim {
  id: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  estado: VehicleClaimStatus;
  creadoAt: string;
  /** Hasta cuándo puede responder la cuenta que tiene el auto (48 h). */
  respondeHasta: string;
  respuesta: 'ENTREGA' | 'DISPUTA' | null;
  respuestaDetalle: string | null;
  respondidaAt: string | null;
  certificadoFecha: string | null;
  /** Para comprobarlo en registrocivil.cl. */
  certificadoFolio: string | null;
  /** Cómo salió la firma electrónica del PDF; nulo en los casos antiguos. */
  certificadoFirma: 'VALIDA' | 'PRUEBA' | 'SIN_FIRMA' | 'DESCONOCIDA' | null;
  /** El certificado menciona un encargo por robo; ausente si el servidor aún no lo informa. */
  certificadoEncargo?: boolean;
  /** Ya tiene el auto: solo se revisa su certificado de dueño, el auto no cambia de Garage. */
  verificacion: boolean;
  solicitante: { id: number; nombre: string; email: string };
  actual: { id: number; nombre: string; email: string; verificado: boolean };
  notas: string | null;
  resueltoAt: string | null;
}

const BASE = '/sellers/vehicle-claims';

export async function listVehicleClaims(estado: VehicleClaimFilter): Promise<VehicleClaim[]> {
  const response = await apiClient.get<VehicleClaim[]>(BASE, { params: { estado } });
  return Array.isArray(response.data) ? response.data : [];
}

export async function approveVehicleClaim(id: number): Promise<VehicleClaim> {
  return (await apiClient.post<VehicleClaim>(`${BASE}/${id}/aprobar`)).data;
}

export async function rejectVehicleClaim(id: number, notas: string): Promise<VehicleClaim> {
  return (await apiClient.post<VehicleClaim>(`${BASE}/${id}/rechazar`, { notas })).data;
}

export async function viewVehicleClaimCertificate(id: number) {
  return previewDocument(`${BASE}/${id}/certificado`);
}
