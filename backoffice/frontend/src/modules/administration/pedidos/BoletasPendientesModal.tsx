import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ETIQUETA_PERFIL,
  getBoletasPendientes,
  getSugerenciaAgrupada,
  registrarDocumentoAgrupado,
  type PerfilPendiente,
  type SugerenciaAgrupada,
} from '@/api/pedidosCuenta';
import { mensajeDeError } from '@/api/client';
import UiIcon from '@/components/shared/UiIcon';
import { showToast } from '@/components/layout/Toast';
import { emitirBoletaAgrupada, useFacturacion } from '@/api/facturacion';
import { formatRut, validateRut } from '@/utils/rut';
import EmitirDocumento from '../pagos/EmitirDocumento';
import { formatDate, formatMoney, normalizeText } from '../utils';

const MAX_PDF = 10 * 1024 * 1024;
const TONO_PERFIL = { TIENDA: 'tone-blue', TALLER: 'tone-violet', AUTOMOTORA: 'tone-amber', COMPRADOR: 'tone-gray' } as const;

/** Hoy en Chile ("2026-12-18"): la fecha de emisión si se carga el documento al momento. */
const hoyChile = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
const llave = (p: PerfilPendiente) => `${p.perfil}-${p.duenoId}`;

/** Días desde el pago más antiguo: lo que lleva esperando su documento. */
function espera(desde: string | null) {
  if (!desde) return null;
  const dias = Math.floor((Date.now() - new Date(desde).getTime()) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

/** Datos del SII y PDF para un documento que cubre lo elegido del perfil. */
function Emision({ perfil, claves, onListo }: { perfil: PerfilPendiente; claves: string[]; onListo: () => void }) {
  const queryClient = useQueryClient();
  const { data: sugerencia, isLoading, isError } = useQuery({
    queryKey: ['boleta-agrupada-sugerencia', perfil.perfil, perfil.duenoId, claves.join(',')],
    queryFn: () => getSugerenciaAgrupada(perfil.perfil, perfil.duenoId, claves),
    enabled: claves.length > 0,
  });
  if (!claves.length) return <p className="row-sub">Elige al menos una compra para emitir el documento.</p>;
  if (isLoading) return <p className="row-sub">Preparando los datos del documento…</p>;
  if (isError || !sugerencia) return <p className="row-sub" role="alert">No pudimos preparar los datos del documento.</p>;
  return <Formulario key={claves.join(',')} perfil={perfil} claves={claves} sugerencia={sugerencia}
    onListo={() => {
      queryClient.invalidateQueries({ queryKey: ['boletas-pendientes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-suscripciones'] });
      queryClient.invalidateQueries({ queryKey: ['admin-compras-extra'] });
      queryClient.invalidateQueries({ queryKey: ['cobros-por-facturar'] });
      queryClient.invalidateQueries({ queryKey: ['planes-resumen'] });
      onListo();
    }} />;
}

function Formulario({ perfil, claves, sugerencia, onListo }: {
  perfil: PerfilPendiente; claves: string[]; sugerencia: SugerenciaAgrupada; onListo: () => void;
}) {
  const [tipo, setTipo] = useState<'FACTURA' | 'BOLETA'>(sugerencia.tipo);
  const [rut, setRut] = useState(sugerencia.rut ? formatRut(sugerencia.rut) : '');
  const [razonSocial, setRazonSocial] = useState(sugerencia.razonSocial ?? '');
  const [folio, setFolio] = useState('');
  const [emision, setEmision] = useState(hoyChile());
  const [archivo, setArchivo] = useState<File | null>(null);
  const [emitiendo, setEmitiendo] = useState(false);
  const { disponible } = useFacturacion();

  const esFactura = tipo === 'FACTURA';
  const faltan = [!sugerencia.giro?.trim() && 'el giro', !sugerencia.direccion?.trim() && 'la dirección'].filter(Boolean);
  const rutOk = !esFactura || validateRut(rut);
  const folioOk = /^\d{1,10}$/.test(folio.trim());
  const pdfOk = archivo != null && archivo.size <= MAX_PDF && /\.pdf$/i.test(archivo.name);
  const listo = rutOk && folioOk && pdfOk && emision !== '' && emision <= hoyChile();

  const guardar = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('archivo', archivo as File);
      claves.forEach((clave) => form.append('items', clave));
      form.append('tipo', tipo);
      form.append('folio', folio.trim());
      form.append('fechaEmision', emision);
      if (rut.trim()) form.append('rut', rut.trim());
      if (razonSocial.trim()) form.append('razonSocial', razonSocial.trim());
      return registrarDocumentoAgrupado(perfil.perfil, perfil.duenoId, form);
    },
    onSuccess: () => {
      showToast(`Documento registrado. Le enviamos un correo a ${perfil.nombre ?? 'el perfil'} con todo lo comprado.`);
      onListo();
    },
    onError: (error) => showToast(mensajeDeError(error, 'No se pudo registrar el documento')),
  });

  return (
    <div className="bp-form">
      <div className="bp-sii">
        <strong>{disponible ? 'Lo que lleva el documento' : 'Para el Portal MIPYME del SII'}</strong>
        <ol>{sugerencia.detalle.map((linea, i) => <li key={i}>{linea}</li>)}</ol>
        <div className="bp-montos">
          <span>Neto <strong>{formatMoney(sugerencia.neto)}</strong></span>
          <span>IVA <strong>{formatMoney(sugerencia.iva)}</strong></span>
          <span>Total <strong>{formatMoney(sugerencia.total)}</strong></span>
        </div>
      </div>

      <div className="bp-campos">
        <label>Tipo
          <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value as 'FACTURA' | 'BOLETA')}>
            <option value="BOLETA">Boleta</option>
            <option value="FACTURA">Factura</option>
          </select>
        </label>
        {esFactura ? (
          <>
            <label>RUT del receptor
              <input className="input" value={rut} onChange={(e) => setRut(formatRut(e.target.value))} placeholder="12.345.678-9"
                style={rut && !rutOk ? { borderColor: '#dc2626' } : undefined} />
            </label>
            <label>Razón social
              <input className="input" value={razonSocial} maxLength={200} onChange={(e) => setRazonSocial(e.target.value)} />
            </label>
          </>
        ) : null}
      </div>

      {esFactura ? (
        <dl className="bp-receptor">
          <dt>Giro</dt><dd>{sugerencia.giro?.trim() || 'Sin dato'}</dd>
          <dt>Dirección</dt><dd>{sugerencia.direccion?.trim() || 'Sin dato'}</dd>
          {faltan.length > 0 && <dd className="bp-alerta" role="alert">Falta {faltan.join(' y ')} para la factura: pídelo antes de emitirla.</dd>}
        </dl>
      ) : null}

      <EmitirDocumento nombre={esFactura ? 'factura' : 'boleta'} total={formatMoney(sugerencia.total)}
        receptor={razonSocial.trim() || perfil.nombre || 'el perfil'}
        falta={!rutOk ? 'Falta un RUT válido.' : esFactura && !razonSocial.trim() ? 'Falta la razón social.' : esFactura && faltan.length ? `Falta ${faltan.join(' y ')}.` : null}
        emitir={() => emitirBoletaAgrupada(perfil.perfil, perfil.duenoId, { items: claves, tipo, rut: rut.trim() || null, razonSocial: razonSocial.trim() || null })}
        onEmitido={onListo} onOcupado={setEmitiendo} />

      <div className="bp-campos">
        <label>Folio
          <input className="input" value={folio} inputMode="numeric" placeholder="Ej. 1234"
            onChange={(e) => setFolio(e.target.value.replace(/\D/g, '').slice(0, 10))} />
        </label>
        <label>Fecha de emisión
          <input className="input" type="date" value={emision} max={hoyChile()} onChange={(e) => setEmision(e.target.value)} />
        </label>
      </div>

      <div className="bp-archivo">
        <label className="secondary-button">
          <UiIcon name="upload" />{archivo ? 'Cambiar PDF' : 'Adjuntar PDF'}
          <input type="file" accept="application/pdf,.pdf" aria-label="PDF del documento" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
        </label>
        <span className="row-sub">{archivo ? archivo.name : 'Ningún archivo'}</span>
        {archivo && !pdfOk ? <span className="bp-alerta">Debe ser un PDF de hasta 10 MB.</span> : null}
      </div>

      <div className="bp-enviar">
        <span className="row-sub"><UiIcon name="message" />Se envía un solo correo a {sugerencia.email ?? 'su correo'} con el PDF y el detalle de {claves.length === 1 ? 'la compra' : `las ${claves.length} compras`}.</span>
        <button type="button" className={disponible ? 'secondary-button' : 'primary-button'} disabled={!listo || guardar.isPending || emitiendo} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Enviando…' : 'Adjuntar y enviar correo'}
        </button>
      </div>
    </div>
  );
}

