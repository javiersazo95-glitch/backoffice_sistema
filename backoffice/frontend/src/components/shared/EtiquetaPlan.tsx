import type { EtiquetaPlanCuenta } from '@/api/planes';
import { detalleCancelacion, textoEtiquetaPlan } from '@/utils/etiquetaPlan';
import Badge from './Badge';
import UiIcon from './UiIcon';

interface PlanProps {
  plan?: EtiquetaPlanCuenta | null;
}

/** El plan de una cuenta y cuánto falta para que cambie. Sin dato del servidor no muestra nada. */
export default function EtiquetaPlan({ plan }: PlanProps) {
  const etiqueta = textoEtiquetaPlan(plan);
  if (!etiqueta) return null;
  return <span className={`etiqueta-plan${etiqueta.tono ? '' : ' is-neutra'}`}><Badge text={etiqueta.texto} variant={etiqueta.tono} /></span>;
}

/** Aviso en la ficha de una cuenta que canceló su plan. */
export function AvisoCancelacionPlan({ plan }: PlanProps) {
  const detalle = detalleCancelacion(plan);
  if (!detalle) return null;
  return (
    <div className="aviso-cancelacion-plan">
      <UiIcon name="info" />
      <p><strong>{detalle.texto}</strong><span>Motivo: {detalle.motivo}</span></p>
    </div>
  );
}
