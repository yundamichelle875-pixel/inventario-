import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getDashboardSummary } from '@/services/dashboard';
import { DataRefreshContext } from '@/context/DataRefreshContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);
  const [version, setVersion] = useState(0);
  const { signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Contador de alertas en el menú (datos reales de PostgreSQL)
  useEffect(() => {
    getDashboardSummary()
      .then((s) => setAlertCount(s.stock_bajo + s.agotados))
      .catch(() => setAlertCount(0));
  }, [version, location.pathname]);

  const notifyChange = useCallback(() => setVersion((v) => v + 1), []);

  const handleSignOut = async () => {
    await signOut();
    toast.info('Sesión cerrada correctamente.');
    navigate('/login', { replace: true });
  };

  return (
    <DataRefreshContext.Provider value={{ version, notifyChange }}>
      <div className="app-shell">
        <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} alertCount={alertCount} onSignOut={handleSignOut} />
        {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-hidden />}
        <div className="app-shell__main">
          <Topbar onMenuClick={() => setMenuOpen(true)} />
          <main className="app-shell__content" id="contenido">
            <Outlet />
          </main>
        </div>
      </div>
    </DataRefreshContext.Provider>
  );
}
