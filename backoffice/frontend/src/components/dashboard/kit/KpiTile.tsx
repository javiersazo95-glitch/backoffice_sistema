import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import UiIcon from '@/components/shared/UiIcon';
import { CifraViva } from '@/components/vista/Vivo';
import { Variacion } from '@/components/vista/Contadores';

export type KpiTone = 'blue' | 'amber' | 'violet' | 'red' | 'green' | 'muted';

export interface KpiTileProps {
  label: string;
  /** null mientras no hay dato (se muestra "—"). */
  value: number | string | null | undefined;
  tone: KpiTone;
  /** Detalle corto bajo el valor: "3 sin documento · 1 con fondos retenidos". */
  secondary?: string;
  /** Ruta a la pantalla donde se actua. Con `to` la tarjeta es un boton. */
  to?: string;
  iconName?: string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => unknown;
  /** Resalta en rojo cuando el valor es mayor que cero. */
  urgent?: boolean;
  /** "Que hacer" con este numero: se muestra en el tooltip del icono i. */
  infoContent?: ReactNode;
  /** Cambio contra el período anterior (%), si se conoce. */
  variacion?: number | null;
  /** Si subir es bueno (ventas) o malo (atrasos). */
  subirEsBueno?: boolean;
}

/**
 * Tarjeta de indicador para los resumenes de area.
 *
 * Reglas: cada numero lleva a la pantalla donde se actua (`to`), explica que hacer con el (icono
 * i) y nunca muestra "0" cuando en realidad fallo la carga: en ese caso dice "No se pudo cargar"
 * y ofrece reintentar.
 */
const TONO: Record<KpiTone, string> = { blue: 'azul', amber: 'ambar', violet: 'morado', red: 'rojo', green: 'verde', muted: 'gris' };

export default function KpiTile({ label, value, tone, secondary, to, iconName = 'dashboard', loading, error, onRetry, urgent, infoContent, variacion, subirEsBueno = true }: KpiTileProps) {
  const navigate = useNavigate();
  const isUrgent = Boolean(urgent) && typeof value === 'number' && value > 0;
  const className = `bo-contador is-${TONO[tone]}${isUrgent ? ' es-urgente' : ''}${typeof value === 'string' && value.length > 10 ? ' es-largo' : ''}`;

  const body = (
    <>
      <i><UiIcon name={iconName} /></i>
      {loading ? (
        <span className="bo-linea" aria-label="Cargando" />
      ) : error ? (
        <>
          <strong>—</strong>
          {onRetry && <span role="button" tabIndex={0} className="bo-reintentar" onClick={(event) => { event.stopPropagation(); void onRetry(); }}>No se pudo cargar · Reintentar</span>}
        </>
      ) : (
        <strong>{typeof value === 'number' ? <CifraViva valor={value} /> : value ?? '—'}</strong>
      )}
      <span>
        {label}
        {infoContent && (
          <span className="metric-info-tooltip" tabIndex={0} onClick={(event) => event.stopPropagation()}>
            <UiIcon name="info" />
            <span className="metric-info-tooltip-content">{infoContent}</span>
          </span>
        )}
      </span>
      {secondary && !loading && !error && <small>{secondary}</small>}
      {variacion != null && !loading && !error && <Variacion valor={variacion} subirEsBueno={subirEsBueno} />}
    </>
  );

  if (to) {
    return (
      <button type="button" className={className} onClick={() => navigate(to)} aria-label={`${label}: abrir`}>
        {body}
      </button>
    );
  }
  return <article className={className}>{body}</article>;
}
