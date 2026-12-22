import { useEffect } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { DealerTracking } from '@/api/dealers';
import DealerProfile, { type DealerProfileTab } from './DealerProfile';

const PESTANAS: DealerProfileTab[] = ['flota', 'papeles', 'reportes', 'tiendita'];

/** La ficha de una automotora como página, igual que la de una tienda o un taller. */
export default function FichaAutomotoraPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const pestana = PESTANAS.find((valor) => valor === params.get('pestana')) ?? 'flota';
  // Si se abrió desde el listado, su fila ya está en caché y la ficha pinta al tiro.
  const fila = useQueryClient().getQueryData<DealerTracking[]>(['dealers', 'seguimiento'])?.find((d) => d.automotora.id === id);

  useEffect(() => {
    if (fila?.automotora.nombreFantasia) document.title = `${fila.automotora.nombreFantasia} · RepuesTop`;
  }, [fila?.automotora.nombreFantasia]);

  if (!Number.isInteger(id) || id <= 0) return <Navigate to="/confianza/sellers?tab=automotoras" replace />;
  return <DealerProfile key={`${id}-${pestana}`} id={id} initialTab={pestana} fallback={fila} />;
}
