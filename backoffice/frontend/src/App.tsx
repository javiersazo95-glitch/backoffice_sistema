import { Routes, Route, Navigate } from 'react-router-dom';
import { estadoHttpDe } from '@/api/client';
import { useQuery } from '@tanstack/react-query';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import * as capturersApi from '@/api/capturers';
import AreaSelectorPage from '@/pages/AreaSelectorPage';
import LoginPage from '@/pages/LoginPage';
import AdminFinancePage from '@/modules/administration/AdminFinancePage';
import PagoProveedoresPage from '@/modules/administration/PagoProveedoresPage';
import CumplimientoSiiPage from '@/modules/administration/CumplimientoSiiPage';
import BoletasVentaPage from '@/modules/administration/BoletasVentaPage';
import PagoCaptadoresPage from '@/modules/administration/PagoCaptadoresPage';
import SupportPage from '@/modules/support/SupportPage';
import DashboardPage from '@/components/dashboard/DashboardPage';
import FichaTiendaPage from '@/components/sellers/FichaTiendaPage';
import FichaTallerPage from '@/components/workshops/FichaTallerPage';
import FichaAutomotoraPage from '@/components/dealers/FichaAutomotoraPage';
import FichaCompradorPage from '@/components/buyers/FichaCompradorPage';
import SellersWorkshopsPage from '@/components/sellers/SellersWorkshopsPage';
import PublicationTrackingPage from '@/components/tracking/PublicationTrackingPage';
import CapturersPage from '@/components/capturers/CapturersPage';
import ValidationsPage from '@/components/validations/ValidationsPage';
import MediationsPage from '@/components/mediations/MediacionesPage';
import MediationDetail from '@/components/mediations/MediationDetail';
import AlertsPage from '@/components/alerts/AlertsPage';
import AuditPage from '@/components/audit/AuditPage';
import ReportsPage from '@/components/reports/ReportsPage';
import FeedbackPage from '@/components/feedback/FeedbackPage';
import CumplimientoTributarioPage from '@/components/cumplimiento/CumplimientoTributarioPage';
import FichasCodigoPage from '@/components/fichasCodigo/FichasCodigoPage';
import ComprobantesPage from '@/components/comprobantes/ComprobantesPage';
import PermissionsConfigPage from '@/pages/PermissionsConfigPage';
import CapturerRegisterPage from '@/pages/CapturerRegisterPage';
import CapturerPortalPage from '@/pages/CapturerPortalPage';
import CapturerStatusPage from '@/pages/CapturerStatusPage';
import CapturerAccountPage from '@/pages/CapturerAccountPage';
import CapturerSocialPage from '@/pages/CapturerSocialPage';
import CapturerChatsPage from '@/pages/CapturerChatsPage';
import CapturerHelpPage from '@/pages/CapturerHelpPage';
import CapturerSupportPage from '@/pages/CapturerSupportPage';
import ActivateEmployeePage from '@/pages/ActivateEmployeePage';
import RecoverPasswordPage from '@/pages/RecoverPasswordPage';
import { Role } from '@/types/auth';
import { hasBackofficePermission } from '@/hooks/usePermissions';
import type { BackofficeArea } from '@/types/auth';

