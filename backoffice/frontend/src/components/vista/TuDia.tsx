import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import UiIcon from '@/components/shared/UiIcon';
import type { Tono } from './Contadores';

export interface PasoDelDia {
  id: string;
  tono: Tono;
  icono: string;
  titulo: ReactNode;
  detalle?: ReactNode;
  /** Plazo en palabras: «vence hoy», «faltan 2 días». */
  plazo?: string;
  boton?: string;
  to?: string;
  alTocar?: () => void;
}

/**
 * «Tu día»: lo que conviene hacer hoy, en orden y con su plazo. Cada paso lleva al lugar donde se resuelve.
 * Si no hay nada urgente dice que todo está al día.
 */
export default function TuDia({ pasos, titulo = 'Tu día', vacio = 'Todo al día: no hay nada urgente por hacer.' }: { pasos: PasoDelDia[]; titulo?: string; vacio?: string }) {
  const navigate = useNavigate();
  return (
    <section className="bo-tudia" aria-label={titulo}>
      <header>
        <span><UiIcon name="sparkles" /></span>
        <div>
          <h2>{titulo}</h2>
          <p>{pasos.length > 0 ? `${pasos.length} ${pasos.length === 1 ? 'cosa por hacer' : 'cosas por hacer'}, la más urgente primero` : 'Sin pendientes urgentes'}</p>
        </div>
      </header>
      {pasos.length === 0 ? (
        <p className="bo-tudia-vacio"><UiIcon name="check" /> {vacio}</p>
      ) : (
        <ol>
          {pasos.map((p, i) => (
            <li key={p.id} className={`is-${p.tono}`} style={{ ['--i' as string]: i }}>
              <span className="bo-tudia-n">{i + 1}</span>
              <i><UiIcon name={p.icono} /></i>
              <div>
                <strong>{p.titulo}</strong>
                {p.detalle && <small>{p.detalle}</small>}
              </div>
              {p.plazo && <em>{p.plazo}</em>}
              {(p.to || p.alTocar) && (
                <button type="button" className="bo-boton is-suave is-chico" onClick={() => (p.alTocar ? p.alTocar() : p.to && navigate(p.to))}>{p.boton ?? 'Ir a resolverlo'} <UiIcon name="arrowRight" /></button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
