import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { RoleBadge } from '@/components/ui/Badges';

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  // Buscador general: lleva a la tabla de productos filtrada
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/productos?q=${encodeURIComponent(q)}` : '/productos');
    setQuery('');
  };

  const initials = (profile?.nombre || profile?.correo || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="topbar">
      <button className="topbar__menu" onClick={onMenuClick} aria-label="Abrir menú">
        <Menu size={20} />
      </button>

      <form className="topbar__search" onSubmit={onSearch} role="search">
        <Search size={16} aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar productos por nombre o código…"
          aria-label="Buscar productos"
        />
      </form>

      <div className="topbar__user">
        <div className="topbar__user-info">
          <p className="topbar__user-name">{profile?.nombre || profile?.correo}</p>
          {profile && <RoleBadge rol={profile.rol} />}
        </div>
        <span className="avatar" aria-hidden>
          {initials}
        </span>
      </div>
    </header>
  );
}
