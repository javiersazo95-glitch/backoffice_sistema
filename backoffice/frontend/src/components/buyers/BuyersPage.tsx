import { useSearchParams } from 'react-router-dom';
import PageHeader from '@/components/shared/PageHeader';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import UiIcon from '@/components/shared/UiIcon';
import BuyersView from './BuyersView';
import PurchasesView from './PurchasesView';

const VISTAS = [
  { key: 'compradores', label: 'Compradores', icon: 'users' },
  { key: 'compras', label: 'Compras', icon: 'cart' },
];

/** Pestaña "Compradores" de Vendedores y talleres: las cuentas que compran y todas las compras del sistema. */
export default function BuyersPage() {
  const [params, setParams] = useSearchParams();
  const vista = params.get('vista') === 'compras' ? 'compras' : 'compradores';

  const elegir = (next: string) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'compras') nextParams.set('vista', next);
    else nextParams.delete('vista');
    setParams(nextParams, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Gestión de compradores"
        description="Quiénes compran, cuánto gastan, su plan y todas las compras hechas en la plataforma."
        actions={<AreaHomeShortcut />}
      />
      <nav className="module-tabs" aria-label="Vistas de compradores">
        {VISTAS.map((v) => (
          <button key={v.key} type="button" className={vista === v.key ? 'active' : ''} aria-pressed={vista === v.key} onClick={() => elegir(v.key)}>
            <UiIcon name={v.icon} />
            {v.label}
          </button>
        ))}
      </nav>
      {vista === 'compras' ? <PurchasesView /> : <BuyersView />}
    </>
  );
}
