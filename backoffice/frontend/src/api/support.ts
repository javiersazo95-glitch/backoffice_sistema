import apiClient from './client';
import type { PageResponse } from '@/types/common'; // Aseguramos usar tipos del backoffice

export type TicketCategory = 'FALLA_TECNICA' | 'SOLICITUD_AYUDA' | 'CONSULTA';
export type ReporterType = 'COMPRADOR' | 'VENDEDOR' | 'INTERNO';
export type TicketPriority = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAJA';
export type TicketPlatform = 'ADMINISTRACION_CONTABLE' | 'MEDIACION_CONFIANZA' | 'APP_MOBILE' | 'SOPORTE' | 'SITIO_WEB';
export type TicketStatus =
  | 'ABIERTO'
  | 'EN_PROCESO'
  | 'PENDIENTE_VENDEDOR'
  | 'PENDIENTE_COMPRADOR'
  | 'SLA_VENCIDO'
  | 'RESUELTO'
  | 'CERRADO'
  | 'CANCELADO';

export interface SupportWorkspaceResponse {
  module: string;
  status: string;
  views: string[];
  newTickets: number;
  openTickets: number;
  urgentTickets: number;
  expiredSlaTickets: number; // Mapeado a tickets resueltos en el backend
  totalTickets: number;
  technicalFailureTickets: number;
  helpRequestTickets: number;
  inquiryTickets: number;
  buyerReporterTickets: number;
  sellerReporterTickets: number;
  internalReporterTickets: number;
  accountingPlatformTickets: number;
  trustPlatformTickets: number;
  mobilePlatformTickets: number;
  // Contadores de urgencia (backend nuevo); el resumen los calcula en el navegador si faltan.
  unansweredTickets?: number;
  unansweredOver24h?: number;
  slaBreachedTickets?: number;
  resolvedTickets?: number;
  supportPlatformTickets?: number;
  webPlatformTickets?: number;
  noPlatformTickets?: number;
  qaPendingTickets?: number;
}

export interface TicketResponse {
  id: number;
  externalId: string;
  sellerId?: number;
  sellerName?: string;
  sellerFounder?: boolean;
  /** Plan con atención prioritaria y ticket abierto: el servidor lo pone primero. */
  priorityAttention?: boolean;
  status: TicketStatus;
  priority: TicketPriority;
  category: TicketCategory;
  reporterType: ReporterType;
  platform?: TicketPlatform;
  reporterName: string;
  /** Foto de perfil de quien reporta (comprador, tienda o captador). */
  reporterPhoto?: string | null;
  correoContacto?: string;
  telefonoContacto?: string;
  regionContacto?: string;
  comunaContacto?: string;
  sla?: string;
  reason: string;
  orderId?: string;
  lastMessage?: string;
  nextAction?: string;
  supportResponse?: string;
  responseRead?: boolean;
  respondedAt?: string;
  origin?: string;
  documentoUrl?: string;
  entorno?: string;
  createdAt: string;
  updatedAt: string;
  /** Dueño del ticket; sin él ni correo de contacto es un ticket interno (falla automática). */
  userId?: number;
  /** O36: cuándo soporte lo marcó resuelto y cuándo se cierra solo si el cliente no responde. */
  resolvedAt?: string;
  autoCloseAt?: string;
  /** O36: cierre registrado. closedBy: USUARIO, SOPORTE o SISTEMA. */
  closedAt?: string;
  closeReason?: string;
  closedBy?: 'USUARIO' | 'SOPORTE' | 'SISTEMA' | string;
}

export interface TicketMessage {
  id: number;
  autorTipo: 'USUARIO' | 'SOPORTE';
  autorNombre?: string;
  autorRol?: string;
  autorAvatarUrl?: string;
  mensaje: string;
  createdAt: string;
}

export interface TicketAttachment {
  id: number;
  url: string;
  nombreArchivo?: string;
  descripcion?: string;
  createdAt: string;
}

export interface GetTicketsParams {
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  platform?: TicketPlatform;
  excludeClosed?: boolean;
  page?: number;
  size?: number;
}

