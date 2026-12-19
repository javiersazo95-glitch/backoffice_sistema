import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import UiIcon from '@/components/shared/UiIcon';
import { PALABRAS } from '@/utils/guiasBackoffice';
import { haceCuanto, hoursSince, semaforo, vencimiento } from '@/utils/age';
import type { TipoPlazo } from '@/utils/age';
import type { Tono } from './Contadores';

/** Estado en palabras. */
export function Estado({ tono = 'gris', icono, children }: { tono?: Tono; icono?: string; children: ReactNode }) {
  return <span className={`bo-estado is-${tono}`}>{icono && <UiIcon name={icono} />}{children}</span>;
}

/** Aviso dentro de una vista o ficha. */
export function Aviso({ tono = 'azul', icono, titulo, children, accion }: { tono?: Tono; icono?: string; titulo?: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className={`bo-aviso is-${tono}`} role={tono === 'rojo' ? 'alert' : undefined}>
      {icono && <UiIcon name={icono} />}
      <div>{titulo && <strong>{titulo}</strong>}{children && <p>{children}</p>}</div>
      {accion}
    </div>
  );
}

/** Una cosa de la lista. Toda la ficha abre el detalle con `onAbrir`; los botones de `acciones` no lo abren. */
export function Ficha({ foto, icono, arriba, titulo, estado, datos, precio, precioNota, acciones, onAbrir, tono, children }: {
  foto?: string | null; icono?: string; arriba?: ReactNode; titulo: ReactNode; estado?: ReactNode; datos?: ReactNode | ReactNode[]; precio?: ReactNode; precioNota?: ReactNode; acciones?: ReactNode; onAbrir?: () => void; tono?: Tono; children?: ReactNode;
}) {
  const lineas = (Array.isArray(datos) ? datos : [datos]).filter(Boolean);
  return (
    <article
      className={`bo-ficha ${tono ? `is-${tono}` : 'is-acento'} ${onAbrir ? 'se-abre' : ''}`}
      onClick={onAbrir ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label')) onAbrir(); } : undefined}
    >
      <div className="bo-ficha-fila">
        {(foto || icono) && <span className="bo-ficha-foto">{foto ? <img src={foto} alt="" loading="lazy" /> : <UiIcon name={icono!} />}</span>}
        <div className="bo-ficha-texto">
          {arriba && <small className="bo-ficha-arriba">{arriba}</small>}
          <h3>{onAbrir ? <button type="button" onClick={onAbrir}>{titulo}</button> : titulo}</h3>
          {lineas.map((l, i) => <p key={i}>{l}</p>)}
        </div>
        {(estado || precio) && (
          <div className="bo-ficha-lado">{estado}{precio && <strong>{precio}</strong>}{precioNota && <small>{precioNota}</small>}</div>
        )}
      </div>
      {children}
      {acciones && <div className="bo-ficha-acciones">{acciones}</div>}
    </article>
  );
}

/** En qué va algo: los pasos con el actual destacado. */
export function Etapas({ pasos, actual, listo }: { pasos: string[]; actual: number; listo?: boolean }) {
  return (
    <ol className="bo-etapas" aria-label={`Paso ${actual + 1} de ${pasos.length}: ${pasos[actual]}`}>
      {pasos.map((p, i) => {
        const hecho = i < actual || (listo && i === actual);
        return (
          <li key={p} className={hecho ? 'is-hecho' : i === actual ? 'is-actual' : ''} aria-current={i === actual ? 'step' : undefined}>
            <i>{hecho ? <UiIcon name="check" style={{ width: 12, height: 12 }} /> : null}</i>
            <span>{p}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Pestañas segmentadas. `cuenta` pinta un número rojo (pendientes). */
export function Pestanas<T extends string>({ pestanas, activa, onElegir, etiqueta }: { pestanas: Array<{ id: T; texto: string; cuenta?: number; icono?: string }>; activa: T; onElegir: (id: T) => void; etiqueta: string }) {
  return (
    <nav className="bo-pestanas" role="tablist" aria-label={etiqueta}>
      {pestanas.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={activa === p.id} onClick={() => onElegir(p.id)}>
          {p.icono && <UiIcon name={p.icono} />}{p.texto}{!!p.cuenta && p.cuenta > 0 && <b>{p.cuenta > 99 ? '99+' : p.cuenta}</b>}
        </button>
      ))}
    </nav>
  );
}

/** Buscador con filtros plegables. */
export function BarraBuscar({ valor, onCambio, placeholder, filtros, activos = 0, onLimpiar, children }: { valor: string; onCambio: (v: string) => void; placeholder: string; filtros?: ReactNode; activos?: number; onLimpiar?: () => void; children?: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="bo-buscar">
      <form className="bo-buscar-fila" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="bo-buscar-campo">
          <UiIcon name="search" />
          <input type="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="search" />
          {valor && <button type="button" onClick={() => onCambio('')} aria-label="Borrar la búsqueda"><UiIcon name="close" /></button>}
        </label>
        {children}
        {filtros && (
          <button type="button" className={`bo-boton is-suave ${activos ? 'is-puesto' : ''}`} onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}>
            <UiIcon name="sort" /> {abierto ? 'Cerrar filtros' : 'Más filtros'}{activos > 0 && <b>{activos}</b>}
          </button>
        )}
      </form>
      {filtros && abierto && (
        <div className="bo-filtros">
          {filtros}
          {activos > 0 && onLimpiar && <button type="button" className="bo-enlace" onClick={onLimpiar}><UiIcon name="close" /> Quitar los filtros</button>}
        </div>
      )}
    </div>
  );
}

export function FiltroOpciones<T extends string>({ titulo, opciones, elegidas, onElegir }: { titulo: string; opciones: Array<{ id: T; texto: string }>; elegidas: T | T[]; onElegir: (id: T) => void }) {
  const puesta = (id: T) => (Array.isArray(elegidas) ? elegidas.includes(id) : elegidas === id);
  return (
    <fieldset className="bo-filtro">
      <legend>{titulo}</legend>
      {opciones.map(({ id, texto }) => <button key={id} type="button" className="bo-chip" aria-pressed={puesta(id)} onClick={() => onElegir(id)}>{texto}</button>)}
    </fieldset>
  );
}

export function Elegir({ etiqueta, valor, opciones, onCambio }: { etiqueta: string; valor: string; opciones: Array<{ id: string; texto: string }>; onCambio: (v: string) => void }) {
  return (
    <label className="bo-elegir">
      <span>{etiqueta}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)}>{opciones.map(({ id, texto }) => <option key={id} value={id}>{texto}</option>)}</select>
    </label>
  );
}

/** Nada que mostrar: por qué y qué hacer. */
export function Vacio({ icono = 'list', titulo, children, accion }: { icono?: string; titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return <div className="bo-vacio"><span><UiIcon name={icono} /></span><h3>{titulo}</h3>{children && <p>{children}</p>}{accion}</div>;
}
export function SinResultados({ que = 'resultados', onLimpiar }: { que?: string; onLimpiar?: () => void }) {
  return <Vacio icono="search" titulo={`No encontramos ${que}`} accion={onLimpiar && <button type="button" className="bo-boton is-suave" onClick={onLimpiar}>Ver todo de nuevo</button>}>Prueba con otra palabra o quita los filtros.</Vacio>;
}
export function ErrorVista({ titulo = 'No pudimos cargar esto', children = 'Puede ser la conexión. Inténtalo otra vez.', onReintentar }: { titulo?: string; children?: ReactNode; onReintentar?: () => void }) {
  return <div role="alert"><Vacio icono="alert" titulo={titulo} accion={onReintentar && <button type="button" className="bo-boton" onClick={onReintentar}>Reintentar</button>}>{children}</Vacio></div>;
}
export function Cargando({ filas = 3, texto = 'Cargando…' }: { filas?: number; texto?: string }) {
  return <div className="bo-cargando" role="status"><span className="bo-solo-lector">{texto}</span>{Array.from({ length: filas }, (_, i) => <div key={i} aria-hidden="true"><i /><span><b /><b /><b /></span></div>)}</div>;
}

/** Una palabra difícil con su «?»: al tocarlo dice qué significa. */
export function Palabra({ id, children }: { id: string; children?: ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const globo = useId();
  const [nombre, significa] = PALABRAS[id] || [];
  useEffect(() => {
    if (!abierta) return undefined;
    const cerrar = (e: Event) => { if (e.type === 'keydown' ? (e as KeyboardEvent).key === 'Escape' : !ref.current?.contains(e.target as Node)) setAbierta(false); };
    document.addEventListener('pointerdown', cerrar); document.addEventListener('keydown', cerrar);
    return () => { document.removeEventListener('pointerdown', cerrar); document.removeEventListener('keydown', cerrar); };
  }, [abierta]);
  if (!significa) return <>{children}</>;
  return (
    <span className="bo-palabra" ref={ref}>
      {children ?? nombre}
      <button type="button" aria-label={`Qué es ${nombre}`} aria-expanded={abierta} aria-controls={globo} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAbierta((v) => !v); }}>?</button>
      <span id={globo} role="status" className={abierta ? 'bo-palabra-globo' : 'bo-solo-lector'}>{abierta && significa}</span>
    </span>
  );
}

/** Ventana: al centro en escritorio, desde abajo en celular. Escape, X o tocar afuera la cierran; con `fijo` (guardando) no. */
export function Hoja({ titulo, bajada, icono, pie, ancha, fijo, onCerrar, children }: { titulo: string; bajada?: string; icono?: ReactNode; pie?: ReactNode; ancha?: boolean; fijo?: boolean; onCerrar: () => void; children: ReactNode }) {
  const caja = useRef<HTMLElement>(null);
  const cerrar = useRef<(() => void) | null>(null);
  cerrar.current = fijo ? null : onCerrar;
  const id = useId();
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caja.current?.focus();
    const alPresionar = (e: KeyboardEvent) => {
      const capas = document.querySelectorAll('[aria-modal="true"]');
      if (capas[capas.length - 1] !== caja.current) return;
      if (e.key === 'Escape') { e.stopPropagation(); cerrar.current?.(); }
      if (e.key !== 'Tab' || !caja.current) return;
      const focos = Array.from(caja.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')).filter((el) => el.offsetParent !== null);
      if (!focos.length) { e.preventDefault(); return; }
      const primero = focos[0]!;
      const ultimo = focos[focos.length - 1]!;
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === caja.current)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', alPresionar, true);
    document.body.classList.add('bo-hoja-abierta');
    return () => {
      document.removeEventListener('keydown', alPresionar, true);
      if (!document.querySelector('.bo-hoja')) document.body.classList.remove('bo-hoja-abierta');
      antes?.focus?.();
    };
  }, []);
  return createPortal(
    <div className="bo-velo" onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar.current?.(); }} role="presentation">
      <section className={`bo-hoja ${ancha ? 'is-ancha' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={caja}>
        <header className="bo-hoja-cabeza">
          {icono}
          <div><h3 id={id}>{titulo}</h3>{bajada && <p>{bajada}</p>}</div>
          <button type="button" className="bo-hoja-cerrar" onClick={onCerrar} disabled={fijo} aria-label="Cerrar"><UiIcon name="close" /></button>
        </header>
        <div className="bo-hoja-cuerpo">{children}</div>
        {pie && <footer className="bo-hoja-pie">{pie}</footer>}
      </section>
    </div>,
    document.body,
  );
}

const TONO_SEMAFORO = { verde: 'verde', ambar: 'ambar', rojo: 'rojo' } as const;

/** «hace 6 días» con el color del plazo: verde va bien, ámbar vigilar, rojo atender ya. */
export function Antiguedad({ desde, tipo, etiqueta }: { desde?: string | null; tipo: TipoPlazo; etiqueta?: string }) {
  const tono = TONO_SEMAFORO[semaforo(hoursSince(desde), tipo)];
  return (
    <span className={`bo-antiguedad is-${tono}`} title={tono === 'rojo' ? 'Pasó el plazo: conviene atenderlo hoy' : tono === 'ambar' ? 'Se acerca el plazo' : 'Dentro del plazo'}>
      <i aria-hidden="true" />{etiqueta ? `${etiqueta} ` : ''}{haceCuanto(desde)}
    </span>
  );
}

/** «vence mañana» / «venció hace 2 días» con su color. */
export function Plazo({ hasta }: { hasta?: string | null }) {
  const v = vencimiento(hasta);
  return <span className={`bo-antiguedad is-${v.tono}`}><i aria-hidden="true" />{v.texto}</span>;
}

/** Una línea de «Para decidir»: dato, valor y un punto de color que dice si es bueno, a vigilar o malo. */
export function DatoDecision({ etiqueta, valor, tono = 'gris', nota }: { etiqueta: string; valor: ReactNode; tono?: Tono; nota?: string }) {
  return (
    <div className={`bo-dato is-${tono}`}>
      <span>{etiqueta}</span>
      <strong><i aria-hidden="true" />{valor}</strong>
      {nota && <small>{nota}</small>}
    </div>
  );
}
