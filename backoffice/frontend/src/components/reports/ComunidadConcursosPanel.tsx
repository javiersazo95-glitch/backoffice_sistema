import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@/api/concursos';
import type { ConcursoDatos, ConcursoFicha, ConcursoSituacion } from '@/api/concursos';
import AuthedImage from '@/components/shared/AuthedImage';
import Badge from '@/components/shared/Badge';
import DetailRow from '@/components/shared/DetailRow';
import Modal from '@/components/shared/Modal';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import UiIcon from '@/components/shared/UiIcon';
import { formatDateTime } from '@/utils/formatters';
import {
  NOMBRE_CAMPO,
  ORDEN_CAMPOS,
  erroresDelServidor,
  hayErrores,
  pendientesEntreCorchetes,
  validarConcurso,
  type CampoConcurso,
  type ErroresConcurso,
} from './concursoValidacion';

const SITUACION: Record<ConcursoSituacion, { label: string; tone: string }> = {
  BORRADOR: { label: 'Borrador', tone: '' },
  PROXIMO: { label: 'Por comenzar', tone: 'blue' },
  VIGENTE: { label: 'Vigente', tone: 'green' },
  EN_REVISION: { label: 'Cerrado, falta ganador', tone: 'amber' },
  FINALIZADO: { label: 'Finalizado', tone: 'violet' },
  CANCELADO: { label: 'Cancelado', tone: 'red' },
};

/**
 * BORRADOR de bases para partir: lo que va entre corchetes hay que completarlo (el servidor no deja publicar con
 * corchetes) y conviene que lo revise quien asesore legalmente.
 */
const PLANTILLA_BASES = `1. Organiza: COREBIT SpA, RUT 78.474.031-5, con domicilio en Pérez Valenzuela 1572, oficina 411, Providencia, Región Metropolitana (RepuesTop).
2. Quiénes participan: personas naturales mayores de 18 años, residentes en Chile, con cuenta en RepuesTop, participando con [su perfil de comprador]. No participan trabajadores ni representantes de la empresa, sus cónyuges, convivientes civiles ni parientes hasta el segundo grado, ni quienes tengan suspendida su participación en la Comunidad.
3. Cómo participar: publicar en la Comunidad, desde el botón "Participar" del concurso, [qué hay que publicar], aceptando estas bases. Una participación por persona. Es gratis y no exige comprar.
4. Plazo: desde el [fecha y hora de inicio] hasta el [fecha y hora de cierre], hora de Chile continental.
5. Premio: [cantidad] premio(s) consistente(s) en [descripción detallada], avaluado(s) en $[monto]. No es canjeable por dinero ni transferible.
6. Selección: el [fecha], RepuesTop elegirá al ganador por [sorteo al azar / criterio de selección] entre las participaciones visibles que cumplan estas bases. Antes revisará las ocultas por reportes. Quedan fuera las eliminadas por su autor, las que sigan ocultas y las de cuentas cerradas.
7. Aviso y resultado: el ganador recibirá una notificación en la aplicación y el equipo le escribirá al correo de su cuenta. El resultado se publicará en la ficha del concurso, con su apodo o nombre abreviado.
8. Reclamo y entrega: el ganador tiene [número] días corridos desde el aviso para reclamar el premio escribiendo a soporte@repuestop.cl. RepuesTop lo entregará [dónde y cómo] dentro de [plazo] desde el reclamo, con el despacho a cargo de [quién]. Podrá pedir la cédula de identidad para verificar identidad y edad. Si no se reclama en el plazo o no se cumplen las bases, [se elige otro ganador / el premio queda sin efecto].
9. Contenido: la participación debe ser propia y cumplir las Normas de la Comunidad. El participante autoriza a RepuesTop a mostrarla en la Plataforma.
10. Datos personales: se usan solo para administrar el concurso, contactar al ganador, entregar el premio y cumplir obligaciones legales, según la Política de Privacidad. Responsable: COREBIT SpA, contacto@repuestop.cl.
11. Cambios o cancelación: publicado el concurso no cambian el premio, el plazo ni estas bases. Solo podrá cancelarse por causa justificada, informando el motivo, sin perjuicio de los derechos que la ley reconozca a los participantes.
12. Apple y Google no patrocinan, organizan ni participan en este concurso.
13. Consultas: soporte@repuestop.cl. Rigen las leyes de Chile y quedan a salvo los derechos de la Ley N° 19.496.`;

