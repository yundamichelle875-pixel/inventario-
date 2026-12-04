import { useState } from 'react';
import { Info, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { getErrorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { listProfiles, updateUserAccess } from '@/services/profiles';
import type { Profile, Role } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SkeletonRows } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badges';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export function UsersPage() {
  const { profile: me } = useAuth();
  const toast = useToast();
  const users = useAsync(listProfiles, []);
  const [pending, setPending] = useState<{ user: Profile; changes: { rol?: Role; activo?: boolean } } | null>(null);
  const [saving, setSaving] = useState(false);

  const apply = async () => {
    if (!pending) return;
    setSaving(true);
    try {
      const updated = await updateUserAccess(pending.user.id, pending.changes);
      users.setData((list) => list?.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Permisos de ${updated.nombre || updated.correo} actualizados.`);
      setPending(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const rows = users.data ?? [];
  const describe = () => {
    if (!pending) return '';
    const name = pending.user.nombre || pending.user.correo;
    if (pending.changes.rol) return `¿Cambiar el rol de ${name} a ${pending.changes.rol === 'admin' ? 'Administrador' : 'Operador'}?`;
    return pending.changes.activo ? `¿Reactivar el acceso de ${name}?` : `¿Desactivar a ${name}? No podrá ingresar ni consultar datos.`;
  };

  return (
    <div className="page">
      <PageHeader title="Usuarios y roles" description="Controla quién accede al sistema y qué puede hacer." />

      <div className="callout callout--info">
        <Info size={18} />
        <div>
          <strong>¿Cómo agregar un usuario?</strong> En el panel de Supabase ve a <em>Authentication → Users → Add user</em> (o
          envía una invitación). El nuevo usuario aparecerá aquí automáticamente como <strong>Operador</strong> y podrás cambiar su rol.
        </div>
      </div>

      <div className="card card--flush">
        {users.error ? (
          <ErrorState message={users.error} onRetry={users.reload} />
        ) : !users.loading && rows.length === 0 ? (
          <EmptyState icon={<Users size={26} />} title="No hay usuarios" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th className="hide-sm">Registrado</th>
                </tr>
              </thead>
              <tbody>
                {users.loading && !users.data ? (
                  <SkeletonRows rows={3} cols={4} />
                ) : (
                  rows.map((u) => {
                    const isMe = u.id === me?.id;
                    return (
                      <tr key={u.id}>
                        <td>
                          <span className="table__primary">{u.nombre || '—'} {isMe && <Badge tone="info">Tú</Badge>}</span>
                          <span className="table__secondary">{u.correo}</span>
                        </td>
                        <td>
                          <select
                            className="input input--select input--compact"
                            value={u.rol}
                            disabled={isMe}
                            title={isMe ? 'No puedes cambiar tu propio rol' : undefined}
                            aria-label={`Rol de ${u.correo}`}
                            onChange={(e) => setPending({ user: u, changes: { rol: e.target.value as Role } })}
                          >
                            <option value="admin">Administrador</option>
                            <option value="operador">Operador</option>
                          </select>
                        </td>
                        <td>
                          <label className={`switch ${isMe ? 'is-disabled' : ''}`} title={isMe ? 'No puedes desactivarte a ti mismo' : undefined}>
                            <input
                              type="checkbox"
                              checked={u.activo}
                              disabled={isMe}
                              onChange={(e) => setPending({ user: u, changes: { activo: e.target.checked } })}
                            />
                            <span className="switch__track" />
                            <span>{u.activo ? 'Activo' : 'Inactivo'}</span>
                          </label>
                        </td>
                        <td className="hide-sm nowrap">{formatDate(u.created_at)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!pending}
        title="Confirmar cambio de permisos"
        message={describe()}
        danger={pending?.changes.activo === false}
        loading={saving}
        onCancel={() => setPending(null)}
        onConfirm={apply}
      />
    </div>
  );
}
