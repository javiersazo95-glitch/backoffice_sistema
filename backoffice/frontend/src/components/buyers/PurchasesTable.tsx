import Badge from '@/components/shared/Badge';
import { EmptyState, RecordCard, RecordList } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useIsMobile';
import { abrirFichaComprador, abrirFichaTienda } from '@/utils/fichas';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { formatOrderNumber } from '@/utils/orderNumber';
import type { Purchase, PurchaseStore } from '@/types/buyer';
import { orderBadge, paymentBadge } from './status';

const PRODUCTOS_A_LA_VISTA = 3;

function Productos({ tienda }: { tienda: PurchaseStore }) {
  const linea = (p: PurchaseStore['productos'][number], i: number) => <li key={`${p.nombre}-${i}`}>{p.cantidad} × {p.nombre}</li>;
  const resto = tienda.productos.slice(PRODUCTOS_A_LA_VISTA);
  return (
    <>
      <ul>{tienda.productos.slice(0, PRODUCTOS_A_LA_VISTA).map(linea)}</ul>
      {resto.length > 0 && <details><summary>y {resto.length} más</summary><ul>{resto.map(linea)}</ul></details>}
    </>
  );
}

function Tiendas({ compra }: { compra: Purchase }) {
  if (!compra.tiendas.length) return <span className="row-sub">Sin detalle</span>;
  return (
    <div className="compra-tiendas">
      {compra.tiendas.map((t) => (
        <div key={t.proveedorId}>
          <button type="button" className="profile-inline-link" onClick={() => abrirFichaTienda(t.proveedorId)} title="Abrir la ficha de la tienda">{t.tienda}</button>
          {/* Con varias tiendas, cada envío avanza por su cuenta. */}
          {compra.tiendas.length > 1 && <span className="row-sub">{formatCurrency(t.monto)}{t.estado ? ` · ${orderBadge(t.estado).text}` : ''}</span>}
          <Productos tienda={t} />
        </div>
      ))}
    </div>
  );
}

interface PurchasesTableProps {
  purchases: Purchase[];
  /** En la ficha del comprador sobra decir de quién es cada compra. */
  sinComprador?: boolean;
  empty?: string;
}

/** Compras con sus tiendas y productos: la usan la vista Compras y la ficha del comprador. */
export default function PurchasesTable({ purchases, sinComprador = false, empty = 'No hay compras que coincidan con la búsqueda.' }: PurchasesTableProps) {
  const isMobile = useIsMobile();
  const codigo = (c: Purchase) => (c.codigo ? formatOrderNumber(c.codigo) : `#${c.pedidoId}`);
  const comprador = (c: Purchase) => c.comprador?.trim() || c.compradorEmail;

  if (isMobile) {
    return (
      <RecordList ariaLabel="Compras" empty={<EmptyState icon="cart" title="Sin compras" description={empty} />}>
        {purchases.map((c) => (
          <RecordCard
            key={c.pedidoId}
            title={codigo(c)}
            subtitle={formatDate(c.fecha)}
            badge={<Badge {...orderBadge(c.estado)} />}
            meta={[
              ...(sinComprador ? [] : [{
                label: 'Comprador', wide: true,
                value: <button type="button" className="profile-inline-link" onClick={() => abrirFichaComprador(c.compradorId)}>{comprador(c)}</button>,
              }]),
              { label: 'Total', value: formatCurrency(c.total) },
              { label: 'Pago', value: <Badge {...paymentBadge(c.pago)} /> },
              ...(c.reembolsado > 0 ? [{ label: 'Devuelto', value: formatCurrency(c.reembolsado) }] : []),
              { label: c.tiendas.length > 1 ? 'Tiendas y productos' : 'Tienda y productos', value: <Tiendas compra={c} />, wide: true },
            ]}
          />
        ))}
      </RecordList>
    );
  }

  return (
    <div className="table-wrap" style={{ overflowX: 'auto' }}>
      <table className={`workshop-table compras-table sin-columna-fija${sinComprador ? ' is-ficha' : ''}`}>
        <thead>
          <tr>
            <th>Fecha</th><th>Código</th>{!sinComprador && <th>Comprador</th>}<th>Tienda y productos</th><th>Total</th><th>Estado</th><th>Pago</th>
          </tr>
        </thead>
        <tbody>
          {purchases.length ? purchases.map((c) => (
            <tr key={c.pedidoId}>
              <td style={{ whiteSpace: 'nowrap' }}>{formatDate(c.fecha)}</td>
              <td style={{ whiteSpace: 'nowrap' }}><strong>{codigo(c)}</strong></td>
              {!sinComprador && (
                <td>
                  <button type="button" className="profile-inline-link" onClick={() => abrirFichaComprador(c.compradorId)} title="Abrir la ficha del comprador">{comprador(c)}</button>
                  <span className="row-sub" style={{ display: 'block' }}>{c.compradorEmail}</span>
                </td>
              )}
              <td className="col-title"><Tiendas compra={c} /></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {formatCurrency(c.total)}
                {c.reembolsado > 0 && <span className="row-sub" style={{ display: 'block' }}>Devuelto {formatCurrency(c.reembolsado)}</span>}
              </td>
              <td><Badge {...orderBadge(c.estado)} /></td>
              <td><Badge {...paymentBadge(c.pago)} /></td>
            </tr>
          )) : (
            <tr><td colSpan={sinComprador ? 6 : 7}><span className="row-sub">{empty}</span></td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
