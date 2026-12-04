# Sistema de Inventario

Aplicación web para que pequeños negocios controlen productos, existencias y movimientos de mercancía, reemplazando el cuaderno o las hojas de Excel.

**Tecnologías:** React 18 + TypeScript + Vite · SCSS · Supabase (PostgreSQL, Auth, Storage, RLS) · Recharts · React Router.

---

## Funcionalidades

| Módulo | Qué hace |
|---|---|
| **Dashboard** | Indicadores reales (productos, unidades, stock bajo, agotados, categorías, proveedores, valor del inventario), gráfico de entradas vs. salidas (7/30/90 días), productos con más movimiento, distribución por categoría, actividad reciente y productos por reponer. |
| **Productos** | Crear, consultar, editar, eliminar/archivar. Búsqueda, filtros (categoría, proveedor, estado), ordenamiento, paginación, imágenes, detalle con historial y exportación a CSV. |
| **Movimientos** | Entradas, salidas y ajustes (solo admin) registrados de forma atómica en PostgreSQL. Historial con filtros por tipo, producto, usuario y fechas. Exportación CSV. |
| **Alertas de stock** | Productos con stock bajo o agotados, calculados por la base de datos, con acción rápida "Reponer". |
| **Categorías / Proveedores** | CRUD completo. Eliminación segura: si tienen productos se pide a dónde reasignarlos. Detalle del proveedor con sus productos. |
| **Usuarios y roles** | El administrador cambia roles y activa/desactiva usuarios. |
| **Configuración** | Cambiar nombre visible y contraseña. |

### Roles

| Acción | Administrador | Operador |
|---|:-:|:-:|
| Ver dashboard, productos y alertas | ✅ | ✅ |
| Registrar entradas y salidas | ✅ | ✅ |
| Registrar ajustes de inventario | ✅ | ❌ |
| Crear / editar / eliminar productos | ✅ | ❌ |
| Categorías y proveedores | ✅ | ❌ |
| Ver movimientos | Todos | Solo los propios |
| Gestionar usuarios, exportar reportes, ver costos | ✅ | ❌ |

Los permisos **se imponen en PostgreSQL** (RLS, privilegios por columna, triggers y funciones RPC). Ocultar botones en la interfaz es solo comodidad.

---

## Puesta en marcha

### 1. Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com), crea un proyecto y espera a que esté listo.
2. Ve a **SQL Editor → New query** y ejecuta, **en este orden**, el contenido de cada archivo:
   1. `supabase/migrations/001_schema.sql` — tablas, relaciones, restricciones e índices
   2. `supabase/migrations/002_functions.sql` — triggers y funciones de negocio (RPC)
   3. `supabase/migrations/003_security.sql` — RLS y permisos
   4. `supabase/migrations/004_storage.sql` — bucket de imágenes `product-images`

   Cada script debe terminar con *Success. No rows returned*.

### 2. Crear el usuario administrador

1. **Authentication → Users → Add user → Create new user**. Escribe correo y contraseña y marca *Auto Confirm User*.
2. **El primer usuario creado se convierte automáticamente en administrador.** Los siguientes serán operadores (puedes cambiar su rol desde la sección *Usuarios y roles*).
3. Recomendado: **Authentication → Sign In / Providers → Email** y desactiva *Allow new users to sign up*, para que solo el administrador cree cuentas desde el panel.

> Si creaste usuarios **antes** de ejecutar los scripts, no tendrán perfil. Ejecuta en el SQL Editor:
> ```sql
> insert into public.profiles (id, nombre, correo, rol)
> select id, split_part(email, '@', 1), email, 'operador' from auth.users
> on conflict (id) do nothing;
> update public.profiles set rol = 'admin' where correo = 'TU_CORREO';
> ```

### 3. Variables de entorno