/** Fecha para <input type="datetime-local">, en la hora del computador. */
const aLocal = (iso: string) => {
  if (!iso) return '';
  const f = new Date(iso);
  return new Date(f.getTime() - f.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const aIso = (local: string) => (local ? new Date(local).toISOString() : '');

const VACIO: ConcursoDatos = {
  titulo: '', premio: '', descripcion: '', bases: PLANTILLA_BASES, iniciaEn: '', terminaEn: '', soloCompradores: true, imagenUrl: null, premioValor: null,
};

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL').replace(/,/g, '.')}`;

/** Así se ve la tarjeta del concurso en la app: imagen del premio con su estado, título, descripción, premio y plazo. */
function VistaPrevia({ datos }: { datos: ConcursoDatos }) {
  return (
    <div style={{ border: '1px solid #DCE3EE', borderRadius: 16, padding: 12, background: '#fff', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', aspectRatio: '16 / 9', background: 'linear-gradient(135deg, #0A2149, #0056BF)' }}>
        {datos.imagenUrl ? (
          <AuthedImage src={datos.imagenUrl} alt="Imagen del premio" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        ) : (
          <div style={{ position: 'absolute', left: 16, bottom: 16, right: 16, color: '#fff' }}>
            <div style={{ fontSize: 11, color: '#FFF8DC', fontWeight: 700, textTransform: 'uppercase' }}>Gana</div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{datos.premio || 'El premio'}</div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>Sin imagen: la app muestra esta portada con el regalo.</div>
          </div>
        )}
        <span style={{ position: 'absolute', top: 10, left: 10, background: '#FFF4D6', color: '#8A6112', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>
          ★ Concurso vigente
        </span>
      </div>
      <strong style={{ fontSize: 17, color: '#0A2149' }}>{datos.titulo || 'Título del concurso'}</strong>
      <span style={{ color: '#5B6B82', fontSize: 14 }}>{datos.descripcion || 'Descripción corta del concurso.'}</span>
      <div style={{ background: '#FFF8DC', border: '1px solid #E4C56F', borderRadius: 12, padding: '8px 12px', fontSize: 14 }}>
        <div style={{ fontSize: 11, color: '#8A6112', fontWeight: 700 }}>PREMIO</div>
        <strong>{datos.premio || '—'}</strong>
        {datos.premioValor ? <div style={{ color: '#5B6B82', fontSize: 12 }}>Valor referencial {pesos(datos.premioValor)}</div> : null}
      </div>
      <span style={{ color: '#5B6B82', fontSize: 12 }}>
        {datos.iniciaEn && datos.terminaEn ? `${formatDateTime(datos.iniciaEn)} a ${formatDateTime(datos.terminaEn)} · cuenta regresiva hasta el cierre` : 'Define las fechas para ver el plazo.'}
      </span>
    </div>
  );
}

function mensajeDe(err: unknown) {
  return (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'No se pudo completar la acción.';
}

export default function ComunidadConcursosPanel() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['concursos'], queryFn: api.getConcursos });
  // null = nada abierto; 'nuevo' = formulario vacío.
  const [abierto, setAbierto] = useState<number | 'nuevo' | null>(null);
  const concursos = data ?? [];
  const actual = typeof abierto === 'number' ? concursos.find((c) => c.id === abierto) ?? null : null;
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['concursos'] });

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Concursos de la comunidad</h2>
        <button type="button" className="primary-button" onClick={() => setAbierto('nuevo')}>Nuevo concurso</button>
      </div>
      {isError && <QueryErrorNotice error={error} what="los concursos" onRetry={refetch} />}
      {isLoading ? (
        <div className="panel-body">Cargando concursos...</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Concurso</th><th>Premio</th><th>Plazo</th><th>Estado</th><th>Participan</th><th style={{ width: 120, minWidth: 120 }}>Acciones</th></tr>
            </thead>
            <tbody>
              {concursos.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Todavía no hay concursos.</td></tr>
              ) : concursos.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.titulo}</strong></td>
                  <td>{c.premio}</td>
                  <td>{formatDateTime(c.iniciaEn)}<br />{formatDateTime(c.terminaEn)}</td>
                  <td><Badge text={SITUACION[c.situacion]?.label ?? c.situacion} variant={SITUACION[c.situacion]?.tone ?? ''} /></td>
                  <td>{c.participaciones}</td>
                  <td><button type="button" className="row-action" style={{ width: 'auto', minWidth: 96, padding: '6px 12px', whiteSpace: 'nowrap' }} onClick={() => setAbierto(c.id)}>Abrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={abierto != null} onClose={() => setAbierto(null)} title={abierto === 'nuevo' ? 'Nuevo concurso' : actual?.titulo ?? 'Concurso'} wide>
        {abierto === 'nuevo' || actual?.situacion === 'BORRADOR' ? (
          <Formulario key={String(abierto)} ficha={actual} onGuardado={async (f) => { await refrescar(); setAbierto(f.id); }} />
        ) : actual ? (
          <Seguimiento key={actual.id} ficha={actual} onCambio={refrescar} />
        ) : null}
      </Modal>
    </div>
  );
}

/** Rojo de los campos por corregir. */
const ROJO = '#B42318';
const conError = (hay: boolean) => (hay ? { borderColor: ROJO, boxShadow: `0 0 0 1px ${ROJO}`, background: '#FEF3F2' } : undefined);

function MensajeCampo({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return <span id={id} role="alert" style={{ color: ROJO, fontWeight: 600, fontSize: 12 }}>{texto}</span>;
}

function Formulario({ ficha, onGuardado }: { ficha: ConcursoFicha | null; onGuardado: (f: ConcursoFicha) => void }) {
  const [datos, setDatos] = useState<ConcursoDatos>(ficha ?? VACIO);
  const [error, setError] = useState<string | null>(null);
  const [sinGuardar, setSinGuardar] = useState(ficha == null);
  // Lo que respondió el servidor, por campo; se borra el de cada campo al editarlo.
  const [delServidor, setDelServidor] = useState<ErroresConcurso>({});
  // Tras el primer intento de guardar o publicar, cada campo se marca en rojo apenas falta algo.
  const [intento, setIntento] = useState<'guardar' | 'publicar' | null>(null);
  const basesRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const cambiar = (cambio: Partial<ConcursoDatos>) => {
    setDatos((d) => ({ ...d, ...cambio }));
    setSinGuardar(true);
    setDelServidor((e) => {
      const sigue = { ...e };
      (Object.keys(cambio) as CampoConcurso[]).forEach((k) => delete sigue[k]);
      return sigue;
    });
  };

  const locales = intento ? validarConcurso(datos, intento === 'publicar') : {};
  const errores: ErroresConcurso = { ...delServidor, ...locales };
  const pendientes = pendientesEntreCorchetes(datos.bases);

  /** Lleva la vista al primer campo en rojo. */
  const irAlPrimero = (lista: ErroresConcurso) => {
    const primero = ORDEN_CAMPOS.find((c) => lista[c]);
    if (!primero) return;
    window.setTimeout(() => {
      const el = formRef.current?.querySelector<HTMLElement>(`[data-campo="${primero}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 0);
  };

  const alFallar = (e: unknown) => {
    const porCampo = erroresDelServidor(e);
    setDelServidor(porCampo);
    setError(hayErrores(porCampo) ? null : mensajeDe(e));
    irAlPrimero(porCampo);
  };

  const guardar = useMutation({
    mutationFn: () => api.guardarConcurso(ficha?.id ?? null, datos),
    onSuccess: (f) => { setError(null); setDelServidor({}); setSinGuardar(false); onGuardado(f); },
    onError: alFallar,
  });
  // Publicar guarda antes lo que haya cambiado: así nunca se publica algo distinto de lo que se ve.
  const publicar = useMutation({
    mutationFn: async () => {
      const guardada = sinGuardar || !ficha ? await api.guardarConcurso(ficha?.id ?? null, datos) : ficha;
      setSinGuardar(false);
      return api.publicarConcurso(guardada.id);
    },
    onSuccess: (f) => { setError(null); setDelServidor({}); onGuardado(f); },
    onError: alFallar,
  });
  const subir = useMutation({
    mutationFn: (archivo: File) => api.subirImagenConcurso(archivo),
    onSuccess: (url) => { setError(null); cambiar({ imagenUrl: url }); },
    onError: (e) => setDelServidor((d) => ({ ...d, imagenUrl: mensajeDe(e) })),
  });
  const elegirImagen = (archivo: File | undefined) => {
    if (!archivo) return;
    if (!/^image\/(jpeg|png)$/.test(archivo.type)) { setDelServidor((d) => ({ ...d, imagenUrl: 'La imagen debe ser JPG o PNG.' })); return; }
    if (archivo.size > 5 * 1024 * 1024) { setDelServidor((d) => ({ ...d, imagenUrl: 'La imagen no puede pesar más de 5 MB.' })); return; }
    subir.mutate(archivo);
  };

  const intentarGuardar = () => {
    setIntento('guardar');
    const faltan = validarConcurso(datos, false);
    if (hayErrores(faltan)) { irAlPrimero(faltan); return; }
    guardar.mutate();
  };
  const intentarPublicar = () => {
    setIntento('publicar');
    const faltan = validarConcurso(datos, true);
    if (hayErrores(faltan)) { irAlPrimero(faltan); return; }
    if (window.confirm('¿Publicar el concurso? Después ya no se pueden cambiar el premio, el plazo ni las bases.')) publicar.mutate();
  };

  /** Selecciona en las bases el texto entre corchetes para escribir encima. */
  const irAPendiente = (texto: string) => {
    const area = basesRef.current;
    if (!area) return;
    const desde = area.value.indexOf(texto);
    if (desde < 0) return;
    area.focus();
    area.setSelectionRange(desde, desde + texto.length);
    // Lleva la línea a la vista dentro del cuadro de texto.
    const lineas = area.value.slice(0, desde).split('\n').length;
    area.scrollTop = Math.max(0, (lineas - 3) * 20);
  };

  const campo = { display: 'flex', flexDirection: 'column' as const, gap: 4, fontWeight: 700 };
  const ayuda = { fontWeight: 400, fontSize: 12, color: '#5B6B82' };
  const props = (c: CampoConcurso) => ({
    'data-campo': c,
    'aria-invalid': errores[c] ? true : undefined,
    'aria-describedby': errores[c] ? `error-${c}` : undefined,
    style: conError(!!errores[c]),
  });
  const listaErrores = ORDEN_CAMPOS.filter((c) => errores[c]);

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
    <div ref={formRef} style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: '1 1 420px', minWidth: 0 }}>
      <label style={campo}>
        Título
        <input className="input" maxLength={120} value={datos.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} {...props('titulo')} />
        <MensajeCampo id="error-titulo" texto={errores.titulo} />
      </label>
      <label style={campo}>
        Premio
        <input className="input" maxLength={160} placeholder="Ej.: Gift Card de $100.000 en combustible" value={datos.premio} onChange={(e) => cambiar({ premio: e.target.value })} {...props('premio')} />
        <MensajeCampo id="error-premio" texto={errores.premio} />
      </label>
      <label style={campo}>
        Valor del premio en pesos (opcional)
        <input
          className="input"
          inputMode="numeric"
          placeholder="Ej.: 100000"
          value={datos.premioValor ?? ''}
          onChange={(e) => { const limpio = e.target.value.replace(/\D/g, ''); cambiar({ premioValor: limpio ? Number(limpio) : null }); }}
          {...props('premioValor')}
        />
        <span style={ayuda}>Se muestra en el detalle y suma en «en premios entregados» cuando hay ganador.</span>
        <MensajeCampo id="error-premioValor" texto={errores.premioValor} />
      </label>
      <label style={campo}>
        Descripción corta (se ve en la tarjeta)
        <input className="input" maxLength={300} value={datos.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} {...props('descripcion')} />
        <MensajeCampo id="error-descripcion" texto={errores.descripcion} />
      </label>
      <div style={campo}>
        Imagen del premio
        <span style={ayuda}>JPG o PNG hasta 5 MB, idealmente horizontal (16:9). Sin imagen, la app muestra una portada con el regalo.</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <label className="secondary-button" data-campo="imagenUrl" tabIndex={-1} style={{ cursor: subir.isPending ? 'wait' : 'pointer', fontWeight: 600, ...conError(!!errores.imagenUrl) }}>
            {subir.isPending ? 'Subiendo...' : datos.imagenUrl ? 'Cambiar imagen' : 'Subir imagen'}
            <input type="file" accept="image/jpeg,image/png" hidden disabled={subir.isPending} onChange={(e) => { elegirImagen(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {datos.imagenUrl && (
            <button type="button" className="row-action" style={{ width: 'auto', padding: '6px 12px' }} onClick={() => cambiar({ imagenUrl: null })}>Quitar imagen</button>
          )}
        </div>
        <MensajeCampo id="error-imagenUrl" texto={errores.imagenUrl} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label style={campo}>
          Comienza
          <input type="datetime-local" className="input" value={aLocal(datos.iniciaEn)} onChange={(e) => cambiar({ iniciaEn: aIso(e.target.value) })} {...props('iniciaEn')} />
          <MensajeCampo id="error-iniciaEn" texto={errores.iniciaEn} />
        </label>
        <label style={campo}>
          Cierra
          <input type="datetime-local" className="input" value={aLocal(datos.terminaEn)} onChange={(e) => cambiar({ terminaEn: aIso(e.target.value) })} {...props('terminaEn')} />
          <MensajeCampo id="error-terminaEn" texto={errores.terminaEn} />
        </label>
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={datos.soloCompradores} onChange={(e) => cambiar({ soloCompradores: e.target.checked })} />
        Participan solo compradores
      </label>
      <div style={campo}>
        <label htmlFor="concurso-bases">Bases (borrador de partida: completa lo que está entre corchetes y hazlas revisar)</label>
        {pendientes.length > 0 && (
          <div
            style={{
              display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 10, fontWeight: 400,
              background: errores.bases ? '#FEF3F2' : '#FFF8E5', border: `1px solid ${errores.bases ? ROJO : '#E4C56F'}`,
            }}
          >
            <span style={{ fontSize: 13, color: errores.bases ? ROJO : '#8A6112', fontWeight: 700 }}>
              {`Por completar en las bases (${pendientes.length}). Toca uno para ir a él:`}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {pendientes.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => irAPendiente(p)}
                  style={{ border: `1px solid ${errores.bases ? ROJO : '#E4C56F'}`, background: '#fff', borderRadius: 999, padding: '3px 10px', fontSize: 12, cursor: 'pointer', color: '#1F2A3D' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
        <textarea
          id="concurso-bases"
          ref={basesRef}
          className="input"
          rows={12}
          value={datos.bases}
          onChange={(e) => cambiar({ bases: e.target.value })}
          {...props('bases')}
          style={{ width: '100%', resize: 'vertical', fontWeight: 400, ...conError(!!errores.bases) }}
        />
        <MensajeCampo id="error-bases" texto={errores.bases} />
      </div>

      {listaErrores.length > 0 && (
        <div className="notice notice-error" role="alert">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <p style={{ fontWeight: 700 }}>
            <UiIcon name="alert" /> {intento === 'publicar' ? 'Para publicar falta corregir:' : 'Para guardar falta corregir:'}
          </p>
          <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
            {listaErrores.map((c) => (
              <li key={c}>
                <button type="button" onClick={() => irAlPrimero({ [c]: errores[c] })} style={{ background: 'none', border: 'none', padding: 0, color: ROJO, textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>
                  {NOMBRE_CAMPO[c]}
                </button>
                {`: ${errores[c]}`}
              </li>
            ))}
          </ul>
          </div>
        </div>
      )}
      {error && <div className="notice notice-error" role="alert"><p><UiIcon name="alert" /> {error}</p></div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" className="secondary-button" disabled={guardar.isPending || publicar.isPending || subir.isPending} onClick={intentarGuardar}>Guardar borrador</button>
        <button type="button" className="primary-button" disabled={guardar.isPending || publicar.isPending || subir.isPending} onClick={intentarPublicar}>
          {publicar.isPending ? 'Publicando...' : 'Publicar'}
        </button>
      </div>
    </div>
    <div style={{ flex: '0 1 320px', minWidth: 260, display: 'flex', flexDirection: 'column', gap: 8, position: 'sticky', top: 0 }}>
      <strong>Así se verá en la app</strong>
      <VistaPrevia datos={datos} />
    </div>
    </div>
  );
}

function Seguimiento({ ficha, onCambio }: { ficha: ConcursoFicha; onCambio: () => void }) {
  const [elegida, setElegida] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: participantes } = useQuery({ queryKey: ['concursos', ficha.id, 'participantes'], queryFn: () => api.getParticipantes(ficha.id) });

  const accion = useMutation({
    mutationFn: (hacer: () => Promise<unknown>) => hacer(),
    onSuccess: () => { setError(null); setCancelando(false); onCambio(); },
    onError: (e) => setError(mensajeDe(e)),
  });
  const puedeElegir = ficha.situacion === 'EN_REVISION';
  const puedeCancelar = ficha.situacion !== 'CANCELADO' && ficha.situacion !== 'FINALIZADO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div><Badge text={SITUACION[ficha.situacion]?.label ?? ficha.situacion} variant={SITUACION[ficha.situacion]?.tone ?? ''} /></div>
      {ficha.imagenUrl && <AuthedImage src={ficha.imagenUrl} alt="Imagen del premio" style={{ width: '100%', maxWidth: 420, aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 12 }} />}
      <DetailRow label="Premio" value={ficha.premioValor ? `${ficha.premio} · ${pesos(ficha.premioValor)}` : ficha.premio} />
      <DetailRow label="Plazo" value={`${formatDateTime(ficha.iniciaEn)} a ${formatDateTime(ficha.terminaEn)}`} />
      <DetailRow label="Participan" value={ficha.soloCompradores ? 'Solo compradores' : 'Todos los perfiles'} />
      <DetailRow label="Publicado por" value={ficha.publicadoPor || '—'} />
      {ficha.motivoCancelacion && <DetailRow label="Motivo de cancelación" value={ficha.motivoCancelacion} />}
      {ficha.ganadorNombre && (
        <DetailRow
          label="Ganador"
          value={`${ficha.ganadorNombre} (${ficha.ganadorEmail ?? 'sin correo'}) · ${ficha.ganadorMetodo === 'SORTEO' ? 'sorteo' : 'elegido'} por ${ficha.ganadorElegidoPor}${ficha.ganadorElegidoEn ? `, ${formatDateTime(ficha.ganadorElegidoEn)}` : ''}`}
        />
      )}
      <details>
        <summary>Bases publicadas</summary>
        <p style={{ whiteSpace: 'pre-wrap' }}>{ficha.bases}</p>
      </details>

      <strong>Participaciones que pueden ganar ({participantes?.length ?? 0})</strong>
      <div className="table-wrap">
        <table>
          <thead><tr>{puedeElegir && <th>Elegir</th>}<th>Participación</th><th>Autor</th><th>Me gusta</th><th>Fecha</th></tr></thead>
          <tbody>
            {(participantes ?? []).map((p) => (
              <tr key={p.publicacionId}>
                {puedeElegir && <td><input type="radio" name="ganador" aria-label={`Elegir ${p.titulo}`} checked={elegida === p.publicacionId} onChange={() => setElegida(p.publicacionId)} /></td>}
                <td><strong>{p.titulo}</strong>{p.publicacionId === ficha.ganadorPublicacionId && <> <Badge text="Ganadora" variant="violet" /></>}</td>
                <td>{p.autorNombre}<br />{p.autorEmail}</td>
                <td>{p.meGusta}</td>
                <td>{formatDateTime(p.creadoEn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <div className="notice notice-error" role="alert"><p><UiIcon name="alert" /> {error}</p></div>}
      {cancelando && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 700 }}>
          Motivo de la cancelación
          <textarea className="input" rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}>
        {puedeCancelar && (cancelando ? (
          <button type="button" className="danger-button" disabled={!motivo.trim() || accion.isPending} onClick={() => accion.mutate(() => api.cancelarConcurso(ficha.id, motivo.trim()))}>
            Confirmar cancelación
          </button>
        ) : (
          <button type="button" className="secondary-button" onClick={() => setCancelando(true)}>Cancelar concurso</button>
        ))}
        {puedeElegir && (
          <>
            <button type="button" className="secondary-button" disabled={accion.isPending || !participantes?.length}
              onClick={() => { if (window.confirm('¿Sortear al ganador entre las participaciones de la lista? No se puede repetir.')) accion.mutate(() => api.elegirGanador(ficha.id, null, true)); }}>
              Sortear ganador
            </button>
            <button type="button" className="primary-button" disabled={accion.isPending || elegida == null}
              onClick={() => { if (window.confirm('¿Confirmar este ganador? No se puede cambiar.')) accion.mutate(() => api.elegirGanador(ficha.id, elegida, false)); }}>
              Declarar ganador
            </button>
          </>
        )}
      </div>
    </div>
  );
}
