import { CabezaVista } from '@/components/vista';
import UiIcon from '@/components/shared/UiIcon';
import AreaHomeShortcut from '@/components/shared/AreaHomeShortcut';
import { DesgloseProvider } from './desglose/DesgloseModal';
import { DateRangeControl, VISTA_BAJADA, VISTA_GUIA } from './finanzas/compartido';
import { FinanzasProvider, useFinanzas } from './finanzas/FinanzasContext';
import ResumenAdmin from './finanzas/ResumenAdmin';
import PedidosAdmin from './finanzas/PedidosAdmin';
import LiquidacionesAdmin from './finanzas/LiquidacionesAdmin';
import CajaGastosAdmin from './finanzas/CajaGastosAdmin';
import RetirosSociosAdmin from './finanzas/RetirosSociosAdmin';
import ModalesFinanzas from './finanzas/ModalesFinanzas';

/**
 * Administración Contable. El estado y los cálculos viven en `finanzas/useAdminFinanzas` y los comparten las cinco vistas
 * (Resumen, Pedidos, Liquidaciones, Caja y gastos, Retiros de socios); cada una tiene su archivo en `finanzas/`.
 */
export default function AdminFinancePage() {
  return (
    <DesgloseProvider>
      <FinanzasProvider>
        <MarcoFinanzas />
      </FinanzasProvider>
    </DesgloseProvider>
  );
}

function MarcoFinanzas() {
  const { orderImportRef, handleOrderImport, activeView, filters, updateFilter, consejoAdmin, queryErrors } = useFinanzas();
  return (
    <>
      <input ref={orderImportRef} type="file" hidden accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleOrderImport} />

      <CabezaVista
        vista={VISTA_GUIA[activeView] ?? 'admin-resumen'}
        icono={activeView === 'retiros' ? 'users' : activeView === 'pedidos' ? 'cart' : activeView === 'liquidaciones' ? 'clipboard' : activeView === 'gastos' ? 'wallet' : 'dashboard'}
        bajada={VISTA_BAJADA[activeView]}
        consejo={consejoAdmin}
        accion={(
          <>
            <DateRangeControl label="Rango activo" value={filters[activeView]} onChange={(next) => updateFilter(activeView, next)} />
            <AreaHomeShortcut />
          </>
        )}
      />

      {queryErrors.length > 0 && (
        <div className="notice notice-error" role="alert">
          <p>
            <UiIcon name="alert" /> No se pudieron cargar: {queryErrors.map((item) => item.label).join(', ')}. Los totales de esta pantalla pueden estar incompletos.
          </p>
          <button type="button" className="ghost-button" onClick={() => queryErrors.forEach((item) => void item.retry())}>Reintentar</button>
        </div>
      )}

      {activeView === 'resumen' && <ResumenAdmin />}
      {activeView === 'pedidos' && <PedidosAdmin />}
      {activeView === 'liquidaciones' && <LiquidacionesAdmin />}
      {activeView === 'gastos' && <CajaGastosAdmin />}
      {activeView === 'retiros' && <RetirosSociosAdmin />}
      <ModalesFinanzas />
    </>
  );
}