Copia `.env.example` como `.env.local` y completa con los datos de **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
```

⚠️ Usa solo la clave **anon / publishable**. **Nunca** pongas la `service_role` en el frontend ni la subas a GitHub (`.env.local` ya está en `.gitignore`).

### 4. Ejecutar

```bash
npm install
npm run dev        # http://localhost:5173
```

Otros comandos:

```bash
npm run build      # verifica tipos y compila para producción (carpeta dist/)
npm run preview    # sirve la versión compilada
npm run test:db    # 54 pruebas de la base de datos (PGlite, no requiere Supabase)
```

---

## Cómo comprobar que todo funciona

1. **Login:** ingresa con una contraseña incorrecta → "Correo o contraseña incorrectos". Luego ingresa con la correcta → Dashboard.
2. **Categorías y proveedores:** crea 2 categorías y 1 proveedor. Intenta crear una categoría repetida → mensaje de duplicado.
3. **Producto:** crea uno con *cantidad inicial* 10 y *stock mínimo* 5. Debe aparecer en la tabla, sumar en el dashboard, y en su detalle verás la entrada "Stock inicial".
4. **Código duplicado:** crea otro producto con el mismo código → error en el campo.
5. **Salida:** registra una salida de 6 → stock 4 → el producto pasa a **Stock bajo** y aparece en Alertas y en el contador del menú.
6. **Salida mayor al stock:** intenta sacar 50 → el formulario y la base de datos la rechazan.
7. **Ajuste:** como admin, ajusta el stock contado a 0 → **Agotado**.
8. **Edición protegida:** en el SQL Editor ejecuta `update products set cantidad = 999;` → PostgreSQL lo rechaza ("La cantidad solo puede modificarse registrando un movimiento").
9. **Eliminar categoría con productos:** se pide reasignarlos antes de eliminar.
10. **Eliminar producto con historial:** se archiva (no se pierde el historial). Actívalo con "Ver archivados" → Restaurar.
11. **Imagen:** edita un producto y sube un JPG/PNG/WEBP (≤ 2 MB).
12. **Operador:** crea otro usuario, inicia sesión con él → no ve Categorías/Proveedores/Usuarios, no puede editar productos ni hacer ajustes, y en Movimientos solo ve los suyos.
13. **Usuario desactivado:** desactívalo desde *Usuarios y roles* → al ingresar verá "Cuenta desactivada" y la base de datos le niega todos los datos.

---

## Base de datos (PostgreSQL)

```
auth.users ─1:1─ profiles (rol: admin | operador, activo)
                    │
categories ─1:N─┐   │ usuario_id
suppliers  ─1:N─┤   │
                products ─1:N─ inventory_movements
```

| Tabla | Descripción |
|---|---|
| `profiles` | Datos de negocio de cada usuario de Auth (nombre, correo, rol, activo). Se crea automáticamente con un trigger. |
| `categories` | Nombre único (sin distinguir mayúsculas). |
| `suppliers` | Contacto, teléfono, correo (validado), dirección. |
| `products` | Código único (se guarda en mayúsculas), precios `numeric(14,2)` ≥ 0, `cantidad` ≥ 0, `stock_minimo`, `imagen_path`, `activo` (archivado), y `estado` **calculado** (`disponible` / `bajo` / `agotado`). |
| `inventory_movements` | Historial **inmutable**: tipo, cantidad, stock anterior y nuevo, motivo, observación, usuario y fecha. Un `CHECK` garantiza que el stock nuevo cuadre con el movimiento. |

**Funciones RPC:** `register_movement`, `delete_product`, `restore_product`, `delete_category`, `delete_supplier`, `update_my_name`, `dashboard_summary`, `movements_daily`, `top_products`, `products_by_category`.

**Garantías clave:**
- `register_movement` bloquea la fila del producto (`FOR UPDATE`), valida, actualiza el stock y guarda el movimiento **en una sola transacción**: nunca queda uno sin el otro.
- La cantidad no se puede cambiar directamente (privilegios por columna + trigger).
- Los movimientos no se pueden editar ni borrar (trigger), ni siquiera desde el SQL Editor.
- Siempre debe existir al menos un administrador activo; un usuario no puede cambiarse el rol.

---

## Estructura del proyecto

```
supabase/
  migrations/        Esquema SQL, funciones, seguridad y storage
  tests/             Pruebas automáticas de la base de datos
src/
  components/
    ui/              Botones, modales, campos, badges, paginación…
    layout/          Sidebar, barra superior y layout principal
    auth/            Protección de rutas
    products/        Formulario, imagen y selector de imagen
    movements/       Formulario y tabla de movimientos
    suppliers/       Formulario de proveedores
    dashboard/       Gráficos y actividad reciente
    common/          Diálogo de eliminación segura
  context/           Autenticación, notificaciones, refresco de datos
  hooks/             useAsync, useDebounce
  lib/               Cliente Supabase, formatos (COP, fechas), validaciones, errores, CSV
  services/          Acceso a datos (una función por operación de PostgreSQL)
  pages/             Una pantalla por ruta
  styles/            SCSS: tokens de diseño, layout, componentes y páginas
  types/             Tipos de dominio
```

---

## Publicar en GitHub

```bash
git init
git add .
git commit -m "Sistema de inventario con React y Supabase"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/inventario.git
git push -u origin main
```

Verifica antes con `git status` que `.env.local` **no** aparezca en la lista.
