interface DbErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

/**
 * Convierte los errores de Supabase/PostgreSQL en mensajes claros en español.
 */
export function getErrorMessage(error: unknown): string {
  if (!error) return 'Ocurrió un error inesperado.';
  if (typeof error === 'string') return error;

  const err = error as DbErrorLike & Error;
  const message = err.message ?? '';

  if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión a internet.';
  }

  switch (err.code) {
    case '23505':
      if (message.includes('products_codigo_key')) return 'Ya existe un producto con ese código.';
      if (message.includes('categories_nombre_key')) return 'Ya existe una categoría con ese nombre.';
      if (message.includes('suppliers_nombre_key')) return 'Ya existe un proveedor con ese nombre.';
      return 'Ya existe un registro con esos datos.';
    case '23503':
      if (message.includes('categoria_id')) return 'La categoría seleccionada no existe.';
      if (message.includes('proveedor_id')) return 'El proveedor seleccionado no existe.';
      return 'El registro está relacionado con otros datos y no se puede completar la operación.';
    case '23514':
      return 'Algunos datos no son válidos. Revisa los valores ingresados.';
    case '42501':
      // Mensajes propios de nuestras funciones (en español) se muestran tal cual
      if (/[áéíóúñ]|No |Solo |La cantidad/.test(message)) return message;
      return 'No tienes permisos para realizar esta acción.';
    case 'PGRST301':
    case 'PGRST303':
      return 'Tu sesión expiró. Inicia sesión nuevamente.';
    case 'P0001':
    case 'P0002':
    case '22023':
      return message;
  }

  if (message.includes('row-level security')) return 'No tienes permisos para realizar esta acción.';
  if (message.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (message.includes('Email not confirmed')) return 'Debes confirmar tu correo antes de iniciar sesión.';
  if (/email logins are disabled|email provider is disabled/i.test(message))
    return 'El inicio de sesión con correo está desactivado. El administrador debe activarlo en Supabase (Authentication → Sign In / Providers → Email).';
  if (/signups not allowed/i.test(message)) return 'El registro de nuevos usuarios está desactivado.';
  if (message.includes('Password should be')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (message.includes('should be different from the old password'))
    return 'La nueva contraseña debe ser diferente a la actual.';
  if (/rate limit|too many requests/i.test(message)) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  if (/session.*missing|JWT expired|refresh token/i.test(message)) return 'Tu sesión expiró. Inicia sesión nuevamente.';

  return message || 'Ocurrió un error inesperado.';
}