function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function RequireSuperAdmin({ children }: { children: JSX.Element }) {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role !== Role.SUPER_ADMIN) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function RequireArea({ area, children }: { area: BackofficeArea; children: JSX.Element }) {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!hasBackofficePermission(user, area)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function RequireCapturer({ children }: { children: JSX.Element }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login?type=capturer" replace />;
  if (user?.role !== Role.CAPTADOR) return <Navigate to="/" replace />;
  return children;
}

// Portal del captador: solo accesible cuando la postulación fue aprobada.
// Mientras esté pendiente o rechazada, se redirige a la vista de estado.
/**
 * Un captador con el acceso desactivado desde Permisos sigue pudiendo iniciar sesion, pero el
 * JWT ya no lleva ROLE_CAPTADOR y todo /captadores/** responde 403. Sin esta pantalla se quedaba
 * en "Preparando tus metricas…" para siempre.
 */
function CapturerAccessSuspended({ onLogout }: { onLogout: () => void }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, color: '#1e293b', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
      <div style={{ maxWidth: 420, display: 'grid', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Tu acceso de captador está desactivado</h1>
        <p style={{ margin: 0, color: '#64748b' }}>
          RepuesTop suspendió el acceso de tu cuenta al portal de captadores. Si crees que es un error,
          escribe a soporte y te ayudamos a revisarlo.
        </p>
        <button type="button" onClick={onLogout} style={{ justifySelf: 'center', padding: '10px 18px', borderRadius: 8, border: 0, background: '#145be7', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

function RequireApprovedCapturer({ children }: { children: JSX.Element }) {
  const { user, isAuthenticated, logout } = useAuth();
  const enabled = isAuthenticated && user?.role === Role.CAPTADOR;
  const statusQuery = useQuery({
    queryKey: ['capturer-status'],
    queryFn: capturersApi.getStatus,
    enabled,
  });

  if (!isAuthenticated) return <Navigate to="/login?type=capturer" replace />;
  if (user?.role !== Role.CAPTADOR) return <Navigate to="/" replace />;
  if (statusQuery.isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#64748b', fontFamily: 'system-ui, sans-serif' }}>
        Cargando tu cuenta…
      </div>
    );
  }
  if (user?.capturerAccessActive === false || (statusQuery.isError && estadoHttpDe(statusQuery.error) === 403)) {
    return <CapturerAccessSuspended onLogout={() => void logout()} />;
  }
  if (statusQuery.data && statusQuery.data.estado !== 'APROBADO') {
    return <Navigate to="/captador/estado" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/activar-empleado" element={<ActivateEmployeePage />} />
      <Route path="/recuperar-contrasena" element={<RecoverPasswordPage />} />
      <Route path="/registro-captador" element={<CapturerRegisterPage />} />
      <Route path="/captador/estado" element={<RequireCapturer><CapturerStatusPage /></RequireCapturer>} />
      <Route path="/captador" element={<RequireApprovedCapturer><CapturerPortalPage /></RequireApprovedCapturer>} />
      <Route path="/captador/comisiones" element={<RequireApprovedCapturer><CapturerPortalPage /></RequireApprovedCapturer>} />
      <Route path="/captador/redes-sociales" element={<RequireApprovedCapturer><CapturerSocialPage /></RequireApprovedCapturer>} />
      <Route path="/captador/ranking" element={<RequireApprovedCapturer><CapturerPortalPage /></RequireApprovedCapturer>} />
      <Route path="/captador/retiros" element={<RequireApprovedCapturer><CapturerPortalPage /></RequireApprovedCapturer>} />
      <Route path="/captador/cuenta" element={<RequireApprovedCapturer><CapturerAccountPage /></RequireApprovedCapturer>} />
      <Route path="/captador/chats" element={<RequireApprovedCapturer><CapturerChatsPage /></RequireApprovedCapturer>} />
      <Route path="/captador/ayuda" element={<RequireApprovedCapturer><CapturerHelpPage /></RequireApprovedCapturer>} />
      <Route path="/captador/soporte" element={<RequireApprovedCapturer><CapturerSupportPage /></RequireApprovedCapturer>} />
      <Route path="/" element={<RequireAuth><AreaSelectorPage /></RequireAuth>} />
      <Route path="/configuracion" element={<RequireSuperAdmin><PermissionsConfigPage /></RequireSuperAdmin>} />
      <Route path="/retiros" element={<RequireSuperAdmin><AppShell noSidebar><AdminFinancePage /></AppShell></RequireSuperAdmin>} />
      <Route path="/administracion" element={<RequireArea area="ADMINISTRACION_CONTABLE"><AppShell /></RequireArea>}>
        <Route index element={<AdminFinancePage />} />
        <Route path="resumen" element={<AdminFinancePage />} />
        <Route path="pedidos" element={<AdminFinancePage />} />
        <Route path="liquidaciones" element={<AdminFinancePage />} />
        <Route path="gastos" element={<AdminFinancePage />} />
        {/* Planes ahora vive en Pedidos: los cobros en Suscripciones y sus boletas en «Boletas pendientes». */}
        <Route path="planes" element={<Navigate to="/administracion/pedidos?tab=suscripciones" replace />} />
        <Route path="pago-proveedores" element={<PagoProveedoresPage />} />
        <Route path="pago-captadores" element={<PagoCaptadoresPage />} />
        <Route path="cumplimiento" element={<CumplimientoSiiPage />} />
        <Route path="boletas-venta" element={<BoletasVentaPage />} />
      </Route>
      <Route path="/soporte/*" element={<RequireArea area="SOPORTE"><AppShell noSidebar><SupportPage /></AppShell></RequireArea>} />
      <Route path="/confianza/ficha-tienda/:id" element={
        <RequireArea area="MEDIACION_CONFIANZA"><AppShell noSidebar><FichaTiendaPage /></AppShell></RequireArea>
      } />
      <Route path="/confianza/ficha-taller/:id" element={
        <RequireArea area="MEDIACION_CONFIANZA"><AppShell noSidebar><FichaTallerPage /></AppShell></RequireArea>
      } />
      <Route path="/confianza/ficha-automotora/:id" element={
        <RequireArea area="MEDIACION_CONFIANZA"><AppShell noSidebar><FichaAutomotoraPage /></AppShell></RequireArea>
      } />
      <Route path="/confianza/ficha-comprador/:id" element={
        <RequireArea area="MEDIACION_CONFIANZA"><AppShell noSidebar><FichaCompradorPage /></AppShell></RequireArea>
      } />
      <Route path="/confianza/*" element={
        <RequireArea area="MEDIACION_CONFIANZA">
          <AppShell>
            <Routes>
              <Route index element={<DashboardPage />} />
              <Route path="sellers" element={<SellersWorkshopsPage />} />
              <Route path="seguimiento" element={<PublicationTrackingPage />} />
              <Route path="captadores" element={<CapturersPage />} />
              <Route path="validations" element={<ValidationsPage />} />
              <Route path="mediations" element={<MediationsPage />} />
              <Route path="mediations/:id" element={<MediationDetail />} />
              <Route path="alertas" element={<AlertsPage />} />
              <Route path="bitacora" element={<AuditPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="feedback" element={<FeedbackPage />} />
              <Route path="cumplimiento-tributario" element={<CumplimientoTributarioPage />} />
              <Route path="fichas" element={<FichasCodigoPage />} />
              <Route path="comprobantes" element={<ComprobantesPage />} />
            </Routes>
          </AppShell>
        </RequireArea>
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
