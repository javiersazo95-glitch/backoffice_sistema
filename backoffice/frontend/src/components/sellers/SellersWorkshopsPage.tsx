import { useSearchParams } from 'react-router-dom';
import UiIcon from '@/components/shared/UiIcon';
import { useAlertaReels } from '@/hooks/useAlertaReels';
import WorkshopsPage from '@/components/workshops/WorkshopsPage';
import BuyersPage from '@/components/buyers/BuyersPage';
import DealersPage from '@/components/dealers/DealersPage';
import ReelRequestsPage from '@/components/reels/ReelRequestsPage';
import SellersPage from './SellersPage';

type Tab = 'vendedores' | 'compradores' | 'talleres' | 'automotoras' | 'reels';

const TABS: Array<{ key: Tab; label: string; icon: string }> = [
  { key: 'vendedores', label: 'Vendedores', icon: 'store' },
  { key: 'compradores', label: 'Compradores', icon: 'users' },
  { key: 'talleres', label: 'Talleres', icon: 'settings' },
  { key: 'automotoras', label: 'Automotoras', icon: 'building' },
  { key: 'reels', label: 'Peticiones de reel', icon: 'video' },
];

/** El enlace antiguo ?tab=referidos lleva a Talleres: los referidos ahora están en la ficha de cada taller. */
function tabDe(valor: string | null): Tab {
  if (valor === 'referidos') return 'talleres';
  return TABS.some((t) => t.key === valor) ? (valor as Tab) : 'vendedores';
}

/**
 * Menú "Vendedores y talleres" de Gestión de Confianza: vendedores, compradores, talleres y automotoras con el mismo
 * seguimiento, y las peticiones de reel que los perfiles pagaron en la Tiendita.
 */
export default function SellersWorkshopsPage() {
  const [params, setParams] = useSearchParams();
  const tab = tabDe(params.get('tab'));
  const { nuevas } = useAlertaReels();

  const select = (next: Tab) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'vendedores') nextParams.delete('tab');
    else nextParams.set('tab', next);
    nextParams.delete('vista');
    setParams(nextParams, { replace: true });
  };

  return (
    <>
      <nav className="module-tabs" aria-label="Vendedores y talleres">
        {TABS.map((t) => {
          const alerta = t.key === 'reels' && nuevas > 0;
          return (
            <button key={t.key} type="button" className={`${tab === t.key ? 'active' : ''}${alerta ? ' module-tab--alerta' : ''}`.trim()}
              onClick={() => select(t.key)} aria-pressed={tab === t.key}>
              <UiIcon name={t.icon} />
              {t.label}
              {alerta && (
                <span className="module-tab-count unread" aria-label={`${nuevas} ${nuevas === 1 ? 'nueva' : 'nuevas'}`}>
                  {nuevas} {nuevas === 1 ? 'nueva' : 'nuevas'}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      {tab === 'reels' ? <ReelRequestsPage /> : tab === 'automotoras' ? <DealersPage /> : tab === 'talleres' ? <WorkshopsPage /> : tab === 'compradores' ? <BuyersPage /> : <SellersPage />}
    </>
  );
}
