import { PRODUCT_IMAGES_BUCKET, supabase } from '@/lib/supabase';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validateImage(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'Formato no permitido. Usa JPG, PNG o WEBP.';
  if (file.size > MAX_IMAGE_BYTES) return 'La imagen no puede pesar más de 2 MB.';
  return null;
}

/** Sube la imagen al bucket y devuelve la ruta que se guarda en products.imagen_path. */
export async function uploadProductImage(file: File): Promise<string> {
  const error = validateImage(file);
  if (error) throw new Error(error);

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `products/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
  if (uploadError) throw uploadError;
  return path;
}

export async function deleteProductImage(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
  if (error) console.warn('No se pudo eliminar la imagen anterior:', error.message);
}

export function getProductImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
}
