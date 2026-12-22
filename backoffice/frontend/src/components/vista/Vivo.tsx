import { useEffect, useRef, useState } from 'react';

export const sinMovimiento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Una cifra que sube hasta su valor al aparecer. */
export function CifraViva({ valor, formato = (n: number) => n.toLocaleString('es-CL') }: { valor: number; formato?: (n: number) => string }) {
  const meta = Number(valor) || 0;
  const [n, setN] = useState(() => (sinMovimiento() ? meta : 0));
  const desde = useRef(n);
  useEffect(() => {
    if (sinMovimiento()) { setN(meta); return undefined; }
    const inicio = performance.now();
    const base = desde.current;
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / 700);
      const actual = Math.round(base + (meta - base) * (1 - (1 - t) ** 3));
      desde.current = actual;
      setN(actual);
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [meta]);
  return <span aria-label={formato(meta)}><span aria-hidden="true">{formato(n)}</span></span>;
}
