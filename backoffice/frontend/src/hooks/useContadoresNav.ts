import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useDashboardSummary } from '@/hooks/useDashboard';
import { hasBackofficePermission } from '@/hooks/usePermissions';
import { getBoletasPendientes } from '@/api/pedidosCuenta';
import * as mediationsApi from '@/api/mediations';
import { Role } from '@/types/auth';
import { useResumenCargaInventario } from '@/modules/support/cargaInventario/SoporteCargaInventarioView';
import { useLocation } from 'react-router-dom';
import { getAreaFromPath } from '@/components/layout/navConfig';

/**
 * Pendientes por entrada del menú, por ruta. Reutiliza consultas que ya existen (resumen de confianza, boletas
 * pendientes): si la consulta no está disponible o falla, la entrada simplemente no muestra número.
 */
export function useContadoresNav(): Record<string, number> {
  const { user } = useAuth();
  const esSuper = user?.role === Role.SUPER_ADMIN;
  // Cada área cuenta solo lo suyo: no se consulta nada de Administración estando en Confianza, ni al revés.
  const area = getAreaFromPath(useLocation().pathname);
  const confianza = area === 'confianza' && (esSuper || hasBackofficePermission(user, 'MEDIACION_CONFIANZA'));
  const admin = area === 'administracion' && (esSuper || hasBackofficePermission(user, 'ADMINISTRACION_CONTABLE'));
  const resumen = useDashboardSummary(confianza);
  const boletas = useQuery({ queryKey: ['nav', 'boletas-pendientes'], queryFn: getBoletasPendientes, enabled: admin, staleTime: 60_000, retry: false });

  // Mismo criterio que la lista de Mediaciones (activas y sin cuenta bloqueada), para que el número del menú coincida con la página.
  const mediaciones = useQuery({
    queryKey: ['nav', 'mediaciones-activas'],
    queryFn: async () => (await mediationsApi.getMediations({ activeOnly: true, blocked: false, page: 0, size: 1 })).totalElements,
    enabled: confianza,
    staleTime: 60_000,
    retry: false,
  });

  const soporte = area === 'soporte' && (esSuper || hasBackofficePermission(user, 'SOPORTE'));
  const carga = useResumenCargaInventario(soporte);

  const out: Record<string, number> = {};
  if (soporte && carga.data) out['/soporte/carga-inventario'] = carga.data.abiertos ?? 0;
  if (confianza && resumen.data) {
    out['/confianza/validations'] = resumen.data.validationsPending ?? 0;
    out['/confianza/alertas'] = resumen.data.sellerRisks ?? 0;
    out['/confianza/comprobantes'] = resumen.data.receiptFollowups ?? 0;
  }
  if (confianza && mediaciones.data !== undefined) out['/confianza/mediations'] = mediaciones.data;
  if (admin && boletas.data) out['/administracion/pedidos'] = boletas.data.length;
  return out;
}
