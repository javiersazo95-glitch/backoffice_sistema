import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Vista, Contadores, Ficha, Estado, Plazo, Hoja, Vacio, Cargando, ErrorVista, BarraBuscar, Pestanas, Aviso } from '@/components/vista';
import { showToast } from '@/components/layout/Toast';
import { getComprobantes, resolverComprobante } from '@/api/comprobantes';
import type { Comprobante } from '@/api/comprobantes';
import { formatCurrency } from '@/utils/formatters';
import { hoursSince } from '@/utils/age';

type Filtro = 'todos' | 'atrasados' | 'hoy';
type Vistas = 'pendientes' | 'resueltos';

/** Boletas de venta que las tiendas deben emitir. El backend las abre al pagarse el pedido y las cierra solas al subirse la boleta. */
export default function ComprobantesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [vista, setVista] = useState<Vistas>('pendientes');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [buscar, setBuscar] = useState('');
  const [aResolver, setAResolver] = useState<Comprobante | null>(null);

  const pendientes = useQuery({ queryKey: ['comprobantes', 'PENDIENTE'], queryFn: () => getComprobantes('PENDIENTE'), staleTime: 30_000 });
  const resueltos = useQuery({ queryKey: ['comprobantes', 'RESUELTO'], queryFn: () => getComprobantes('RESUELTO', 0, 50), enabled: vista === 'resueltos', staleTime: 60_000 });

  const resolver = useMutation({
    mutationFn: (id: number) => resolverComprobante(id),
    onSuccess: () => {
      showToast('Listo: el comprobante quedó como resuelto.', 'exito');
      setAResolver(null);
      void queryClient.invalidateQueries({ queryKey: ['comprobantes'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: () => showToast('No se pudo marcar como resuelto. Inténtalo otra vez.'),
  });

  const lista = pendientes.data?.content ?? [];
  const ahora = Date.now();
  const venceEn = (c: Comprobante) => (c.dueAt ? (Date.parse(c.dueAt) - ahora) / 3_600_000 : null);
  const atrasados = lista.filter((c) => (venceEn(c) ?? 1) < 0);
  const vencenHoy = lista.filter((c) => { const h = venceEn(c); return h !== null && h >= 0 && h < 24; });
  const montoEnJuego = lista.reduce((suma, c) => suma + (Number(c.amount) || 0), 0);

  const visibles = useMemo(() => {
    const base = vista === 'resueltos' ? resueltos.data?.content ?? [] : filtro === 'atrasados' ? atrasados : filtro === 'hoy' ? vencenHoy : lista;
    const q = buscar.trim().toLowerCase();
    return q ? base.filter((c) => `${c.sellerName} ${c.orderId} ${c.externalId}`.toLowerCase().includes(q)) : base;
  }, [vista, filtro, buscar, lista, atrasados, vencenHoy, resueltos.data]);

  const consejo = atrasados.length > 0
    ? { texto: `${atrasados.length} ${atrasados.length === 1 ? 'tienda ya pasó' : 'tiendas ya pasaron'} el plazo de 2 días para emitir su boleta. Empieza por la más antigua y avísale.`, boton: 'Ver las atrasadas', alTocar: () => { setVista('pendientes'); setFiltro('atrasados'); }, tono: 'rojo' as const }
    : vencenHoy.length > 0
      ? { texto: `${vencenHoy.length} ${vencenHoy.length === 1 ? 'boleta vence' : 'boletas vencen'} hoy. Aún están a tiempo.`, tono: 'ambar' as const }
      : null;

  return (
    <Vista vista="conf-comprobantes" icono="receipt" consejo={consejo}>
      <Contadores
        activo={vista === 'pendientes' ? filtro : undefined}
        onElegir={(id) => { setVista('pendientes'); setFiltro(id as Filtro); }}
        items={[
          { id: 'todos', valor: pendientes.isError ? null : lista.length, texto: 'Pendientes', icono: 'receipt', tono: 'azul', detalle: `${formatCurrency(montoEnJuego)} en ventas sin boleta`, cargando: pendientes.isLoading, error: pendientes.isError, alReintentar: pendientes.refetch },
          { id: 'atrasados', valor: atrasados.length, texto: 'Pasaron el plazo', icono: 'clock', tono: 'rojo', urgente: true, detalle: 'Hace más de 2 días que se pagó', cargando: pendientes.isLoading },
          { id: 'hoy', valor: vencenHoy.length, texto: 'Vencen hoy', icono: 'alert', tono: 'ambar', cargando: pendientes.isLoading },
        ]}
      />

      <Pestanas etiqueta="Comprobantes" activa={vista} onElegir={(v) => { setVista(v); setFiltro('todos'); }} pestanas={[{ id: 'pendientes', texto: 'Por emitir', cuenta: atrasados.length }, { id: 'resueltos', texto: 'Resueltos' }]} />
      <BarraBuscar valor={buscar} onCambio={setBuscar} placeholder="Buscar por tienda o número de pedido" />

      {vista === 'pendientes' && <Aviso tono="azul" icono="info">La tienda tiene 2 días desde el pago para subir su boleta o factura. Cuando la sube, el caso se cierra solo.</Aviso>}

      {(vista === 'pendientes' ? pendientes.isLoading : resueltos.isLoading) ? <Cargando /> : (vista === 'pendientes' ? pendientes.isError : resueltos.isError) ? (
        <ErrorVista onReintentar={() => void (vista === 'pendientes' ? pendientes.refetch() : resueltos.refetch())} />
      ) : visibles.length === 0 ? (
        <Vacio icono="check" titulo={vista === 'pendientes' ? 'Todo al día' : 'Nada por aquí todavía'}>{vista === 'pendientes' ? 'No hay boletas pendientes con este filtro.' : 'Aún no hay comprobantes resueltos.'}</Vacio>
      ) : (
        <ul className="bo-lista is-doble">
          {visibles.map((c, i) => {
            const horas = venceEn(c);
            const vencido = horas !== null && horas < 0;
            return (
              <li key={c.id} style={{ ['--i' as string]: i }}>
                <Ficha
                  icono="receipt"
                  arriba={`Pedido ${c.orderId}`}
                  titulo={c.sellerName}
                  tono={vista === 'resueltos' ? 'verde' : vencido ? 'rojo' : horas !== null && horas < 24 ? 'ambar' : undefined}
                  datos={[c.detail || 'Falta subir la boleta o factura de esta venta.', hoursSince(c.createdAt) !== null ? `Pagado hace ${Math.max(0, Math.floor((hoursSince(c.createdAt) ?? 0) / 24))} días` : undefined]}
                  precio={formatCurrency(c.amount)}
                  precioNota="monto de la venta"
                  estado={vista === 'resueltos' ? <Estado tono="verde" icono="check">Resuelto</Estado> : <Plazo hasta={c.dueAt} />}
                  acciones={(
                    <>
                      <button type="button" className="bo-boton is-suave is-chico" onClick={() => navigate(`/confianza/ficha-tienda/${c.sellerId}`)}>Ver la tienda</button>
                      {vista === 'pendientes' && <button type="button" className="bo-boton is-chico" onClick={() => setAResolver(c)}>Marcar como resuelto</button>}
                    </>
                  )}
                />
              </li>
            );
          })}
        </ul>
      )}

      {aResolver && (
        <Hoja
          titulo="¿Marcar como resuelto?"
          bajada={`${aResolver.sellerName} · Pedido ${aResolver.orderId}`}
          fijo={resolver.isPending}
          onCerrar={() => setAResolver(null)}
          pie={(
            <>
              <button type="button" className="bo-boton is-suave" disabled={resolver.isPending} onClick={() => setAResolver(null)}>Cancelar</button>
              <button type="button" className="bo-boton" disabled={resolver.isPending} onClick={() => resolver.mutate(aResolver.id)}>{resolver.isPending ? <span className="bo-giro" /> : null}Sí, ya está resuelto</button>
            </>
          )}
        >
          <p style={{ margin: 0 }}>Solo hazlo si la boleta ya se resolvió por otro medio. Si la tienda la sube a la plataforma, este caso se cierra solo.</p>
        </Hoja>
      )}
    </Vista>
  );
}
