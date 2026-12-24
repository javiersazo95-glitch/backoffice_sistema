import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { anotarMarketingPlan, getMarketingPlanes, type MarketingPlan } from '@/api/planes';
import { showToast } from '@/components/layout/Toast';

const mesActual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' }).slice(0, 7);

/** Lo que se le debe este mes a cada tienda, taller y automotora en redes y pauta, y lo que ya se hizo. */
export default function RedesYPauta() {
  const [mes, setMes] = useState(mesActual);
  const queryClient = useQueryClient();
  const { data: filas = [], isLoading, isError } = useQuery({
    queryKey: ['marketing-planes', mes],
    queryFn: () => getMarketingPlanes(mes),
  });
  const anotar = useMutation({
    mutationFn: ({ fila, hecho }: { fila: MarketingPlan; hecho: Partial<MarketingPlan> }) => anotarMarketingPlan(fila, mes, hecho),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['marketing-planes', mes] }),
    onError: () => showToast('No se pudo guardar'),
  });

  const contador = (fila: MarketingPlan, campo: 'publicaciones' | 'reels', debidas: number) => (debidas === 0 ? '—' : (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <button type="button" className="secondary-button" aria-label={`Restar ${campo} a ${fila.tienda}`}
        disabled={fila[campo] === 0 || anotar.isPending}
        onClick={() => anotar.mutate({ fila, hecho: { [campo]: fila[campo] - 1 } })}>−</button>
      <b>{fila[campo]} de {debidas}</b>
      <button type="button" className="secondary-button" aria-label={`Sumar ${campo} a ${fila.tienda}`}
        disabled={anotar.isPending}
        onClick={() => anotar.mutate({ fila, hecho: { [campo]: fila[campo] + 1 } })}>+</button>
    </span>
  ));

  return (
    <div className="seller-profile-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 className="seller-profile-panel-title" style={{ margin: 0 }}>Redes y pauta</h3>
        <input type="month" aria-label="Mes" value={mes} onChange={(e) => setMes(e.target.value || mesActual())} />
      </div>
      {isLoading ? <p className="row-sub">Cargando…</p> : isError ? <p className="row-sub">No se pudo cargar la lista.</p>
        : filas.length === 0 ? <p className="row-sub">Ninguna cuenta con plan al día.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Cuenta</th><th>Plan</th><th>Publicaciones</th><th>Reels</th><th>Pauta</th></tr></thead>
              <tbody>
                {filas.map((fila) => (
                  <tr key={`${fila.automotora ? 'automotora' : fila.taller ? 'taller' : 'tienda'}-${fila.proveedorId}`}>
                    <td>{fila.tienda}{fila.taller && <span className="row-sub"> · Taller</span>}{fila.automotora && <span className="row-sub"> · Automotora</span>}</td>
                    <td>{fila.plan}</td>
                    <td>{contador(fila, 'publicaciones', fila.publicacionesDebidas)}</td>
                    <td>{contador(fila, 'reels', fila.reelsDebidos)}</td>
                    <td>{fila.pautaDebida ? (
                      <label><input type="checkbox" checked={fila.pauta} disabled={anotar.isPending}
                        onChange={(e) => anotar.mutate({ fila, hecho: { pauta: e.target.checked } })} /> Hecha</label>
                    ) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}
