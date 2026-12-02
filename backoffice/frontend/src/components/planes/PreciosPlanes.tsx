import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDeError } from '@/api/client';
import {
  getPreciosPlanes, guardarPreciosTalleres, guardarPreciosTiendas, type PreciosPlanes as Precios,
} from '@/api/planes';
import { showToast } from '@/components/layout/Toast';
import { useLista } from '@/hooks/useRemoteConfig';

const MIN_MOTIVO = 10;
const MAX_MOTIVO = 300;
const OTRO = 'otro';
const CAMPO = { boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff', width: '100%' } as const;

const respaldo = (etiquetas: string[]) => etiquetas.map((etiqueta, orden) => ({
  valor: String(orden), etiqueta, orden, descripcion: null, esDefault: false, iconoUrl: null, color: null, metadata: null,
}));
const MOTIVOS = respaldo(['Ajuste de precios de la plataforma.', 'Cambio en los costos de operación.',
  'Acuerdo entre los socios.', 'Corrección de un valor mal ingresado.']);

const pesos = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;

type Perfil = 'tiendas' | 'talleres';
type Valores = Record<string, string>;

const CAMPOS: Record<Perfil, { clave: string; titulo: string; pesos: boolean; max: number }[]> = {
  tiendas: [
    { clave: 'implementacion', titulo: 'Implementación', pesos: true, max: 10000000 },
    { clave: 'mensualidad', titulo: 'Mensualidad (IVA incluido)', pesos: true, max: 10000000 },
    { clave: 'mesesGratis', titulo: 'Meses sin mensualidad', pesos: false, max: 24 },
    { clave: 'cupoMesesGratis', titulo: 'Cupo de tiendas', pesos: false, max: 100000 },
    { clave: 'diasGratisFueraCupo', titulo: 'Días sin mensualidad fuera del cupo', pesos: false, max: 365 },
    { clave: 'garantiaMeses', titulo: 'Meses de garantía', pesos: false, max: 24 },
  ],
  talleres: [
    { clave: 'inscripcion', titulo: 'Inscripción', pesos: true, max: 10000000 },
    { clave: 'mensualidad', titulo: 'Mensualidad (IVA incluido)', pesos: true, max: 10000000 },
    { clave: 'mesesGratis', titulo: 'Meses sin mensualidad', pesos: false, max: 24 },
    { clave: 'cupo', titulo: 'Cupo de talleres', pesos: false, max: 100000 },
  ],
};

function vigentes(precios: Precios, perfil: Perfil): Valores {
  const origen = precios[perfil] as unknown as Record<string, number>;
  return Object.fromEntries(CAMPOS[perfil].map(({ clave }) => [clave, String(origen[clave])]));
}

function Tarjeta({ perfil, titulo, precios }: { perfil: Perfil; titulo: string; precios: Precios }) {
  const queryClient = useQueryClient();
  const motivos = useLista('MOTIVO_PRECIO_PLAN', MOTIVOS);
  const actuales = vigentes(precios, perfil);
  const [valores, setValores] = useState<Valores>(actuales);
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const campos = CAMPOS[perfil];

  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((o) => o.valor === elegido)?.etiqueta ?? '';
  const cambios = campos.filter(({ clave }) => Number(valores[clave]) !== Number(actuales[clave]));
  const invalidos = campos.filter(({ clave, max }) => {
    const n = Number(valores[clave]);
    return valores[clave] === '' || !Number.isInteger(n) || n < 0 || n > max || (clave === 'mensualidad' && n === 0);
  });
  const listo = cambios.length > 0 && invalidos.length === 0 && motivo.length >= MIN_MOTIVO;

  const guardar = useMutation({
    mutationFn: () => {
      const n = (c: string) => Number(valores[c]);
      return perfil === 'tiendas'
        ? guardarPreciosTiendas({
          implementacion: n('implementacion'), mensualidad: n('mensualidad'), mesesGratis: n('mesesGratis'),
          cupoMesesGratis: n('cupoMesesGratis'), diasGratisFueraCupo: n('diasGratisFueraCupo'),
          garantiaMeses: n('garantiaMeses'), motivo,
        })
        : guardarPreciosTalleres({
          inscripcion: n('inscripcion'), mensualidad: n('mensualidad'), mesesGratis: n('mesesGratis'),
          cupo: n('cupo'), motivo,
        });
    },
    onSuccess: (nuevos) => {
      queryClient.setQueryData(['planes-precios'], nuevos);
      queryClient.invalidateQueries({ queryKey: ['planes-resumen'] });
      showToast('Precios guardados. Rigen para las altas nuevas.');
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudieron guardar los precios')),
  });

  return (
    <article style={{ display: 'grid', gap: 12, padding: 16, border: '1px solid #e2e8f0', borderRadius: 14, background: '#fff', alignContent: 'start' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <h3 style={{ margin: 0 }}>{titulo}</h3>
        <span className="muted">En pesos (CLP)</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        {campos.map(({ clave, titulo: etiqueta, pesos: esPesos }) => (
          <label key={clave} style={{ display: 'grid', gap: 4 }}>
            <span className="muted">{etiqueta}</span>
            <input type="number" inputMode="numeric" min={0} step={1} value={valores[clave]} style={CAMPO}
              onChange={(e) => setValores({ ...valores, [clave]: e.target.value })} aria-label={etiqueta} />
            {esPesos && valores[clave] !== '' && Number.isInteger(Number(valores[clave]))
              ? <span className="row-sub">{pesos(Number(valores[clave]))}</span> : null}
          </label>
        ))}
      </div>
      {cambios.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {cambios.map(({ clave, titulo: etiqueta, pesos: esPesos }) => (
            <li key={clave}>
              {etiqueta}: {esPesos ? pesos(Number(actuales[clave])) : actuales[clave]} → <strong>{esPesos ? pesos(Number(valores[clave] || 0)) : valores[clave]}</strong>
            </li>
          ))}
        </ul>
      ) : null}
      <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Motivo" style={CAMPO}>
        <option value="">Elige el motivo (queda en la bitácora)</option>
        {motivos.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
        <option value={OTRO}>Otro (escribirlo)</option>
      </select>
      {elegido === OTRO ? (
        <textarea rows={2} maxLength={MAX_MOTIVO} value={escrito} onChange={(e) => setEscrito(e.target.value)}
          aria-label="Escribe el motivo" placeholder={`Escribe el motivo (mínimo ${MIN_MOTIVO} caracteres)`} style={CAMPO} />
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" disabled={!listo || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar precios'}
        </button>
        <span className="muted">
          {perfil === 'tiendas'
            ? `Las tiendas ya activas conservan lo que aceptaron. Cupo usado: ${precios.tiendas.cupoUsado}.`
            : precios.talleres.activo ? 'Rige para los talleres que se inscriban después.' : 'El plan de talleres sigue apagado.'}
        </span>
      </div>
    </article>
  );
}

/**
 * Precios de los planes (inscripción, mensualidad y meses sin mensualidad) de tiendas y talleres, editables por
 * el super administrador con un motivo que queda en la bitácora. Hoy solo en pesos: el cobro en UF se construye
 * después (Flow solo cobra en pesos).
 */
export default function PreciosPlanes() {
  const { data: precios, isError } = useQuery({ queryKey: ['planes-precios'], queryFn: getPreciosPlanes, retry: false });
  if (isError) return <p className="muted">Los precios los edita el super administrador.</p>;
  if (!precios) return null;
  return (
    <section aria-label="Precios de los planes" style={{ display: 'grid', gap: 12 }}>
      <div>
        <h3 style={{ margin: 0 }}>Precios</h3>
        <p className="muted" style={{ margin: '4px 0 0' }}>Cambia la inscripción y la mensualidad sin tocar código. Todo en pesos por ahora.</p>
      </div>
      {/* key: tras guardar, cada formulario vuelve a leer lo vigente. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <Tarjeta key={`t-${JSON.stringify(precios.tiendas)}`} perfil="tiendas" titulo="Tiendas" precios={precios} />
        <Tarjeta key={`w-${JSON.stringify(precios.talleres)}`} perfil="talleres" titulo="Talleres" precios={precios} />
      </div>
    </section>
  );
}
