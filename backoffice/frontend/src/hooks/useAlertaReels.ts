import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAlertaReels } from '@/api/pedidosCuenta';
import { showToast } from '@/components/layout/Toast';
import { useAuth } from '@/context/AuthContext';
import { hasBackofficePermission } from '@/hooks/usePermissions';

export const ALERTA_REELS_KEY = ['reels', 'alerta'] as const;
/** Cada cuánto se revisa si entró un reel nuevo. */
const INTERVALO_MS = 30_000;

/**
 * Las peticiones de reel nuevas, para alumbrar el menú «Vendedores y talleres» y el tab «Peticiones de reel». Solo la
 * consulta quien ve Gestión de Confianza. La comparten el menú y la página, así que es una sola consulta.
 */
export function useAlertaReels() {
  const { user } = useAuth();
  const habilitada = hasBackofficePermission(user, 'MEDIACION_CONFIANZA');
  const { data } = useQuery({
    queryKey: ALERTA_REELS_KEY,
    queryFn: getAlertaReels,
    enabled: habilitada,
    refetchInterval: INTERVALO_MS,
    retry: false,
  });
  const nuevas = habilitada ? data?.nuevas ?? 0 : 0;

  useEffect(() => avisarSiSube(nuevas, habilitada && data !== undefined), [nuevas, habilitada, data]);

  return { nuevas, abiertas: data?.abiertas ?? 0, nuevaMasAntigua: data?.nuevaMasAntigua ?? null };
}

// Compartido entre quienes usan el hook (menú, barra móvil y página): el aviso sale una sola vez por cada alza.
let vistas: number | null = null;

function avisarSiSube(nuevas: number, listo: boolean) {
  if (!listo) return;
  if (vistas !== null && nuevas > vistas) {
    const llegaron = nuevas - vistas;
    showToast(llegaron === 1 ? 'Entró una petición de reel nueva: atiéndela en Peticiones de reel.'
      : `Entraron ${llegaron} peticiones de reel nuevas: atiéndelas en Peticiones de reel.`);
  }
  vistas = nuevas;
}