export interface CreateTicketData {
  reason: string;
  lastMessage: string;
  category: TicketCategory;
  priority: TicketPriority;
  reporterType: ReporterType;
  reporterName: string;
  /** Foto de perfil de quien reporta (comprador, tienda o captador). */
  reporterPhoto?: string | null;
  sellerId?: number | null;
  platform?: TicketPlatform | null;
  contexto?: string;
  origen?: string;
  documentoUrl?: string;
  entorno?: string;
}

export interface UpdateTicketStatusData {
  status: TicketStatus;
  nextAction?: string;
  documentoUrl?: string;
}

export async function getWorkspace(): Promise<SupportWorkspaceResponse> {
  const response = await apiClient.get<SupportWorkspaceResponse>('/support/workspace');
  return response.data;
}

export async function getTickets(params?: GetTicketsParams): Promise<PageResponse<TicketResponse>> {
  const response = await apiClient.get<PageResponse<TicketResponse>>('/support/tickets', { params });
  return response.data;
}

export async function getQaReports(params?: Omit<GetTicketsParams, 'category'>): Promise<PageResponse<TicketResponse>> {
  const response = await apiClient.get<PageResponse<TicketResponse>>('/support/tickets/qa-reports', { params });
  return response.data;
}

export async function getTicketById(id: number): Promise<TicketResponse> {
  const response = await apiClient.get<TicketResponse>(`/support/tickets/${id}`);
  return response.data;
}

export async function createTicket(data: CreateTicketData): Promise<TicketResponse> {
  const response = await apiClient.post<TicketResponse>('/support/tickets', data);
  return response.data;
}

export async function updateTicketStatus(id: number, data: UpdateTicketStatusData): Promise<TicketResponse> {
  const response = await apiClient.patch<TicketResponse>(`/support/tickets/${id}/status`, data);
  return response.data;
}

export async function getTicketMessages(ticketId: number): Promise<TicketMessage[]> {
  const response = await apiClient.get<TicketMessage[]>(`/support/tickets/${ticketId}/messages`);
  return response.data;
}

export async function getTicketAttachments(ticketId: number): Promise<TicketAttachment[]> {
  const response = await apiClient.get<TicketAttachment[]>(`/support/tickets/${ticketId}/attachments`);
  return response.data;
}

export async function sendTicketMessage(ticketId: number, data: { autorTipo: string; autorNombre?: string; mensaje: string }): Promise<TicketMessage> {
  const response = await apiClient.post<TicketMessage>(`/support/tickets/${ticketId}/messages`, data);
  return response.data;
}

export async function uploadDocument(file: File, folder: string = 'qa-docs'): Promise<{ url: string; path: string; filename?: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<{ url: string; path: string; filename?: string }>('/uploads/upload', formData, {
    params: { folder },
    headers: { 'Content-Type': undefined },
  });
  return response.data;
}

/** Operador de soporte al que se puede asignar un ticket. */
export interface SupportAssignee {
  id: number;
  fullName: string;
  email: string;
  initials: string;
}

/**
 * Operadores con area SOPORTE activa, para el selector de asignado de un ticket.
 *
 * Endpoint de minimo privilegio: hereda la autorizacion de /support/**, asi que un operador de
 * soporte puede consultarlo. Sustituye a /backoffice/permissions/users, que el backend restringio
 * a SUPER_ADMIN y devolvia ademas permisos, rol y estado de invitacion, datos que esta pantalla
 * no necesita.
 */
export async function listSupportAssignees(): Promise<SupportAssignee[]> {
  const response = await apiClient.get<SupportAssignee[]>('/support/assignees');
  return response.data;
}

/** Tienda tal como la devuelve `GET /support/tiendas`, para el selector del ticket nuevo. */
export interface SupportStore {
  id: number;
  nombreTienda: string;
  rut: string | null;
  email: string | null;
  estado: string;
}

/**
 * Busqueda de tiendas bajo /support/**: un operador que solo tiene Soporte recibia 403 en
 * /sellers (que exige Mediacion y Confianza) y el selector "Tienda asociada" salia vacio.
 */
export async function getSupportStores(q?: string, size = 50): Promise<SupportStore[]> {
  const response = await apiClient.get<SupportStore[]>('/support/tiendas', { params: { q: q || undefined, size } });
  return response.data;
}
