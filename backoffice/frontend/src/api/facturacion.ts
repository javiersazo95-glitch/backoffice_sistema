import { useQuery } from '@tanstack/react-query';
import apiClient from './client';

/** Emisión de boletas, facturas y notas de crédito con el proveedor de facturación (bajo /administration/facturacion). */

export interface EstadoFacturacion {
  disponible: boolean;
  /** Los documentos no tienen validez tributaria. */
  prueba: boolean;
}

export interface DocumentoEmitido {
  tipo: 'BOLETA' | 'FACTURA' | 'NOTA_CREDITO';
  folio: string;
  fecha: string;
  prueba: boolean;
}

async function getEstadoFacturacion() {
  const { data } = await apiClient.get<EstadoFacturacion>('/administration/facturacion');
  return data;
}

/** Si no responde se comporta como apagada: queda la carga a mano de siempre. */
export function useFacturacion(): EstadoFacturacion {
  const { data } = useQuery({ queryKey: ['facturacion-estado'], queryFn: getEstadoFacturacion, staleTime: 60_000, retry: false });
  return { disponible: data?.disponible === true, prueba: data?.prueba === true };
}

export async function emitirBoletaAgrupada(perfil: string, duenoId: number,
  pedido: { items: string[]; tipo: string; rut: string | null; razonSocial: string | null }) {
  const { data } = await apiClient.post<DocumentoEmitido>(`/administration/facturacion/boletas-pendientes/${perfil}/${duenoId}`, pedido);
  return data;
}

export async function emitirComision(retiroId: number,
  pedido: { tipo: string; rut: string; razonSocial: string; email: string; detalle: string }) {
  const { data } = await apiClient.post<DocumentoEmitido>(`/administration/facturacion/retiros/${retiroId}`, pedido);
  return data;
}

export async function emitirNotaCredito(pedido: { pagoReembolsoId: number; monto: number | null }) {
  const { data } = await apiClient.post<DocumentoEmitido>('/administration/facturacion/notas-credito', pedido);
  return data;
}
