import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { updateMyName } from '@/services/profiles';
import { PageHeader } from '@/components/ui/PageHeader';
import { TextField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { RoleBadge } from '@/components/ui/Badges';

export function SettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [nombre, setNombre] = useState(profile?.nombre ?? '');
  const [nameError, setNameError] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwErrors, setPwErrors] = useState<{ password?: string; confirm?: string }>({});
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => setNombre(profile?.nombre ?? ''), [profile?.nombre]);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (nombre.trim().length < 2) return setNameError('El nombre debe tener al menos 2 caracteres.');
    setSavingName(true);
    try {
      await updateMyName(nombre);
      await refreshProfile();
      toast.success('Nombre actualizado.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof pwErrors = {};
    if (password.length < 8) errs.password = 'Usa al menos 8 caracteres.';
    if (password !== confirm) errs.confirm = 'Las contraseñas no coinciden.';
    if (Object.keys(errs).length) return setPwErrors(errs);
    setSavingPw(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword('');
      setConfirm('');
      setPwErrors({});
      toast.success('Contraseña actualizada correctamente.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="page page--narrow">
      <PageHeader title="Configuración" description="Administra tu cuenta y tu seguridad." />

      <section className="card">
        <header className="card__header">
          <div>
            <h2 className="card__title">Mi cuenta</h2>
            <p className="card__subtitle">Información de tu perfil</p>
          </div>
        </header>
        <dl className="definition-list">
          <div><dt>Correo</dt><dd>{profile?.correo}</dd></div>
          <div><dt>Rol</dt><dd>{profile && <RoleBadge rol={profile.rol} />}</dd></div>
          <div><dt>Miembro desde</dt><dd>{profile && formatDate(profile.created_at)}</dd></div>
        </dl>
        <form className="inline-form" onSubmit={saveName} noValidate>
          <TextField label="Nombre visible" value={nombre} maxLength={120} onChange={(e) => { setNombre(e.target.value); setNameError(undefined); }} error={nameError} />
          <Button type="submit" variant="secondary" loading={savingName} disabled={nombre.trim() === profile?.nombre}>Guardar</Button>
        </form>
      </section>

      <section className="card">
        <header className="card__header">
          <div>
            <h2 className="card__title">Cambiar contraseña</h2>
            <p className="card__subtitle">Usa una contraseña segura que no utilices en otros sitios.</p>
          </div>
        </header>
        <form className="form-grid" onSubmit={savePassword} noValidate>
          <TextField label="Nueva contraseña" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={pwErrors.password} />
          <TextField label="Confirmar contraseña" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={pwErrors.confirm} />
          <div className="span-2">
            <Button type="submit" loading={savingPw}>Actualizar contraseña</Button>
          </div>
        </form>
      </section>

      <section className="card">
        <header className="card__header">
          <div>
            <h2 className="card__title">Preferencias regionales</h2>
          </div>
        </header>
        <dl className="definition-list">
          <div><dt>Moneda</dt><dd>Peso colombiano (COP)</dd></div>
          <div><dt>Idioma y formato</dt><dd>Español (Colombia)</dd></div>
          <div><dt>Zona horaria</dt><dd>America/Bogota (UTC−5)</dd></div>
        </dl>
      </section>
    </div>
  );
}
