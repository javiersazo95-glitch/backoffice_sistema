import { useQuery } from '@tanstack/react-query';
import UiIcon from '@/components/shared/UiIcon';
import { useSeller } from '@/hooks/useSellers';
import * as sellersApi from '@/api/sellers';
import { formatDate, trustLevelToSpanish } from '@/utils/formatters';
import { DatoDecision, Aviso, Cargando } from './Piezas';
import type { Tono } from './Contadores';

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/**
 * «Para decidir»: lo que ayuda a resolver un caso sobre una tienda, en frases cortas y con color
 * (verde bien, ámbar a vigilar, rojo con riesgo). Solo muestra datos reales del backend; no opina.
 */
export default function FichaDecision({ sellerId, titulo = 'Para decidir: cómo le ha ido a esta tienda' }: { sellerId?: number | null; titulo?: string }) {
  const id = sellerId ?? 0;
  const tienda = useSeller(id);
  const tasas = useQuery({ queryKey: ['sellers', 'cancellation-rates'], queryFn: () => sellersApi.getSellerCancellationRates(), enabled: !!id, staleTime: 5 * 60_000 });
  const bloqueos = useQuery({ queryKey: ['seller', id, 'block-history'], queryFn: () => sellersApi.getSellerBlockHistory(id), enabled: !!id, staleTime: 60_000 });

  if (!id) return null;
  if (tienda.isLoading) return <section className="bo-decision"><Cargando filas={1} /></section>;
  if (tienda.isError || !tienda.data) return null;

  const s = tienda.data;
  const tasa = tasas.data?.find((t) => t.proveedorId === id);
  const nBloqueos = bloqueos.data?.length ?? 0;
  const ultimoBloqueo = bloqueos.data?.[0]?.createdAt;
  const pctMediaciones = s.salesCount > 0 ? Math.round((s.mediationCount / s.salesCount) * 100) : null;

  const tonoMed: Tono = s.mediationCount === 0 ? 'verde' : (pctMediaciones ?? 0) >= 10 || s.mediationCount >= 3 ? 'rojo' : 'ambar';
  const tonoRating: Tono = !s.rating ? 'gris' : s.rating >= 4.5 ? 'verde' : s.rating >= 3.5 ? 'ambar' : 'rojo';
  const tonoConf: Tono = s.trustScore >= 70 ? 'verde' : s.trustScore >= 40 ? 'ambar' : 'rojo';
  const tonoReclamos: Tono = s.claimsCount + s.returnsCount === 0 ? 'verde' : s.claimsCount + s.returnsCount >= 3 ? 'rojo' : 'ambar';
  const tonoBloq: Tono = nBloqueos === 0 ? 'verde' : nBloqueos >= 2 ? 'rojo' : 'ambar';
  const tonoTasa: Tono = !tasa ? 'gris' : tasa.superaUmbral ? 'rojo' : tasa.tasa > 0 ? 'ambar' : 'verde';

  const rojos: string[] = [];
  if (tonoMed === 'rojo') rojos.push('muchas mediaciones');
  if (tonoRating === 'rojo') rojos.push('calificación baja');
  if (tonoReclamos === 'rojo') rojos.push('varios reclamos o devoluciones');
  if (tonoBloq === 'rojo') rojos.push('suspendida más de una vez');
  if (tonoTasa === 'rojo') rojos.push('cancela demasiadas ventas');
  if (tonoConf === 'rojo') rojos.push('nivel de confianza bajo');

  return (
    <section className="bo-decision" aria-label="Datos para decidir">
      <header>
        <UiIcon name="scale" />
        <h3>{titulo}</h3>
      </header>
      {rojos.length > 0 ? (
        <Aviso tono="rojo" icono="alert" titulo="Hay señales de riesgo">{`Esta tienda tiene: ${rojos.join(', ')}.`}</Aviso>
      ) : (
        <Aviso tono="verde" icono="check" titulo="Sin señales de riesgo">Con los datos disponibles, la tienda no muestra problemas graves.</Aviso>
      )}
      <div className="bo-decision-datos">
        <DatoDecision etiqueta="Ventas hechas" valor={s.salesCount.toLocaleString('es-CL')} tono={s.salesCount > 0 ? 'azul' : 'gris'} nota={s.salesCount === 0 ? 'Aún no ha vendido' : undefined} />
        <DatoDecision etiqueta="Mediaciones" valor={s.mediationCount} tono={tonoMed} nota={pctMediaciones !== null ? `${pctMediaciones} % de sus ventas` : undefined} />
        <DatoDecision etiqueta="Reclamos y devoluciones" valor={s.claimsCount + s.returnsCount} tono={tonoReclamos} nota={`${s.claimsCount} ${plural(s.claimsCount, 'reclamo', 'reclamos')} · ${s.returnsCount} ${plural(s.returnsCount, 'devolución', 'devoluciones')}`} />
        <DatoDecision etiqueta="Calificación" valor={s.rating ? `${s.rating.toFixed(1)} de 5` : 'Sin notas'} tono={tonoRating} />
        <DatoDecision etiqueta="Nivel de confianza" valor={`${trustLevelToSpanish(s.trustLevel)} (${s.trustScore})`} tono={tonoConf} />
        <DatoDecision etiqueta="Ventas canceladas" valor={tasa ? `${tasa.tasa.toLocaleString('es-CL')} %` : 'Sin datos'} tono={tonoTasa} nota={tasa ? `${tasa.canceladas} de ${tasa.ventas}${tasa.umbralPorcentaje ? ` · límite ${tasa.umbralPorcentaje} %` : ''}` : undefined} />
        <DatoDecision etiqueta="Suspensiones anteriores" valor={bloqueos.isLoading ? '…' : nBloqueos} tono={bloqueos.isLoading ? 'gris' : tonoBloq} nota={ultimoBloqueo ? `La última, el ${formatDate(ultimoBloqueo)}` : undefined} />
        <DatoDecision etiqueta="Tickets abiertos" valor={s.openTickets} tono={s.openTickets === 0 ? 'verde' : s.openTickets >= 3 ? 'rojo' : 'ambar'} />
        {s.pendingReceipts > 0 && <DatoDecision etiqueta="Boletas sin emitir" valor={s.pendingReceipts} tono="rojo" nota="Debe subirlas a la plataforma" />}
      </div>
    </section>
  );
}
