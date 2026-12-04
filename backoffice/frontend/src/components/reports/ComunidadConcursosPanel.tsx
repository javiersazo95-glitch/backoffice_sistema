import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '@/api/concursos';
import type { ConcursoDatos, ConcursoFicha, ConcursoSituacion } from '@/api/concursos';
import Badge from '@/components/shared/Badge';
import DetailRow from '@/components/shared/DetailRow';
import Modal from '@/components/shared/Modal';
import QueryErrorNotice from '@/components/shared/QueryErrorNotice';
import UiIcon from '@/components/shared/UiIcon';
import { formatDateTime } from '@/utils/formatters';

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

const VACIO: ConcursoDatos = { titulo: '', premio: '', descripcion: '', bases: PLANTILLA_BASES, iniciaEn: '', terminaEn: '', soloCompradores: true };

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

function Formulario({ ficha, onGuardado }: { ficha: ConcursoFicha | null; onGuardado: (f: ConcursoFicha) => void }) {
  const [datos, setDatos] = useState<ConcursoDatos>(ficha ?? VACIO);
  const [error, setError] = useState<string | null>(null);
  const [sinGuardar, setSinGuardar] = useState(ficha == null);
  const cambiar = (cambio: Partial<ConcursoDatos>) => { setDatos((d) => ({ ...d, ...cambio })); setSinGuardar(true); };

  const guardar = useMutation({
    mutationFn: () => api.guardarConcurso(ficha?.id ?? null, datos),
    onSuccess: (f) => { setError(null); setSinGuardar(false); onGuardado(f); },
    onError: (e) => setError(mensajeDe(e)),
  });
  const publicar = useMutation({
    mutationFn: () => api.publicarConcurso(ficha!.id),
    onSuccess: (f) => onGuardado(f),
    onError: (e) => setError(mensajeDe(e)),
  });
  const campo = { display: 'flex', flexDirection: 'column' as const, gap: 4, fontWeight: 700 };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <label style={campo}>Título<input className="input" maxLength={120} value={datos.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} /></label>
      <label style={campo}>Premio<input className="input" maxLength={160} value={datos.premio} onChange={(e) => cambiar({ premio: e.target.value })} /></label>
      <label style={campo}>Descripción corta (se ve en el banner)<input className="input" maxLength={300} value={datos.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} /></label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label style={campo}>Comienza<input type="datetime-local" className="input" value={aLocal(datos.iniciaEn)} onChange={(e) => cambiar({ iniciaEn: aIso(e.target.value) })} /></label>
        <label style={campo}>Cierra<input type="datetime-local" className="input" value={aLocal(datos.terminaEn)} onChange={(e) => cambiar({ terminaEn: aIso(e.target.value) })} /></label>
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={datos.soloCompradores} onChange={(e) => cambiar({ soloCompradores: e.target.checked })} />
        Participan solo compradores
      </label>
      <label style={campo}>
        Bases (borrador de partida: completa lo que está entre corchetes y hazlas revisar)
        <textarea className="input" rows={12} style={{ width: '100%', resize: 'vertical', fontWeight: 400 }} value={datos.bases} onChange={(e) => cambiar({ bases: e.target.value })} />
      </label>
      {error && <div className="notice notice-error" role="alert"><p><UiIcon name="alert" /> {error}</p></div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" className="secondary-button" disabled={guardar.isPending} onClick={() => guardar.mutate()}>Guardar borrador</button>
        {ficha && (
          <button
            type="button"
            className="primary-button"
            disabled={publicar.isPending || sinGuardar}
            title={sinGuardar ? 'Guarda los cambios antes de publicar' : undefined}
            onClick={() => { if (window.confirm('¿Publicar el concurso? Después ya no se pueden cambiar el premio, el plazo ni las bases.')) publicar.mutate(); }}
          >
            Publicar
          </button>
        )}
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
      <DetailRow label="Premio" value={ficha.premio} />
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
