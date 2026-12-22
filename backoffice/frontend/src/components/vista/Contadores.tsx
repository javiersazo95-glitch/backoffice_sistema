import type { ReactNode } from 'react';
import UiIcon from '@/components/shared/UiIcon';
import { CifraViva } from './Vivo';

export type Tono = 'azul' | 'verde' | 'ambar' | 'rojo' | 'gris' | 'morado' | 'acento';

export interface ContadorItem {
  id: string;
  /** Número (sube animado), texto ya formateado, o null/undefined si aún no hay dato. */
  valor: number | string | null | undefined;
  texto: string;
  icono?: string;
  tono?: Tono;
  detalle?: ReactNode;
  /** Resalta con un punto rojo cuando el valor es mayor que cero. */
  urgente?: boolean;
  cargando?: boolean;
  error?: boolean;
  alReintentar?: () => unknown;
  /** Acción propia (ir a otra vista). Si falta y hay `onElegir`, filtra. */
  alTocar?: () => void;
  info?: string;
  /** Cambio contra el período anterior, en porcentaje (positivo = subió). */
  variacion?: number | null;
  /** Si subir es bueno (ventas, ganancia) o malo (gastos, atrasos). */
  subirEsBueno?: boolean;
  /** Hasta 7 puntos para un gráfico pequeño. */
  linea?: number[];
}

/** Las cifras de la vista. Con `onElegir` filtran la lista; con `alTocar` llevan a donde se resuelve; sin ninguna solo informan. */
export default function Contadores({ items, activo, onElegir, etiqueta = 'Cifras' }: { items: Array<ContadorItem | null | false | undefined>; activo?: string; onElegir?: (id: string) => void; etiqueta?: string }) {
  return (
    <div className="bo-contadores" role="group" aria-label={etiqueta}>
      {items.filter((x): x is ContadorItem => Boolean(x)).map((c, i) => {
        const { id, valor, texto, icono, tono = 'azul', detalle, urgente, cargando, error, alReintentar, alTocar, info, variacion, subirEsBueno = true, linea } = c;
        const tocar = error || cargando ? undefined : alTocar || (onElegir && (() => onElegir(id)));
        const Caja = tocar ? 'button' : 'div';
        const esUrgente = urgente && typeof valor === 'number' && valor > 0;
        return (
          <Caja
            key={id}
            {...(tocar ? { type: 'button' as const, onClick: tocar } : {})}
            {...(onElegir && !alTocar ? { 'aria-pressed': activo === id } : {})}
            title={info}
            style={{ ['--i' as string]: i }}
            className={`bo-contador is-${tono} ${activo === id ? 'is-activo' : ''} ${esUrgente ? 'es-urgente' : ''} ${typeof valor === 'string' && valor.length > 10 ? 'es-largo' : ''}`}
          >
            {icono && <i><UiIcon name={icono} /></i>}
            {cargando ? <span className="bo-linea" aria-label="Cargando" /> : error ? (
              <>
                <strong>—</strong>
                {alReintentar && <span role="button" tabIndex={0} className="bo-reintentar" onClick={(e) => { e.stopPropagation(); void alReintentar(); }}>No se pudo cargar · Reintentar</span>}
              </>
            ) : (
              <strong>{typeof valor === 'number' ? <CifraViva valor={valor} /> : valor ?? '—'}</strong>
            )}
            <span>{texto}</span>
            {detalle && !cargando && !error && <small>{detalle}</small>}
            {!cargando && !error && variacion != null && <Variacion valor={variacion} subirEsBueno={subirEsBueno} />}
            {!cargando && !error && linea && linea.length > 1 && <MiniLinea puntos={linea} />}
          </Caja>
        );
      })}
    </div>
  );
}

/** «▲ 12 % más que antes» en verde si es bueno, rojo si no; gris si casi no cambió. */
export function Variacion({ valor, subirEsBueno = true }: { valor: number; subirEsBueno?: boolean }) {
  const casiIgual = Math.abs(valor) < 1;
  const bueno = subirEsBueno ? valor > 0 : valor < 0;
  const tono = casiIgual ? 'gris' : bueno ? 'verde' : 'rojo';
  return (
    <span className={`bo-variacion is-${tono}`}>
      {casiIgual ? '＝ igual que antes' : `${valor > 0 ? '▲' : '▼'} ${Math.abs(Math.round(valor))} % ${valor > 0 ? 'más' : 'menos'} que antes`}
    </span>
  );
}

/** Gráfico de línea muy pequeño (sin ejes): solo muestra hacia dónde va. */
export function MiniLinea({ puntos }: { puntos: number[] }) {
  const max = Math.max(...puntos);
  const min = Math.min(...puntos);
  const rango = max - min || 1;
  const d = puntos.map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i / (puntos.length - 1)) * 100} ${28 - ((v - min) / rango) * 24 - 2}`).join(' ');
  return <svg className="bo-linea-mini" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>;
}
