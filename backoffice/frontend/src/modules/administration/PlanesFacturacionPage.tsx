import PorFacturar from '@/components/planes/PorFacturar';
import RedesYPauta from '@/components/planes/RedesYPauta';

/**
 * Documentos de los planes (inscripción y mensualidad de tiendas y talleres): los cobros ya pagados que aún no
 * tienen boleta o factura, para emitirlos junto con el resto de la contabilidad. Antes vivían en «Permisos y
 * configuración»; la emisión es la misma de las fichas.
 */
export default function PlanesFacturacionPage() {
  return (
    <section aria-label="Planes" style={{ display: 'grid', gap: 12, padding: '4px 0' }}>
      <div>
        <h2 style={{ margin: 0 }}>Planes</h2>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          Cobros de planes pagados que esperan su boleta o factura, de tiendas y de talleres.
        </p>
      </div>
      <PorFacturar />
      <RedesYPauta />
    </section>
  );
}
