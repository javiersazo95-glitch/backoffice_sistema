import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import UiIcon from '@/components/shared/UiIcon';
import { PALABRAS, guiaDe } from '@/utils/guiasBackoffice';
import { Hoja } from './Piezas';
import type { Tono } from './Contadores';

export interface Consejo { texto: string; boton?: string; to?: string; alTocar?: () => void; tono?: Tono }

const clave = (vista: string) => `bo-guia-${vista}`;
const leer = (id: string) => { try { return localStorage.getItem(id) === '1'; } catch { return false; } };

/**
 * El marco de cada vista: franja con lo que conviene hacer ahora (plegable, se recuerda), título con ícono del área,
 * bajada, «¿Qué es esto?» y la acción principal. `vista` es la clave en `data/guiasBackoffice.ts`.
 */
interface CabezaProps { vista: string; titulo?: string; bajada?: string; icono?: string; consejo?: Consejo | null; accion?: ReactNode }

/** Solo la parte de arriba (aviso, título, ayuda y acción), para las páginas que aún llevan su contenido suelto. */
export function CabezaVista({ vista, titulo, bajada, icono = 'dashboard', consejo, accion }: CabezaProps) {
  const navigate = useNavigate();
  const guia = guiaDe(vista);
  const [achicado, setAchicado] = useState(() => leer(clave(vista)));
  const [abierta, setAbierta] = useState(false);
  const achicar = (v: boolean) => { setAchicado(v); try { localStorage.setItem(clave(vista), v ? '1' : '0'); } catch { /* sin almacenamiento */ } };
  const palabras = (guia?.palabras || []).map((p) => PALABRAS[p]).filter((x): x is [string, string] => Boolean(x));

  return (
    <div className="bo-cabeza-bloque">
      {consejo && !achicado && (
        <section className={`bo-guia is-${consejo.tono ?? 'azul'}`} aria-label="Lo que conviene hacer ahora">
          <span className="bo-guia-icono"><UiIcon name={consejo.tono === 'rojo' || consejo.tono === 'ambar' ? 'alert' : 'sparkles'} /></span>
          <p role="status">{consejo.texto}</p>
          {consejo.boton && (
            <span className="bo-guia-acciones">
              <button type="button" className="bo-guia-boton" onClick={() => (consejo.alTocar ? consejo.alTocar() : consejo.to && navigate(consejo.to))}>{consejo.boton} <UiIcon name="arrowRight" /></button>
            </span>
          )}
          <button type="button" className="bo-guia-achicar" onClick={() => achicar(true)} aria-label="Ocultar este aviso"><UiIcon name="chevronDown" style={{ transform: 'rotate(180deg)' }} /></button>
        </section>
      )}
      <header className="bo-cabeza">
        <span className="bo-cabeza-icono"><UiIcon name={icono} style={{ width: 24, height: 24 }} /></span>
        <div className="bo-cabeza-texto">
          <h1>{titulo ?? guia?.nombre}</h1>
          <p>{bajada ?? guia?.bajada}{guia && <button type="button" className="bo-que-es" onClick={() => setAbierta(true)}><UiIcon name="info" /> ¿Qué es esto?</button>}</p>
        </div>
        <div className="bo-cabeza-acciones">
          {achicado && consejo && <button type="button" className="bo-boton is-suave is-chico" onClick={() => achicar(false)}><UiIcon name="sparkles" /> Mostrar aviso</button>}
          {accion}
        </div>
      </header>
      {abierta && guia && (
        <Hoja titulo={guia.nombre} onCerrar={() => setAbierta(false)} pie={<button type="button" className="bo-boton" onClick={() => setAbierta(false)}>Entendido</button>}>
          <p style={{ margin: '0 0 1rem' }}>{guia.para}</p>
          <h4 style={{ margin: '0 0 .4rem' }}>Cómo se usa</h4>
          <ol style={{ margin: '0 0 1rem', paddingLeft: '1.2rem', display: 'grid', gap: '.3rem' }}>{guia.pasos.map((p) => <li key={p}>{p}</li>)}</ol>
          {palabras.length > 0 && (<><h4 style={{ margin: '0 0 .4rem' }}>Palabras que vas a ver</h4><dl style={{ margin: 0, display: 'grid', gap: '.5rem' }}>{palabras.map(([n, s]) => <div key={n}><dt style={{ fontWeight: 800 }}>{n}</dt><dd style={{ margin: 0, color: 'var(--bo-gris)' }}>{s}</dd></div>)}</dl></>)}
        </Hoja>
      )}
    </div>
  );
}

/** Marco completo: la cabeza y, debajo, el contenido de la vista. */
export default function Vista({ children, ...cabeza }: CabezaProps & { children: ReactNode }) {
  return (
    <div className="bo-vista">
      <CabezaVista {...cabeza} />
      {children}
    </div>
  );
}

/** Título de sección dentro de una vista. */
export function Subtitulo({ titulo, nota }: { titulo: string; nota?: ReactNode }) {
  return <div className="bo-subtitulo"><h2>{titulo}</h2>{nota && <small>{nota}</small>}</div>;
}
