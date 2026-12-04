import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, UserX } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PageLoader } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

/** Protege rutas privadas: exige sesión, perfil activo y (opcional) rol administrador. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, profile, loading, profileError, signOut } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader message="Verificando sesión…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  if (!profile) {
    if (!profileError) return <PageLoader message="Cargando perfil…" />;
    return (
      <div className="centered-screen">
        <EmptyState
          icon={<UserX size={26} />}
          title="No se pudo cargar tu perfil"
          description={profileError}
          action={<Button onClick={() => void signOut()}>Volver al inicio de sesión</Button>}
        />
      </div>
    );
  }

  if (!profile.activo) {
    return (
      <div className="centered-screen">
        <EmptyState
          icon={<UserX size={26} />}
          title="Cuenta desactivada"
          description="Tu usuario fue desactivado por un administrador. Comunícate con él para recuperar el acceso."
          action={<Button onClick={() => void signOut()}>Cerrar sesión</Button>}
        />
      </div>
    );
  }

  return <>{children}</>;
}

/** Solo administradores. La base de datos también lo impone mediante RLS. */
export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return (
      <EmptyState
        icon={<ShieldAlert size={26} />}
        title="Acceso restringido"
        description="Esta sección es exclusiva para administradores."
      />
    );
  }
  return <>{children}</>;
}
