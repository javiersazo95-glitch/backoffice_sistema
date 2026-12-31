import apiClient from './client';

/** Espejo de AccesoCuentaDTO del backend. `conClave` es false en las cuentas que solo entran con Google. */
export interface AccesoCuentaResponse {
  conClave: boolean;
  bloqueada: boolean;
  bloqueadaDesde: string | null;
  ultimoEnlaceAt: string | null;
}

/** El correo llega enmascarado: el operador nunca ve el enlace. */
export interface ReinicioClaveEnviado {
  enviadoA: string;
  venceAt: string;
}

export async function getAccesoCuenta(usuarioId: number): Promise<AccesoCuentaResponse> {
  const response = await apiClient.get<AccesoCuentaResponse>(`/sellers/accounts/${usuarioId}/access`);
  return response.data;
}

export async function enviarReinicioClave(usuarioId: number, motivo: string): Promise<ReinicioClaveEnviado> {
  const response = await apiClient.post<ReinicioClaveEnviado>(`/sellers/accounts/${usuarioId}/password-reset`, { motivo });
  return response.data;
}
