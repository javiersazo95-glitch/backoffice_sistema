import type { ReactNode } from 'react';

export interface Columna<T> { id: string; titulo: string; celda: (fila: T) => ReactNode; numerica?: boolean }

/** Tabla densa en escritorio; en celular cada fila es una tarjeta con sus etiquetas. */
export default function Tabla<T>({ columnas, filas, clave, onAbrir, etiqueta }: { columnas: Columna<T>[]; filas: T[]; clave: (fila: T) => string | number; onAbrir?: (fila: T) => void; etiqueta: string }) {
  return (
    <div className="bo-tabla-caja">
      <table className="bo-tabla" aria-label={etiqueta}>
        <thead><tr>{columnas.map((c) => <th key={c.id} className={c.numerica ? 'es-num' : undefined}>{c.titulo}</th>)}</tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={clave(f)} className={onAbrir ? 'se-abre' : undefined} onClick={onAbrir ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label')) onAbrir(f); } : undefined}>
              {columnas.map((c) => <td key={c.id} data-label={c.titulo} className={c.numerica ? 'es-num' : undefined}>{c.celda(f)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
