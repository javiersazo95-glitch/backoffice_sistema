import { Navigate, useParams } from 'react-router-dom';
import SellersPage from './SellersPage';

/** La ficha de una tienda como página: la misma pantalla de vendedores, mostrando solo esa tienda. */
export default function FichaTiendaPage() {
  const id = Number(useParams().id);
  if (!Number.isInteger(id) || id <= 0) return <Navigate to="/confianza/sellers" replace />;
  return <SellersPage key={id} tiendaId={id} />;
}
