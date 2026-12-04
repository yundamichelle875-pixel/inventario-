import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

/** Indica si las variables de entorno de Supabase están configuradas. */
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('TU-PROYECTO'),
);

/**
 * Cliente único de Supabase. Solo usa la clave pública "anon":
 * la seguridad real la imponen las políticas RLS de PostgreSQL.
 */
export const supabase = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

export const PRODUCT_IMAGES_BUCKET = 'product-images';
