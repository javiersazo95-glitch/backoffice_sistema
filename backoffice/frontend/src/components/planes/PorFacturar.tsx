import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCobrosPorFacturar, type CobroPorFacturar } from '@/api/planes';
import EmitirDocumentoCobro from '@/components/sellers/EmitirDocumentoCobro';
import Badge from '@/components/shared/Badge';

const pesos = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;
const fecha = (valor: string | null) => (valor ? new Date(valor).toLocaleDateString('es-CL') : '—');
const CONCEPTO = { IMPLEMENTACION: 'Implementación', INSCRIPCION: 'Inscripción', MENSUALIDAD: 'Mensualidad' } as const;

/**
 * Cobros de planes ya pagados que aún no tienen factura o boleta, de tiendas y de talleres juntos, para emitirlos sin
 * entrar ficha por ficha. La emisión es la misma de las fichas.
 */
export default function PorFacturar() {
  const [facturando, setFacturando] = useState<CobroPorFacturar | null>(null);
  // Sin permiso contable la consulta falla: en ese caso el bloque no se muestra.
  const { data: filas, isError } = useQuery({ queryKey: ['cobros-por-facturar'], queryFn: getCobrosPorFacturar, retry: false });
  if (isError || !filas) return null;

  return (
    <section id="por-facturar" aria-label="Cobros por facturar" style={{ display: 'grid', gap: 10 }}>
      <h3 style={{ margin: 0 }}>Por facturar</h3>
      {filas.length === 0 ? <p className="muted" style={{ margin: 0 }}>No hay cobros pendientes de documento.</p> : (
        <div className="table-wrap">
          {/* La tabla es corta: sin el ancho mínimo de las tablas anchas no aparece barra horizontal. */}
          <table className="wide-table" style={{ minWidth: 0 }}>
            <thead><tr><th>Quién</th><th>Concepto</th><th>Pagado</th><th>Monto</th><th></th></tr></thead>
            <tbody>
              {filas.map((fila) => (
                <tr key={`${fila.perfil}-${fila.cobroId}`}>
                  <td>{fila.nombre ?? '—'} <Badge text={fila.perfil === 'taller' ? 'Taller' : 'Tienda'} variant={fila.perfil === 'taller' ? 'blue' : ''} /></td>
                  <td>{CONCEPTO[fila.concepto]}</td>
                  <td>{fecha(fila.pagadoAt)}</td>
                  <td>{pesos(fila.total)}</td>
                  <td><button type="button" className="secondary-button" onClick={() => setFacturando(fila)}>Emitir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {facturando ? (
        <EmitirDocumentoCobro key={`${facturando.perfil}-${facturando.cobroId}`} cobro={{ id: facturando.cobroId }}
          sellerId={facturando.duenoId} perfil={facturando.perfil}
          onListo={() => setFacturando(null)} onCancelar={() => setFacturando(null)} />
      ) : null}
    </section>
  );
}
