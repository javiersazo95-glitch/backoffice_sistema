import { useState } from 'react';
import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { getAreaFromPath } from './navConfig';
import { useAuth } from '@/context/AuthContext';
import Sidebar from './Sidebar';
import HelpSupportWidget from '@/components/shared/HelpSupportWidget';
import NotificationBell from './NotificationBell';
import { useIsMobile } from '@/hooks/useIsMobile';
import MobileShell from '@/components/mobile/MobileShell';

/** `noSidebar` ya no oculta el menú: las fichas y Soporte usan el mismo marco que el resto. */
export default function AppShell({ children }: { children?: ReactNode; noSidebar?: boolean }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const area = getAreaFromPath(pathname);

  // Telefonos: shell propio (barra superior + barra inferior + hoja "Mas"). El escritorio
  // sigue por las dos ramas de abajo sin cambios.
  if (isMobile) {
    return <MobileShell>{children ?? <Outlet />}</MobileShell>;
  }

  return (
    <div className="app-shell bo-shell" data-area={area ?? undefined}>
      {/* Mobile top bar */}
      <header className="mobile-topbar">
        <button
          className="mobile-hamburger"
          type="button"
          aria-label="Abrir menú"
          onClick={() => setSidebarOpen(true)}
        >
          <span />
          <span />
          <span />
        </button>
        <img src="/assets/repuestop-logo-cropped.jpg" alt="RepuesTop" className="mobile-topbar-logo" />
        <div className="mobile-topbar-spacer" />
        <NotificationBell user={user} />
      </header>

      {/* Overlay backdrop */}
      {sidebarOpen && (
        <div
          className="mobile-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar user={user} mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />

      <main className="content bo-contenido">
        <header className="app-shell-topbar bo-barra">
          <span className="bo-barra-fecha">{new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Santiago' })}</span>
          <NotificationBell user={user} />
        </header>
        {children ?? <Outlet />}
      </main>
      <HelpSupportWidget />
    </div>
  );
}