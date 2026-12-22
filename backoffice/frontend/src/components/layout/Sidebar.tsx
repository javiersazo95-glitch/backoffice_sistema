import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { UserSummaryResponse } from '@/types/auth';
import { Role } from '@/types/auth';
import { useAuth } from '@/context/AuthContext';
import { FLAG_NAV_MANTENEDOR } from '@/types/remoteConfig';
import UiIcon from '@/components/shared/UiIcon';
import { MANTENEDOR_URL } from '@/components/shared/mantenedorUrl';
import { useFlag } from '@/hooks/useRemoteConfig';
import { useAlertaReels } from '@/hooks/useAlertaReels';
import { useContadoresNav } from '@/hooks/useContadoresNav';
import { getMantenedorNavItem, getVisibleSections, isNavItemActive } from './navConfig';
import type { NavItem } from './navConfig';
import BuscadorRapido from './BuscadorRapido';
import { Hoja } from '@/components/vista';

interface SidebarProps {
  user: UserSummaryResponse | null;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

/** El menú que se alumbra cuando entran peticiones de reel. */
const RUTA_REELS = '/confianza/sellers';
const CLAVE_CHICA = 'bo-lateral-chico';

const AREA_NOMBRE: Record<string, string> = { administracion: 'Administración', confianza: 'Confianza y mediación', soporte: 'Soporte técnico' };

function areaDe(pathname: string): string | null {
  if (pathname.startsWith('/confianza')) return 'confianza';
  if (pathname.startsWith('/administracion') || pathname === '/retiros') return 'administracion';
  if (pathname.startsWith('/soporte')) return 'soporte';
  return null;
}

export default function Sidebar({ user, mobileOpen, onMobileClose }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const isHome = location.pathname === '/';
  const area = areaDe(location.pathname);
  const [chica, setChica] = useState(() => { try { return localStorage.getItem(CLAVE_CHICA) === '1'; } catch { return false; } });
  const [buscando, setBuscando] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  // Los reels pagados sin tomar alumbran «Vendedores y talleres» hasta que el equipo los atiende.
  const { nuevas: reelsNuevos } = useAlertaReels();
  const contadores = useContadoresNav();

  const visibleSections = useMemo(() => getVisibleSections(user, location.pathname), [location.pathname, user]);

  const mantenedorHabilitado = useFlag(FLAG_NAV_MANTENEDOR, true);
  const mantenedorItem = getMantenedorNavItem(user, MANTENEDOR_URL, mantenedorHabilitado);

  useEffect(() => {
    try { localStorage.setItem(CLAVE_CHICA, chica ? '1' : '0'); } catch { /* sin almacenamiento */ }
    document.documentElement.style.setProperty('--bo-lateral-ancho', chica ? 'var(--bo-lateral-chico)' : 'var(--bo-lateral)');
  }, [chica]);

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBuscando(true); }
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, []);

  // Items del area agrupados por tarea, conservando el orden en que aparecen.
  const grupos = useMemo(() => {
    const items: NavItem[] = visibleSections.flatMap((s) => s.items);
    const mapa = new Map<string, NavItem[]>();
    items.forEach((it) => { const g = it.group ?? ''; mapa.set(g, [...(mapa.get(g) ?? []), it]); });
    const lista = Array.from(mapa.entries()).map(([titulo, its]) => ({ titulo, items: its }));
    if (area === 'administracion' && user?.role === Role.SUPER_ADMIN) {
      const caja = lista.find((g) => g.titulo === 'Caja');
      const retiros: NavItem = { path: '/retiros', label: 'Retiros de socios', badge: 0, icon: 'bank', exact: true, group: 'Caja' };
      if (caja) caja.items = [...caja.items, retiros]; else lista.push({ titulo: 'Caja', items: [retiros] });
    }
    return lista;
  }, [visibleSections, area, user]);

  const iniciales = (user?.fullName ?? user?.username ?? '?').split(/[\s@]/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

  return (
    <aside className={`sidebar bo-lateral${chica ? ' es-chico' : ''}${mobileOpen ? ' mobile-open' : ''}`} aria-label="Menú principal">
      <div className="sidebar-header bo-lateral-cabeza">
        <Link to="/" className="brand" onClick={onMobileClose} title="Cambiar de área">
          <img src="/assets/repuestop-logo-cropped.jpg" alt="RepuesTop" />
        </Link>
        <button className="mobile-sidebar-close" type="button" aria-label="Cerrar menú" onClick={onMobileClose}>×</button>
      </div>

      {area && (
        <div className="bo-lateral-area">
          <span className="bo-lateral-area-icono"><UiIcon name={area === 'confianza' ? 'shield' : area === 'soporte' ? 'message' : 'wallet'} /></span>
          <strong>{AREA_NOMBRE[area]}</strong>
          <button type="button" onClick={() => { onMobileClose?.(); navigate('/'); }} title="Cambiar de área" aria-label="Cambiar de área"><UiIcon name="refresh" /></button>
        </div>
      )}

      <button type="button" className="bo-lateral-buscar" onClick={() => setBuscando(true)} title="Buscar una sección (Ctrl o ⌘ + K)">
        <UiIcon name="search" /><span>Ir a…</span><kbd>⌘K</kbd>
      </button>

      <nav className="main-nav bo-lateral-nav" onClick={onMobileClose}>
        {isHome ? (
          <Link to="/" className="nav-link active"><span className="nav-icon"><UiIcon name="dashboard" /></span><span className="bo-etiqueta">Inicio</span></Link>
        ) : (
          grupos.map((g) => (
            <div className="nav-section" key={g.titulo || 'sin-grupo'}>
              {g.titulo && <span className="nav-section-title">{g.titulo}</span>}
              {g.items.map((item) => {
                const activo = isNavItemActive(item, location.pathname, location.search);
                const alerta = item.path === RUTA_REELS && reelsNuevos > 0;
                const badge = alerta ? reelsNuevos : (contadores[item.path] ?? item.badge);
                return (
                  <Link
                    key={item.path}
                    to={alerta ? `${RUTA_REELS}?tab=reels` : item.path}
                    className={`nav-link${activo ? ' active' : ''}${alerta ? ' nav-link--alerta' : ''}`}
                    title={chica ? item.label : alerta ? `${reelsNuevos} ${reelsNuevos === 1 ? 'petición de reel nueva' : 'peticiones de reel nuevas'}` : undefined}
                    aria-current={activo ? 'page' : undefined}
                  >
                    <span className="nav-icon"><UiIcon name={item.icon} /></span>
                    <span className="bo-etiqueta">{item.label}</span>
                    {badge > 0 && <span className="nav-badge">{badge > 99 ? '99+' : badge}</span>}
                  </Link>
                );
              })}
            </div>
          ))
        )}

        {mantenedorItem && (
          <div className="nav-section" key={mantenedorItem.path}>
            <span className="nav-section-title">Configuración</span>
            <a className="nav-link" href={mantenedorItem.href} target="_blank" rel="noopener noreferrer" title={chica ? mantenedorItem.label : undefined}>
              <span className="nav-icon"><UiIcon name={mantenedorItem.icon} /></span>
              <span className="bo-etiqueta">{mantenedorItem.label}</span>
            </a>
          </div>
        )}
      </nav>

      <div className="bo-lateral-pie">
        <div className="bo-lateral-usuario">
          <span className="bo-lateral-avatar" aria-hidden="true">{iniciales}</span>
          <span className="bo-etiqueta"><strong>{user?.fullName ?? 'Mi cuenta'}</strong><small>{user?.username}</small></span>
          <button type="button" onClick={() => setSaliendo(true)} title="Cerrar sesión" aria-label="Cerrar sesión"><UiIcon name="logout" /></button>
        </div>
        <button type="button" className="bo-lateral-plegar" onClick={() => setChica((v) => !v)} aria-label={chica ? 'Ampliar el menú' : 'Reducir el menú'} title={chica ? 'Ampliar el menú' : 'Reducir el menú'}>
          <UiIcon name="arrowLeft" style={{ transform: chica ? 'rotate(180deg)' : undefined }} /><span className="bo-etiqueta">Reducir menú</span>
        </button>
      </div>

      {buscando && <BuscadorRapido user={user} onCerrar={() => setBuscando(false)} />}
      {saliendo && (
        <Hoja
          titulo="¿Cerrar sesión?"
          bajada="Tendrás que volver a ingresar con tu correo y contraseña."
          onCerrar={() => setSaliendo(false)}
          pie={(
            <>
              <button type="button" className="bo-boton is-suave" onClick={() => setSaliendo(false)}>Cancelar</button>
              <button type="button" className="bo-boton is-peligro" onClick={() => void logout()}>Cerrar sesión</button>
            </>
          )}
        >
          <p style={{ margin: 0 }}>Se cerrará tu sesión en este equipo.</p>
        </Hoja>
      )}
    </aside>
  );
}
