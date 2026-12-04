import { NavLink } from 'react-router-dom';
import { LogOut, Package } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { NAV_ITEMS } from './navigation';

interface SidebarProps {
  open: boolean;
  onNavigate: () => void;
  alertCount: number;
  onSignOut: () => void;
}

export function Sidebar({ open, onNavigate, alertCount, onSignOut }: SidebarProps) {
  const { isAdmin } = useAuth();
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label="Navegación principal">
      <div className="sidebar__brand">
        <span className="sidebar__logo">
          <Package size={20} />
        </span>
        <div>
          <p className="sidebar__name">Inventario</p>
          <p className="sidebar__tagline">Gestión para tu negocio</p>
        </div>
      </div>

      <nav className="sidebar__nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
          >
            <Icon size={18} aria-hidden />
            <span>{label}</span>
            {to === '/alertas' && alertCount > 0 && (
              <span className="sidebar__count" aria-label={`${alertCount} alertas`}>
                {alertCount > 99 ? '99+' : alertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <button className="sidebar__link sidebar__logout" onClick={onSignOut}>
        <LogOut size={18} aria-hidden />
        <span>Cerrar sesión</span>
      </button>
    </aside>
  );
}
