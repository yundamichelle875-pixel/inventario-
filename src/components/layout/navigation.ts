import {
  ArrowLeftRight,
  BellRing,
  Boxes,
  LayoutDashboard,
  Settings,
  Tags,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/productos', label: 'Productos', icon: Boxes },
  { to: '/movimientos', label: 'Movimientos', icon: ArrowLeftRight },
  { to: '/alertas', label: 'Alertas de stock', icon: BellRing },
  { to: '/categorias', label: 'Categorías', icon: Tags, adminOnly: true },
  { to: '/proveedores', label: 'Proveedores', icon: Truck, adminOnly: true },
  { to: '/usuarios', label: 'Usuarios y roles', icon: Users, adminOnly: true },
  { to: '/configuracion', label: 'Configuración', icon: Settings },
];
