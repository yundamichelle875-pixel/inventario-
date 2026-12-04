import { Link } from 'react-router-dom';
import { Compass, Settings2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass size={26} />}
      title="Página no encontrada"
      description="La dirección que buscas no existe."
      action={<Link to="/" className="btn btn--primary btn--md">Ir al dashboard</Link>}
    />
  );
}

/** Se muestra cuando faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. */
export function ConfigMissingPage() {
  return (
    <div className="centered-screen">
      <div className="card setup-card">
        <span className="empty-state__icon"><Settings2 size={26} /></span>
        <h1 className="card__title">Falta configurar Supabase</h1>
        <p>La aplicación necesita las credenciales públicas de tu proyecto de Supabase para conectarse a PostgreSQL.</p>
        <ol>
          <li>Copia el archivo <code className="code">.env.example</code> como <code className="code">.env.local</code>.</li>
          <li>
            En Supabase abre <em>Project Settings → API</em> y copia la <strong>Project URL</strong> y la clave <strong>anon / public</strong>.
          </li>
          <li>
            Pega los valores en <code className="code">VITE_SUPABASE_URL</code> y <code className="code">VITE_SUPABASE_ANON_KEY</code>.
          </li>
          <li>Reinicia el servidor de desarrollo (<code className="code">npm run dev</code>).</li>
        </ol>
        <p className="muted">Nunca uses la clave <strong>service_role</strong> en el frontend.</p>
      </div>
    </div>
  );
}
