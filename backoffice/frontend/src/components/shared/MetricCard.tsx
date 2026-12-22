import type { ReactNode } from 'react';
import UiIcon from './UiIcon';
import { CifraViva } from '@/components/vista/Vivo';

interface MetricCardProps {
  label: string;
  value: number | string;
  tone: 'blue' | 'amber' | 'violet' | 'red' | 'green';
  description?: string;
  iconName?: string;
  infoContent?: ReactNode;
  /** La "i" abre un desglose en vez de un tooltip. */
  onInfoClick?: () => void;
}

const TONO = { blue: 'azul', amber: 'ambar', violet: 'morado', red: 'rojo', green: 'verde' } as const;

export default function MetricCard({ label, value, tone, description, iconName = 'users', infoContent, onInfoClick }: MetricCardProps) {
  return (
    <article className={`bo-contador is-${TONO[tone]}${typeof value === 'string' && value.length > 10 ? ' es-largo' : ''}`}>
      <i><UiIcon name={iconName} /></i>
      <strong>{typeof value === 'number' ? <CifraViva valor={value} /> : value}</strong>
      <span>
        {label}
        {onInfoClick && <button type="button" className="metric-info-button" onClick={onInfoClick} title="Ver el desglose" aria-label={`Ver desglose de ${label}`}><UiIcon name="info" /></button>}
        {infoContent && <span className="metric-info-tooltip" tabIndex={0}><UiIcon name="info" /><span className="metric-info-tooltip-content">{infoContent}</span></span>}
      </span>
      {description && <small>{description}</small>}
    </article>
  );
}
