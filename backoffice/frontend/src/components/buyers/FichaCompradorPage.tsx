import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import BuyerProfile, { BUYER_PROFILE_TABS } from './BuyerProfile';

/** La ficha de un comprador como página, igual que la de una tienda, un taller o una automotora. */
export default function FichaCompradorPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const pestana = BUYER_PROFILE_TABS.find((valor) => valor === params.get('pestana')) ?? 'resumen';

  if (!Number.isInteger(id) || id <= 0) return <Navigate to="/confianza/sellers?tab=compradores" replace />;
  return <BuyerProfile key={`${id}-${pestana}`} id={id} initialTab={pestana} />;
}
