import { useEffect } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getWorkshops } from '@/api/workshops';
import BotonVolver from '@/components/shared/BotonVolver';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import WorkshopProfileModal, { type WorkshopProfileTab } from './WorkshopProfileModal';

const PESTANAS: WorkshopProfileTab[] = ['reportes', 'diagnosticos', 'comentarios', 'necesidades', 'referidos'];
const LISTADO = '/confianza/sellers?tab=talleres';

/** La ficha de un taller como página, igual que la de una tienda. */
export default function FichaTallerPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const pestana = PESTANAS.find((valor) => valor === params.get('pestana')) ?? 'reportes';
  // La misma consulta (y caché) del listado de talleres.
  const { data, isError, error, refetch } = useQuery({ queryKey: ['workshops', 'all'], queryFn: () => getWorkshops() });
  const taller = data?.find((item) => item.id === id) ?? null;

  useEffect(() => {
    if (taller?.nombreNegocio) document.title = `${taller.nombreNegocio} · RepuesTop`;
  }, [taller?.nombreNegocio]);

  if (!Number.isInteger(id) || id <= 0) return <Navigate to={LISTADO} replace />;

  return (
    <>
      {/* Con la ficha cargada, «Volver» va dentro de ella; mientras tanto, aquí. */}
      {taller ? null : <BotonVolver listado={LISTADO} />}
      {isError ? <QueryErrorNotice error={error} what="el taller" onRetry={refetch} />
        : !data ? <p className="row-sub">Cargando el taller…</p>
          : !taller ? <p className="row-sub">Ese taller no existe.</p>
            : (
              <WorkshopProfileModal key={`${id}-${pestana}`} comoPagina workshop={taller} initialTab={pestana}
                onClose={() => undefined} />
            )}
    </>
  );
}
