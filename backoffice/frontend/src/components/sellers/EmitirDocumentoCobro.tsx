import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSugerenciaDocumentoCobro, registrarDocumentoCobro, type PerfilCobro, type SugerenciaDocumentoCobro } from '@/api/planes';

/** Lo que el formulario necesita de un cobro de tienda o de taller. */
type CobroEmitible = { id: number };
import { showToast } from '@/components/layout/Toast';
import { formatRut, validateRut } from '@/utils/rut';

const CAMPO = { boxSizing: 'border-box', padding: 10, border: '1px solid #cbd5e1', borderRadius: 10, font: 'inherit', background: '#fff' } as const;
const MAX_PDF = 10 * 1024 * 1024;

const pesos = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;

/** Hoy en Chile ("2026-12-01"): es la fecha en que se emite si se carga el documento al momento. */
const hoyChile = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });

function Formulario({ cobro, sugerencia, sellerId, perfil, onListo, onCancelar }: {
  cobro: CobroEmitible; sugerencia: SugerenciaDocumentoCobro; sellerId: number; perfil: PerfilCobro; onListo: () => void; onCancelar: () => void;
}) {
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<'FACTURA' | 'BOLETA'>(sugerencia.tipo);
  const [rut, setRut] = useState(sugerencia.rut ? formatRut(sugerencia.rut) : '');
  const [razonSocial, setRazonSocial] = useState(sugerencia.razonSocial ?? '');
  const [folio, setFolio] = useState('');
  const [emision, setEmision] = useState(hoyChile());
  const [archivo, setArchivo] = useState<File | null>(null);

  const esFactura = tipo === 'FACTURA';
  // El SII exige giro y direccion del receptor en toda factura: se muestran para copiarlos y se avisa si faltan.
  const faltan = [!sugerencia.giro?.trim() && 'el giro', !sugerencia.direccion?.trim() && 'la dirección'].filter(Boolean);
  const rutOk = !esFactura || validateRut(rut);
  const folioOk = /^\d{1,10}$/.test(folio.trim());
  const pdfOk = archivo != null && archivo.size <= MAX_PDF && /\.pdf$/i.test(archivo.name);
  const listo = rutOk && folioOk && pdfOk && emision !== '' && emision <= hoyChile();

  const guardar = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('archivo', archivo as File);
      form.append('tipo', tipo);
      form.append('folio', folio.trim());
      form.append('fechaEmision', emision);
      if (rut.trim()) form.append('rut', rut.trim());
      if (razonSocial.trim()) form.append('razonSocial', razonSocial.trim());
      return registrarDocumentoCobro(cobro.id, form, perfil);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [perfil === 'taller' ? 'taller-plan' : 'seller-plan', sellerId] });
      queryClient.invalidateQueries({ queryKey: ['planes-resumen'] });
      queryClient.invalidateQueries({ queryKey: ['cobros-por-facturar'] });
      showToast(`Documento registrado. Se envió ${perfil === 'taller' ? 'al taller' : 'a la tienda'}.`);
      onListo();
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      showToast(error?.response?.data?.message || 'No se pudo registrar el documento');
    },
  });

  return (
    <div style={{ display: 'grid', gap: 8, padding: 12, border: '1px solid #e2e8f0', borderRadius: 12 }}>
      <strong>Emitir documento</strong>
      <span className="row-sub">{sugerencia.detalle}</span>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <span>Neto <strong>{pesos(sugerencia.neto)}</strong></span>
        <span>IVA <strong>{pesos(sugerencia.iva)}</strong></span>
        <span>Total <strong>{pesos(sugerencia.total)}</strong></span>
      </div>
      <span className="row-sub">Se emite en el Portal MIPYME del SII; aquí se carga el PDF y el folio.</span>
      <select value={tipo} onChange={(e) => setTipo(e.target.value as 'FACTURA' | 'BOLETA')} aria-label="Tipo de documento" style={{ ...CAMPO, width: 180 }}>
        <option value="FACTURA">Factura</option>
        <option value="BOLETA">Boleta</option>
      </select>
      {esFactura ? (
        <>
          <input value={rut} onChange={(e) => setRut(formatRut(e.target.value))} placeholder="RUT del receptor" aria-label="RUT del receptor"
            style={{ ...CAMPO, width: 220, borderColor: rut && !rutOk ? '#dc2626' : '#cbd5e1' }} />
          <input value={razonSocial} onChange={(e) => setRazonSocial(e.target.value)} maxLength={200} placeholder="Razón social"
            aria-label="Razón social" style={{ ...CAMPO, width: '100%' }} />
          <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 14px', alignItems: 'baseline', margin: 0 }}>
            <dt className="row-sub">Giro</dt><dd style={{ margin: 0 }}>{sugerencia.giro?.trim() || 'Sin dato'}</dd>
            <dt className="row-sub">Dirección</dt><dd style={{ margin: 0 }}>{sugerencia.direccion?.trim() || 'Sin dato'}</dd>
            <dt className="row-sub">Correo</dt><dd style={{ margin: 0 }}>{sugerencia.email || 'Sin dato'}</dd>
          </dl>
          {faltan.length > 0 && (
            <span className="row-sub" role="alert" style={{ color: '#dc2626' }}>
              Falta {faltan.join(' y ')} para la factura: pídelo antes de emitirla en el SII.
            </span>
          )}
        </>
      ) : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input value={folio} onChange={(e) => setFolio(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric"
          placeholder="Folio" aria-label="Folio" style={{ ...CAMPO, width: 140 }} />
        <input type="date" value={emision} max={hoyChile()} onChange={(e) => setEmision(e.target.value)}
          aria-label="Fecha de emisión" style={{ ...CAMPO, width: 170 }} />
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label className="secondary-button" style={{ cursor: 'pointer', position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
          {archivo ? 'Cambiar PDF' : 'Adjuntar PDF'}
          {/* Invisible pero encima del boton: asi conserva el foco del teclado y abre el selector. */}
          <input type="file" accept="application/pdf,.pdf" aria-label="PDF del documento"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
        </label>
        <span className="row-sub">{archivo ? archivo.name : 'Ningún archivo'}</span>
      </div>
      {archivo && !pdfOk ? <span className="row-sub" style={{ color: '#dc2626' }}>Debe ser un PDF de hasta 10 MB.</span> : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="primary-button" disabled={!listo || guardar.isPending} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Guardando…' : 'Registrar y enviar'}
        </button>
        <button type="button" className="secondary-button" disabled={guardar.isPending} onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  );
}

/** Carga la factura o boleta de un cobro pagado: el super administrador la emite en el SII y la registra aquí. */
export default function EmitirDocumentoCobro({ cobro, sellerId, perfil = 'tienda', onListo, onCancelar }: {
  cobro: CobroEmitible; sellerId: number; perfil?: PerfilCobro; onListo: () => void; onCancelar: () => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['doc-cobro-sugerencia', perfil, cobro.id], queryFn: () => getSugerenciaDocumentoCobro(cobro.id, perfil),
  });
  if (isLoading) return <span className="row-sub">Cargando…</span>;
  if (isError || !data) {
    return (
      <div style={{ display: 'grid', gap: 8 }}>
        <span className="row-sub">No pudimos cargar los datos del documento.</span>
        <button type="button" className="secondary-button" onClick={onCancelar}>Cerrar</button>
      </div>
    );
  }
  return <Formulario cobro={cobro} sugerencia={data} sellerId={sellerId} perfil={perfil} onListo={onListo} onCancelar={onCancelar} />;
}
