import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as comunidadApi from '@/api/comunidad';
import type { ComunidadFiltro } from '@/api/comunidad';
import Badge from '@/components/shared/Badge';
import Modal from '@/components/shared/Modal';
import Pagination from '@/components/shared/Pagination';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import { formatDateTime } from '@/utils/formatters';
import ComunidadModerationPanel, { ESTADO_COMUNIDAD, PERFIL_COMUNIDAD } from './ComunidadModerationPanel';

const FILTROS: { id: ComunidadFiltro; label: string }[] = [
  { id: 'TODAS', label: 'Todas' },
  { id: 'OCULTA', label: 'Ocultas' },
  { id: 'VISIBLE', label: 'Visibles' },
  { id: 'DESTACADAS', label: 'Destacadas' },
];
const TAMANO = 20;

/** Todas las publicaciones de la Comunidad: para revisar lo que se oculto solo y elegir lo destacado. */
export default function ComunidadPublicacionesPanel() {
  const [filtro, setFiltro] = useState<ComunidadFiltro>('TODAS');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(0);
  const [abierta, setAbierta] = useState<number | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['comunidad-publicaciones', filtro, busqueda, pagina],
    queryFn: () => comunidadApi.getPublicaciones(filtro, busqueda, pagina),
  });
  const filas = data?.items ?? [];

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Publicaciones de la comunidad</h2>
        <span className="panel-count">{data?.total ?? 0}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '14px 18px' }}>
        <input
          type="search"
          className="input"
          style={{ flex: '1 1 220px' }}
          placeholder="Buscar en título o texto..."
          aria-label="Buscar publicaciones"
          value={busqueda}
          onChange={(e) => { setBusqueda(e.target.value); setPagina(0); }}
        />
        <select className="select" aria-label="Estado de las publicaciones" value={filtro} onChange={(e) => { setFiltro(e.target.value as ComunidadFiltro); setPagina(0); }}>
          {FILTROS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </div>

      {isError && <QueryErrorNotice error={error} what="las publicaciones" onRetry={refetch} />}
      {isLoading ? (
        <div className="panel-body">Cargando publicaciones...</div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Publicación</th>
                  <th>Autor</th>
                  <th>Estado</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Reportes</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Comentarios</th>
                  <th>Fecha</th>
                  <th style={{ width: 120, minWidth: 120 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filas.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>No hay publicaciones con ese filtro.</td></tr>
                ) : filas.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.titulo}</strong> {p.destacada && <Badge text="Destacada" variant="amber" />}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <strong>{p.autorNombre}</strong>
                        <span>{PERFIL_COMUNIDAD[p.perfil] ?? p.perfil}</span>
                      </div>
                    </td>
                    <td><Badge text={ESTADO_COMUNIDAD[p.estado]?.label ?? p.estado} variant={ESTADO_COMUNIDAD[p.estado]?.tone ?? ''} /></td>
                    <td>{p.reportes}</td>
                    <td>{p.comentarios}</td>
                    <td>{formatDateTime(p.creadoEn)}</td>
                    <td><button type="button" className="row-action" style={{ whiteSpace: 'nowrap', minWidth: 96, width: 'auto', padding: '6px 12px' }} onClick={() => setAbierta(p.id)}>Moderar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={pagina} totalPages={data?.paginas ?? 0} totalItems={data?.total ?? 0} pageSize={TAMANO} onPageChange={setPagina} />
        </>
      )}

      <Modal isOpen={abierta != null} onClose={() => setAbierta(null)} title="Publicación de la comunidad" wide>
        {abierta != null && <ComunidadModerationPanel tipo="publicacion" contenidoId={abierta} />}
      </Modal>
    </div>
  );
}
