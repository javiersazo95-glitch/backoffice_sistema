import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mensajeDeError } from '@/api/client';
import {
  getCatalogoPlanes, guardarBeneficiosPlan, guardarCondicionesPlan, type BeneficioPlan, type PlanCatalogo,
} from '@/api/planes';
import { showToast } from '@/components/layout/Toast';
import { useLista } from '@/hooks/useRemoteConfig';

const MIN_MOTIVO = 10;
const MAX_MOTIVO = 300;
const OTRO = 'otro';
const SIN_LIMITE = 'SIN_LIMITE';
const CAMPO = { boxSizing: 'border-box', padding: 8, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff', width: '100%' } as const;

const respaldo = (etiquetas: string[]) => etiquetas.map((etiqueta, orden) => ({
  valor: String(orden), etiqueta, orden, descripcion: null, esDefault: false, iconoUrl: null, color: null, metadata: null,
}));
const MOTIVOS = respaldo(['Ajuste de precios de la plataforma.', 'Cambio en los costos de operación.',
  'Acuerdo entre los socios.', 'Corrección de un valor mal ingresado.']);

const pesos = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;

/** Nombre legible de cada beneficio; una clave nueva se muestra tal cual hasta que se agregue aquí. */
const ETIQUETAS: Record<string, string> = {
  'productos.max': 'Productos publicados',
  'servicios.max': 'Servicios publicados',
  'fotos.max': 'Fotos del taller',
  'pagina.color_aviso': 'Color y aviso propios',
  'pagina.destacados': 'Repuestos destacados en la página',
  'servicios.destacados': 'Servicios destacados en el perfil',
  'pagina.fotos_local': 'Fotos del local',
  'pagina.banner': 'Banner de ofertas',
  'marketing.publicaciones_mes': 'Publicaciones en redes al mes',
  'marketing.reels_mes': 'Reels en redes al mes',
  'repuestin.prioridad': 'Prioridad en Repuestín (0 ninguna, 1 Medio, 2 Avanzado)',
  'sugerido.prioridad': 'Prioridad como taller sugerido (0 ninguna, 1 Medio, 2 Avanzado)',
  'top.incluidos_mes': 'Productos Top incluidos al mes',
  'publicidad.pagada': 'Publicidad pagada',
  'portada.destacada': 'Destacado en la portada',
  'visitas.nivel': 'Nivel de visitas',
  'inventario.conectado': 'Inventario conectado',
  'recordatorios.mantencion': 'Recordatorios de mantención',
  'atencion.prioritaria': 'Atención prioritaria',
};

function Motivo({ elegido, setElegido, escrito, setEscrito, motivos }: {
  elegido: string; setElegido: (v: string) => void; escrito: string; setEscrito: (v: string) => void;
  motivos: { valor: string; etiqueta: string }[];
}) {
  return (
    <>
      <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Motivo" style={CAMPO}>
        <option value="">Elige el motivo (queda en la bitácora)</option>
        {motivos.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
        <option value={OTRO}>Otro (escribirlo)</option>
      </select>
      {elegido === OTRO ? (
        <textarea rows={2} maxLength={MAX_MOTIVO} value={escrito} onChange={(e) => setEscrito(e.target.value)}
          aria-label="Escribe el motivo" placeholder={`Escribe el motivo (mínimo ${MIN_MOTIVO} caracteres)`} style={CAMPO} />
      ) : null}
    </>
  );
}

function ControlBeneficio({ b, valor, onChange }: { b: BeneficioPlan; valor: string; onChange: (v: string) => void }) {
  const etiqueta = ETIQUETAS[b.clave] ?? b.clave;
  if (b.tipo === 'SI_NO') {
    return (
      <select value={valor} onChange={(e) => onChange(e.target.value)} aria-label={etiqueta} style={CAMPO}>
        <option value="SI">Sí</option>
        <option value="NO">No</option>
      </select>
    );
  }
  if (b.tipo === 'ENTERO') {
    const sinLimite = valor === SIN_LIMITE;
    return (
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="number" inputMode="numeric" min={0} step={1} disabled={sinLimite} aria-label={etiqueta}
          value={sinLimite ? '' : valor} placeholder={sinLimite ? 'Sin límite' : undefined} style={CAMPO}
          onChange={(e) => onChange(e.target.value)} />
        <label style={{ display: 'flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={sinLimite} onChange={(e) => onChange(e.target.checked ? SIN_LIMITE : '0')} />
          <span className="muted">Sin límite</span>
        </label>
      </div>
    );
  }
  return <input value={valor} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={etiqueta} maxLength={60} style={CAMPO} />;
}

function valorValido(b: BeneficioPlan, v: string) {
  if (b.tipo === 'SI_NO') return v === 'SI' || v === 'NO';
  if (b.tipo === 'ENTERO') return v === SIN_LIMITE || (/^\d+$/.test(v) && Number(v) <= 10000000);
  return /^[A-Z0-9_]{1,60}$/.test(v);
}

function TarjetaPlan({ plan }: { plan: PlanCatalogo }) {
  const queryClient = useQueryClient();
  const motivos = useLista('MOTIVO_PRECIO_PLAN', MOTIVOS);
  const [cond, setCond] = useState({
    implementacion: String(plan.implementacion), mensualidad: String(plan.mensualidad),
    descuentoMonto: String(plan.lanzamiento.monto), descuentoMeses: String(plan.lanzamiento.meses),
    descuentoCupo: String(plan.lanzamiento.cupo),
  });
  const [valores, setValores] = useState<Record<string, string>>(
    Object.fromEntries(plan.beneficios.map((b) => [b.clave, b.valor])));
  const [elegido, setElegido] = useState('');
  const [escrito, setEscrito] = useState('');
  const motivo = elegido === OTRO ? escrito.trim() : motivos.find((o) => o.valor === elegido)?.etiqueta ?? '';

  const actualesCond = {
    implementacion: String(plan.implementacion), mensualidad: String(plan.mensualidad),
    descuentoMonto: String(plan.lanzamiento.monto), descuentoMeses: String(plan.lanzamiento.meses),
    descuentoCupo: String(plan.lanzamiento.cupo),
  };
  const camposCond = Object.keys(actualesCond) as (keyof typeof actualesCond)[];
  const condCambia = camposCond.some((k) => Number(cond[k]) !== Number(actualesCond[k]));
  const condValida = camposCond.every((k) => cond[k] !== '' && Number.isInteger(Number(cond[k])) && Number(cond[k]) >= 0)
    && Number(cond.mensualidad) > 0 && Number(cond.descuentoMonto) <= Number(cond.mensualidad)
    && ((Number(cond.descuentoMonto) === 0) === (Number(cond.descuentoMeses) === 0));
  const cambiados = plan.beneficios.filter((b) => valores[b.clave] !== b.valor);
  const benValidos = cambiados.every((b) => valorValido(b, valores[b.clave] ?? ''));
  const motivoOk = motivo.length >= MIN_MOTIVO;

  const alGuardar = (nuevo: PlanCatalogo) => {
    queryClient.setQueryData<PlanCatalogo[]>(['planes-catalogo'],
      (prev) => (prev ?? []).map((p) => (p.codigo === nuevo.codigo ? nuevo : p)));
    showToast('Plan guardado. Rige para las altas nuevas.');
  };
  const guardarCond = useMutation({
    mutationFn: () => guardarCondicionesPlan(plan.codigo, {
      implementacion: Number(cond.implementacion), mensualidad: Number(cond.mensualidad),
      descuentoMonto: Number(cond.descuentoMonto), descuentoMeses: Number(cond.descuentoMeses),
      descuentoCupo: Number(cond.descuentoCupo), motivo,
    }),
    onSuccess: alGuardar,
    onError: (e) => showToast(mensajeDeError(e, 'No se pudieron guardar las condiciones')),
  });
  const guardarBen = useMutation({
    mutationFn: () => guardarBeneficiosPlan(plan.codigo,
      Object.fromEntries(cambiados.map((b) => [b.clave, valores[b.clave] ?? ''])), motivo),
    onSuccess: alGuardar,
    onError: (e) => showToast(mensajeDeError(e, 'No se pudieron guardar los beneficios')),
  });

  const num = (k: keyof typeof cond, titulo: string, conPesos = false) => (
    <label key={k} style={{ display: 'grid', gap: 4 }}>
      <span className="muted">{titulo}</span>
      <input type="number" inputMode="numeric" min={0} step={1} value={cond[k]} aria-label={titulo} style={CAMPO}
        onChange={(e) => setCond({ ...cond, [k]: e.target.value })} />
      {conPesos && cond[k] !== '' && Number.isInteger(Number(cond[k])) ? <span className="row-sub">{pesos(Number(cond[k]))}</span> : null}
    </label>
  );

  return (
    <article style={{ display: 'grid', gap: 12, padding: 16, border: '1px solid #e2e8f0', borderRadius: 14, background: '#fff', alignContent: 'start' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <h4 style={{ margin: 0 }}>{plan.nombre}</h4>
        <span className="muted">{plan.disponible ? 'En venta' : plan.activo ? 'Activo, interruptor apagado' : 'Aún no se vende'}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        {num('implementacion', plan.perfil === 'TALLER' ? 'Inscripción' : 'Implementación', true)}
        {num('mensualidad', 'Mensualidad (IVA incluido)', true)}
        {num('descuentoMonto', 'Descuento de lanzamiento por mes', true)}
        {num('descuentoMeses', 'Meses de descuento')}
        {num('descuentoCupo', 'Primeras cuentas con descuento')}
      </div>
      {condCambia && !condValida ? (
        <p className="muted" style={{ margin: 0 }}>Revisa: la mensualidad debe ser mayor que cero, el descuento no puede superarla y el descuento y sus meses van juntos.</p>
      ) : null}

      <h5 style={{ margin: '4px 0 0' }}>Beneficios y topes</h5>
      <div style={{ display: 'grid', gap: 8 }}>
        {plan.beneficios.map((b) => (
          <label key={b.clave} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8, alignItems: 'center' }}>
            <span>{ETIQUETAS[b.clave] ?? b.clave}</span>
            <ControlBeneficio b={b} valor={valores[b.clave] ?? ''} onChange={(v) => setValores({ ...valores, [b.clave]: v })} />
          </label>
        ))}
      </div>

      <Motivo elegido={elegido} setElegido={setElegido} escrito={escrito} setEscrito={setEscrito} motivos={motivos} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" disabled={!condCambia || !condValida || !motivoOk || guardarCond.isPending}
          onClick={() => guardarCond.mutate()}>
          {guardarCond.isPending ? 'Guardando…' : 'Guardar precios'}
        </button>
        <button type="button" className="btn primary" disabled={cambiados.length === 0 || !benValidos || !motivoOk || guardarBen.isPending}
          onClick={() => guardarBen.mutate()}>
          {guardarBen.isPending ? 'Guardando…' : `Guardar beneficios${cambiados.length ? ` (${cambiados.length})` : ''}`}
        </button>
      </div>
      <span className="muted">Lo ya aceptado por cada cuenta no cambia. Ningún tope se aplica todavía: se construye después.</span>
    </article>
  );
}

/**
 * Planes por niveles (Básico, Medio, Avanzado) de tiendas y talleres: precio, descuento de lanzamiento y beneficios
 * o topes de cada uno, editables por el super administrador con un motivo que queda en la bitácora.
 */
export default function CatalogoPlanes() {
  const { data: planes, isError } = useQuery({ queryKey: ['planes-catalogo'], queryFn: getCatalogoPlanes, retry: false });
  if (isError) return <p className="muted">Los planes los edita el super administrador.</p>;
  if (!planes) return null;
  const grupos: { titulo: string; perfil: PlanCatalogo['perfil'] }[] = [
    { titulo: 'Planes de tiendas', perfil: 'TIENDA' },
    { titulo: 'Planes de talleres', perfil: 'TALLER' },
  ];
  return (
    <section aria-label="Planes por niveles" style={{ display: 'grid', gap: 12 }}>
      <div>
        <h3 style={{ margin: 0 }}>Planes por niveles</h3>
        <p className="muted" style={{ margin: '4px 0 0' }}>Precio, lanzamiento y beneficios de cada plan. Los que aún no se venden se pueden preparar desde aquí.</p>
      </div>
      {grupos.map(({ titulo, perfil }) => (
        <div key={perfil} style={{ display: 'grid', gap: 8 }}>
          <h4 style={{ margin: 0 }}>{titulo}</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14 }}>
            {planes.filter((p) => p.perfil === perfil).map((p) => (
              <TarjetaPlan key={`${p.codigo}-${JSON.stringify([p.mensualidad, p.implementacion, p.lanzamiento, p.beneficios])}`} plan={p} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
