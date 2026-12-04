import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Eye, EyeOff, Lock, Mail, Package, ShieldCheck, Boxes } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Spinner';

export function LoginPage() {
  const { session, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (loading) return <PageLoader message="Verificando sesión…" />;
  if (session) return <Navigate to={from} replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login">
      <section className="login__aside" aria-hidden>
        <div className="login__brand">
          <span className="sidebar__logo">
            <Package size={20} />
          </span>
          <span>Inventario</span>
        </div>
        <div>
          <h2 className="login__headline">Tu inventario, organizado y bajo control.</h2>
          <p className="login__subhead">Deja atrás el cuaderno y las hojas de cálculo. Controla existencias, movimientos y alertas en un solo lugar.</p>
          <ul className="login__features">
            <li>
              <Boxes size={18} /> Productos, categorías y proveedores
            </li>
            <li>
              <BarChart3 size={18} /> Entradas, salidas e historial confiable
            </li>
            <li>
              <ShieldCheck size={18} /> Roles y permisos protegidos en la base de datos
            </li>
          </ul>
        </div>
        <p className="login__footer">© {new Date().getFullYear()} · Sistema de inventario</p>
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={handleSubmit} noValidate>
          <div className="login__mobile-brand">
            <span className="sidebar__logo">
              <Package size={20} />
            </span>
          </div>
          <h1 className="login__title">Iniciar sesión</h1>
          <p className="login__description">Ingresa con la cuenta que te asignó el administrador.</p>

          {error && (
            <div className="callout callout--danger" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="email" className="field__label">
              Correo electrónico
            </label>
            <div className="input-icon">
              <Mail size={16} aria-hidden />
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@negocio.com"
                autoFocus
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="password" className="field__label">
              Contraseña
            </label>
            <div className="input-icon">
              <Lock size={16} aria-hidden />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <button
                type="button"
                className="input-icon__toggle"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <Button type="submit" loading={submitting} className="btn--block">
            Ingresar
          </Button>
        </form>
      </section>
    </div>
  );
}
