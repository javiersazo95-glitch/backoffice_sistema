import { useState } from 'react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { FilterSheet, FilterTrigger } from '@/components/mobile';
import { countActiveFilters } from '@/utils/filters';
import { TODOS_LOS_PLANES } from '@/utils/etiquetaPlan';

/** Valores de `FiltroPlanTienda` del servidor, salvo CON_PLAN, que se resuelve con la etiqueta de cada tienda. */
const PLANES: Array<[string, string]> = [
  [TODOS_LOS_PLANES, 'Todos los planes'],
  ['CON_PLAN', 'Con plan'],
  ['AL_DIA', 'Al día'],
  ['EN_GRATIS', 'En período gratis'],
  ['PLAN_GRATIS', 'Gratis'],
  ['CANCELADO', 'Cancelados'],
  ['CON_DEUDA', 'Pago pendiente'],
  ['POR_ACTIVAR', 'Por activar'],
  ['ANTERIOR', 'Condiciones anteriores'],
];

interface SellerFilterBarProps {
  search: string;
  startDate: string;
  endDate: string;
  status: string;
  plan: string;
  onSearchChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onPlanChange: (value: string) => void;
}

export default function SellerFilterBar({
  search,
  startDate,
  endDate,
  status,
  plan,
  onSearchChange,
  onStartDateChange,
  onEndDateChange,
  onStatusChange,
  onPlanChange,
}: SellerFilterBarProps) {
  const isMobile = useIsMobile();
  const [sheetOpen, setSheetOpen] = useState(false);

  const planSelect = (
    <select className="select" value={plan} onChange={(e) => onPlanChange(e.target.value)} aria-label="Plan de la tienda">
      {PLANES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
    </select>
  );

  if (isMobile) {
    const activeCount = countActiveFilters({ startDate, endDate, status, plan }, { status: 'Todos', plan: TODOS_LOS_PLANES });
    return (
      <>
        <div className="mb-filter-row">
          <input
            className="input"
            type="search"
            maxLength={100}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar tienda, RUT, ciudad…"
            aria-label="Buscar vendedores"
          />
          <FilterTrigger count={activeCount} onClick={() => setSheetOpen(true)} />
        </div>
        <FilterSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="Filtrar vendedores"
          activeCount={activeCount}
          onClear={() => {
            onStartDateChange('');
            onEndDateChange('');
            onStatusChange('Todos');
            onPlanChange(TODOS_LOS_PLANES);
          }}
        >
          <label>
            Desde
            <input className="input" type="date" value={startDate} onChange={(e) => onStartDateChange(e.target.value)} />
          </label>
          <label>
            Hasta
            <input className="input" type="date" value={endDate} onChange={(e) => onEndDateChange(e.target.value)} />
          </label>
          <label>
            Estado
            <select className="select" value={status} onChange={(e) => onStatusChange(e.target.value)}>
              <option value="Todos">Todos los vendedores</option>
              <option value="En mediación">En mediación</option>
            </select>
          </label>
          <label>Plan{planSelect}</label>
        </FilterSheet>
      </>
    );
  }

  return (
    <div className="seller-filter-bar seller-filter-bar--plan">
      <input
        className="input"
        type="search"
        maxLength={100}
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Buscar por tienda, RUT, ciudad o dueño..."
      />
      <label className="seller-filter-date-label">
        <span>Desde</span>
        <input
          className="input"
          type="date"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          aria-label="Fecha inicio"
        />
      </label>
      <label className="seller-filter-date-label">
        <span>Hasta</span>
        <input
          className="input"
          type="date"
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
          aria-label="Fecha fin"
        />
      </label>
      <select
        className="select"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        aria-label="Estado del vendedor"
      >
        <option value="Todos">Todos los vendedores</option>
        <option value="En mediación">En mediación</option>
      </select>
      {planSelect}
    </div>
  );
}
