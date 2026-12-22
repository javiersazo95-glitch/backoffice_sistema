import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Vista, Contadores, Pestanas, BarraBuscar, Elegir, Tabla, Estado, Aviso, Cargando, ErrorVista, Vacio, Antiguedad } from '@/components/vista';
import type { Columna } from '@/components/vista';
import { showToast } from '@/components/layout/Toast';
import { getBoletasVenta, getUrlBoletaVenta } from '@/api/boletasVenta';
import type { BoletaVenta } from '@/api/boletasVenta';
import { formatDate } from '@/utils/formatters';

type Estados = 'todas' | 'sin' | 'con';
const PERIODOS = [{ id: '30', texto: 'Últimos 30 días' }, { id: '90', texto: 'Últimos 90 días' }, { id: '365', texto: 'Último año' }];

/** Cumplimiento de boletas de venta: qué ventas tienen su documento tributario y cuáles no, con descarga para responder al SII o al SERNAC. */
export default function BoletasVentaPage() {
  const [estado, setEstado] = useState<Estados>('todas');
  const [periodo, setPeriodo] = useState('90');
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(0);
  const [bajando, setBajando] = useState<number | null>(null);

  const desde = useMemo(() => new Date(Date.now() - Number(periodo) * 86_400_000).toISOString(), [periodo]);
  const conBoleta = estado === 'todas' ? undefined : estado === 'con';
  const lista = useQuery({ queryKey: ['boletas-venta', estado, periodo, pagina], queryFn: () => getBoletasVenta({ conBoleta, desde, page: pagina }), staleTime: 30_000 });
  const total = useQuery({ queryKey: ['boletas-venta', 'total', periodo], queryFn: () => getBoletasVenta({ desde, size: 1 }), staleTime: 60_000 });
  const con = useQuery({ queryKey: ['boletas-venta', 'con', periodo], queryFn: () => getBoletasVenta({ desde, conBoleta: true, size: 1 }), staleTime: 60_000 });

  const nTotal = total.data?.totalElements;
  const nCon = con.data?.totalElements;
  const nSin = nTotal !== undefined && nCon !== undefined ? nTotal - nCon : undefined;
  const pct = nTotal && nCon !== undefined ? Math.round((nCon / nTotal) * 100) : null;

  const filas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const base = lista.data?.content ?? [];
    return q ? base.filter((b) => `${b.tienda} ${b.comprador} ${b.codigoPedido}`.toLowerCase().includes(q)) : base;
  }, [lista.data, buscar]);

  const descargar = async (b: BoletaVenta) => {
    setBajando(b.subordenId);
    try {
      window.open(await getUrlBoletaVenta(b.subordenId), '_blank', 'noopener');
    } catch {
      showToast('No se pudo abrir la boleta. Inténtalo otra vez.');
    } finally {
      setBajando(null);
    }
  };

  const columnas: Columna<BoletaVenta>[] = [
    { id: 'pedido', titulo: 'Pedido', celda: (b) => <strong>{b.codigoPedido}</strong> },
    { id: 'fecha', titulo: 'Vendido', celda: (b) => <><span>{formatDate(b.fechaPedido)}</span>{!b.boletaCargada && <><br /><Antiguedad desde={b.fechaPedido} tipo="boleta" /></>}</> },
    { id: 'tienda', titulo: 'Tienda', celda: (b) => b.tienda },
    { id: 'comprador', titulo: 'Comprador', celda: (b) => b.comprador },
    { id: 'tipo', titulo: 'Documento', celda: (b) => b.tipoDocumentoTributario ?? 'Boleta' },
    { id: 'boleta', titulo: 'Boleta', celda: (b) => b.boletaCargada ? <Estado tono="verde" icono="check">Cargada</Estado> : <Estado tono="rojo" icono="alert">Falta</Estado> },
    { id: 'accion', titulo: '', celda: (b) => b.boletaCargada ? <button type="button" className="bo-boton is-suave is-chico" disabled={bajando === b.subordenId} onClick={() => void descargar(b)}>{bajando === b.subordenId ? <span className="bo-giro" /> : null}Descargar</button> : null },
  ];

  return (
    <Vista
      vista="admin-boletas"
      icono="receipt"
      consejo={nSin && nSin > 0 ? { texto: `${nSin} ${nSin === 1 ? 'venta no tiene' : 'ventas no tienen'} su boleta en los últimos ${periodo} días. Revísalas antes de que las pida el SII o el SERNAC.`, boton: 'Ver las que faltan', alTocar: () => { setEstado('sin'); setPagina(0); }, tono: 'ambar' } : null}
      accion={<Elegir etiqueta="Período" valor={periodo} opciones={PERIODOS} onCambio={(v) => { setPeriodo(v); setPagina(0); }} />}
    >
      <Contadores
        items={[
          { id: 'total', valor: nTotal ?? null, texto: 'Ventas del período', icono: 'cart', tono: 'azul', cargando: total.isLoading },
          { id: 'con', valor: nCon ?? null, texto: 'Con boleta', icono: 'check', tono: 'verde', cargando: con.isLoading },
          { id: 'sin', valor: nSin ?? null, texto: 'Sin boleta', icono: 'alert', tono: 'rojo', urgente: true, cargando: total.isLoading || con.isLoading },
          { id: 'pct', valor: pct === null ? null : `${pct} %`, texto: 'Cumplimiento', icono: 'percent', tono: pct !== null && pct >= 95 ? 'verde' : pct !== null && pct >= 80 ? 'ambar' : 'rojo', detalle: 'Ventas que ya tienen su boleta' },
        ]}
      />
      <Aviso tono="azul" icono="info" titulo="Para qué sirve">Si el SII o un cliente (SERNAC) pide el documento de una venta, aquí ves quién vendió, a quién y si la boleta existe, y la descargas.</Aviso>
      <Pestanas etiqueta="Ventas" activa={estado} onElegir={(e) => { setEstado(e); setPagina(0); }} pestanas={[{ id: 'todas', texto: 'Todas' }, { id: 'sin', texto: 'Sin boleta', cuenta: nSin }, { id: 'con', texto: 'Con boleta' }]} />
      <BarraBuscar valor={buscar} onCambio={setBuscar} placeholder="Buscar por tienda, comprador o número de pedido" />
      {lista.isLoading ? <Cargando /> : lista.isError ? <ErrorVista onReintentar={() => void lista.refetch()} /> : filas.length === 0 ? (
        <Vacio icono="check" titulo="No hay ventas con este filtro">No hay ventas en este período con ese estado. Prueba con un período más largo o quita la búsqueda.</Vacio>
      ) : (
        <>
          <Tabla etiqueta="Ventas y sus boletas" columnas={columnas} filas={filas} clave={(b) => b.subordenId} />
          {(lista.data?.totalPages ?? 0) > 1 && (
            <div className="bo-pie-tabla">
              <button type="button" className="bo-boton is-suave is-chico" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>Anterior</button>
              <span>Página {pagina + 1} de {lista.data?.totalPages}</span>
              <button type="button" className="bo-boton is-suave is-chico" disabled={pagina + 1 >= (lista.data?.totalPages ?? 1)} onClick={() => setPagina((p) => p + 1)}>Siguiente</button>
            </div>
          )}
        </>
      )}
    </Vista>
  );
}
