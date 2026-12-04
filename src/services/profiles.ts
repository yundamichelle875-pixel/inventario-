import { supabase } from '@/lib/supabase';
import type { Profile, Role } from '@/types';

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at');
  if (error) throw error;
  return data as Profile[];
}

/** Solo administradores (protegido por RLS y por el trigger guard_profile_changes). */
export async function updateUserAccess(id: string, changes: { rol?: Role; activo?: boolean }): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').update(changes).eq('id', id).select().single();
  if (error) throw error;
  return data as Profile;
}

export async function updateMyName(nombre: string): Promise<void> {
  const { error } = await supabase.rpc('update_my_name', { p_nombre: nombre });
  if (error) throw error;
}
