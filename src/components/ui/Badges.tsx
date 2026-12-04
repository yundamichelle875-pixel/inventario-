import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { MOVEMENT_TYPE_LABEL, STOCK_STATUS_LABEL } from '@/lib/stock';
import type { MovementType, Role, StockStatus } from '@/types';
import type { ReactNode } from 'react';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary' | 'info';

export function Badge({ tone = 'neutral', children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`badge badge--${tone}`}>
      {dot && <span className="badge__dot" />}
      {children}
    </span>
  );
}

const STOCK_TONE: Record<StockStatus, Tone> = { disponible: 'success', bajo: 'warning', agotado: 'danger' };

export function StockBadge({ estado }: { estado: StockStatus }) {
  return (
    <Badge tone={STOCK_TONE[estado]} dot>
      {STOCK_STATUS_LABEL[estado]}
    </Badge>
  );
}

const MOVEMENT_ICON = { entrada: ArrowDownLeft, salida: ArrowUpRight, ajuste: SlidersHorizontal };
const MOVEMENT_TONE: Record<MovementType, Tone> = { entrada: 'success', salida: 'info', ajuste: 'neutral' };

export function MovementBadge({ tipo }: { tipo: MovementType }) {
  const Icon = MOVEMENT_ICON[tipo];
  return (
    <Badge tone={MOVEMENT_TONE[tipo]}>
      <Icon size={13} aria-hidden />
      {MOVEMENT_TYPE_LABEL[tipo]}
    </Badge>
  );
}

export function RoleBadge({ rol }: { rol: Role }) {
  return <Badge tone={rol === 'admin' ? 'primary' : 'neutral'}>{rol === 'admin' ? 'Administrador' : 'Operador'}</Badge>;
}
