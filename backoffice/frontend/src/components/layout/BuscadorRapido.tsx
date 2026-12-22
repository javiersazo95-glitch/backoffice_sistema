import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { UserSummaryResponse } from '@/types/auth';
import UiIcon from '@/components/shared/UiIcon';
import { Hoja } from '@/components/vista';
import { getVisibleSections } from './navConfig';

/** «Ir a…»: salta a cualquier sección a la que el usuario tiene acceso, escribiendo parte de su nombre. */
export default function BuscadorRapido({ user, onCerrar }: { user: UserSummaryResponse | null; onCerrar: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);

  // Solo las secciones del área en la que se está: Administración, Confianza y Soporte son equipos distintos y no se mezclan.
  const { pathname } = useLocation();
  const todas = useMemo(() => getVisibleSections(user, pathname)
    .flatMap((s) => s.items)
    .filter((it) => !it.href)
    .map((it) => ({ path: it.path, label: it.label, area: it.group ?? '', icon: it.icon })), [user, pathname]);

  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const resultados = todas.filter((t) => norm(`${t.label} ${t.area}`).includes(norm(q)));
  const ir = (path: string) => { onCerrar(); navigate(path); };

  return (
    <Hoja titulo="Ir a una sección" bajada="Escribe parte del nombre y presiona Enter." icono={<UiIcon name="search" />} onCerrar={onCerrar}>
      <input
        autoFocus
        className="bo-rapido-campo"
        value={q}
        onChange={(e) => { setQ(e.target.value); setSel(0); }}
        placeholder="Mediaciones, Liquidaciones, Validaciones…"
        aria-label="Buscar una sección"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => Math.min(v + 1, resultados.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => Math.max(v - 1, 0)); }
          if (e.key === 'Enter' && resultados[sel]) ir(resultados[sel].path);
        }}
      />
      <ul className="bo-rapido-lista">
        {resultados.map((r, i) => (
          <li key={r.path}>
            <button type="button" className={i === sel ? 'is-sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => ir(r.path)}>
              <UiIcon name={r.icon} /><span>{r.label}</span><small>{r.area}</small>
            </button>
          </li>
        ))}
        {resultados.length === 0 && <li className="bo-rapido-vacio">No hay una sección con ese nombre.</li>}
      </ul>
    </Hoja>
  );
}