/**
 * Acceso rápido de Pedidos: todos los perfiles a los que se les debe boleta o factura, juntando su plan y sus compras
 * de la Tiendita. Se emite un solo documento por todo lo elegido y el perfil recibe un solo correo.
 */
export default function BoletasPendientesModal({ onClose }: { onClose: () => void }) {
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['boletas-pendientes'], queryFn: getBoletasPendientes });
  const [query, setQuery] = useState('');
  const [elegido, setElegido] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [onClose]);

  const perfiles = useMemo(() => {
    const term = normalizeText(query);
    return (data ?? []).filter((p) => !term || normalizeText(`${p.nombre ?? ''} ${p.email ?? ''} ${p.rut ?? ''}`).includes(term));
  }, [data, query]);
  const actual = (data ?? []).find((p) => llave(p) === elegido) ?? perfiles[0] ?? null;
  const total = (data ?? []).reduce((suma, p) => suma + p.total, 0);

  // Al cambiar de perfil, todo lo pendiente parte marcado: lo normal es una boleta por todo.
  useEffect(() => {
    if (actual) setMarcadas(Object.fromEntries(actual.items.map((i) => [i.clave, true])));
  }, [actual ? llave(actual) : null, actual?.items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const claves = actual ? actual.items.filter((i) => marcadas[i.clave]).map((i) => i.clave) : [];
  const elegidoTotal = actual ? actual.items.filter((i) => marcadas[i.clave]).reduce((s, i) => s + i.monto, 0) : 0;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal-panel modal-panel--wide bp-panel" role="dialog" aria-modal="true" aria-label="Boletas pendientes"
        onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-block">
            <h2>Boletas pendientes</h2>
            <p>{data ? `${data.length} ${data.length === 1 ? 'perfil' : 'perfiles'} · ${formatMoney(total)} por emitir, planes y Tiendita juntos` : 'Planes y Tiendita juntos, por perfil'}</p>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Cerrar"><UiIcon name="close" /></button>
        </div>

        {isError ? (
          <div className="notice notice-error" role="alert">
            <p><UiIcon name="alert" /> No se pudieron cargar las boletas pendientes: {mensajeDeError(error)}</p>
            <button type="button" className="ghost-button" onClick={() => void refetch()}>Reintentar</button>
          </div>
        ) : isLoading ? (
          <div className="empty-state">Buscando lo que falta por emitir…</div>
        ) : !data?.length ? (
          <div className="bp-vacio"><UiIcon name="check" /><strong>No hay boletas pendientes</strong><span>Todo lo pagado en la plataforma ya tiene su boleta o factura.</span></div>
        ) : (
          <div className="bp-cuerpo">
            <aside className="bp-lista">
              <input className="input" type="search" placeholder="Buscar perfil, correo o RUT…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <ul>
                {perfiles.map((p) => (
                  <li key={llave(p)}>
                    <button type="button" className={actual && llave(actual) === llave(p) ? 'activo' : undefined} onClick={() => setElegido(llave(p))}>
                      <span className="bp-nombre">{p.nombre ?? 'Sin nombre'}</span>
                      <span className={`status-pill ${TONO_PERFIL[p.perfil]}`}>{ETIQUETA_PERFIL[p.perfil]}</span>
                      <span className="bp-resumen">{p.cantidad} {p.cantidad === 1 ? 'compra' : 'compras'} · <strong>{formatMoney(p.total)}</strong></span>
                      <span className="bp-espera">Espera desde {espera(p.desde) ?? '—'}</span>
                    </button>
                  </li>
                ))}
                {!perfiles.length && <li className="row-sub">Ningún perfil coincide con la búsqueda.</li>}
              </ul>
            </aside>

            {actual ? (
              <div className="bp-detalle">
                <header>
                  <div>
                    <h3>{actual.nombre ?? 'Sin nombre'}</h3>
                    <span className="row-sub">{ETIQUETA_PERFIL[actual.perfil]} · {actual.email ?? 'sin correo'}{actual.rut ? ` · RUT ${formatRut(actual.rut)}` : ''}</span>
                  </div>
                  <span className="bp-total">{formatMoney(elegidoTotal)}</span>
                </header>
                <table className="wide-table bp-items">
                  <thead><tr><th aria-label="Incluir" /><th>Compra</th><th>Origen</th><th>Pagado</th><th>Monto</th></tr></thead>
                  <tbody>
                    {actual.items.map((i) => (
                      <tr key={i.clave} className={marcadas[i.clave] ? undefined : 'bp-fuera'}>
                        <td><input type="checkbox" checked={!!marcadas[i.clave]} aria-label={`Incluir ${i.detalle}`}
                          onChange={(e) => setMarcadas((m) => ({ ...m, [i.clave]: e.target.checked }))} /></td>
                        <td>{i.detalle}</td>
                        <td><span className={`status-pill ${i.origen === 'PLAN' ? 'tone-blue' : 'tone-amber'}`}>{i.origen === 'PLAN' ? `Plan · ${i.concepto}` : 'Tiendita'}</span></td>
                        <td>{i.pagadoAt ? formatDate(i.pagadoAt) : '—'}</td>
                        <td className="value-cell">{formatMoney(i.monto)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Emision perfil={actual} claves={claves} onListo={() => setElegido(null)} />
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
