import { useQuery } from '@tanstack/react-query';
import { getGuiaInicioTienda } from '@/api/planes';
import Badge from '@/components/shared/Badge';

/**
 * Guía de inicio de la tienda (I10): cuántos pasos lleva y cuáles faltan, para acompañarla. Es la misma
 * guía que ve la tienda en su perfil; solo lectura.
 */
export default function GuiaInicioTienda({ sellerId }: { sellerId: number }) {
  const { data: guia, isLoading, isError } = useQuery({
    queryKey: ['seller-guia-inicio', sellerId],
    queryFn: () => getGuiaInicioTienda(sellerId),
  });

  if (isLoading) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Guía de inicio</h3><p className="row-sub">Cargando…</p></div>;
  if (isError || !guia) return <div className="seller-profile-panel"><h3 className="seller-profile-panel-title">Guía de inicio</h3><p className="row-sub">No pudimos cargar la guía.</p></div>;

  const lista = guia.completados === guia.total;
  return (
    <div className="seller-profile-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h3 className="seller-profile-panel-title" style={{ margin: 0 }}>Guía de inicio</h3>
        <Badge text={lista ? 'Completa' : `${guia.completados} de ${guia.total}`} variant={lista ? 'green' : 'amber'} />
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
        {guia.pasos.map((paso) => (
          <li key={paso.clave} style={{ display: 'flex', gap: 8, alignItems: 'center', color: paso.completo ? undefined : '#475569' }}>
            <span aria-hidden="true">{paso.completo ? '✓' : '○'}</span>
            <span>{paso.titulo}</span>
            <span className="row-sub">{paso.completo ? 'Listo' : 'Falta'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
