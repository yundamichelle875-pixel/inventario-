-- =============================================================================
-- SETUP COMPLETO · Copia TODO este archivo en Supabase → SQL Editor → Run
-- Generado a partir de migrations/001..004 (mismo contenido, en orden).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================================


-- =============================================================================
-- 001_schema.sql
-- Sistema de Inventario · Esquema relacional (PostgreSQL / Supabase)
-- Ejecutar en orden: 001 → 002 → 003 → 004 (SQL Editor de Supabase).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'operador');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.movement_type as enum ('entrada', 'salida', 'ajuste');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- profiles: datos adicionales de cada usuario de Supabase Auth
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null default '' check (char_length(nombre) <= 120),
  correo      text not null,
  rol         public.app_role not null default 'operador',
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

comment on table public.profiles is 'Información de negocio de cada usuario autenticado (rol, estado).';

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id           bigint generated always as identity primary key,
  nombre       text not null check (char_length(btrim(nombre)) between 2 and 80),
  descripcion  text check (descripcion is null or char_length(descripcion) <= 500),
  created_at   timestamptz not null default now()
);

-- Nombre único sin importar mayúsculas/minúsculas ni espacios
create unique index if not exists categories_nombre_key
  on public.categories (lower(btrim(nombre)));

-- ---------------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------------
create table if not exists public.suppliers (
  id           bigint generated always as identity primary key,
  nombre       text not null check (char_length(btrim(nombre)) between 2 and 120),
  contacto     text check (contacto is null or char_length(contacto) <= 120),
  telefono     text check (telefono is null or telefono ~ '^[0-9+()\s-]{7,20}$'),
  correo       text check (correo is null or correo ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  direccion    text check (direccion is null or char_length(direccion) <= 200),
  descripcion  text check (descripcion is null or char_length(descripcion) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create unique index if not exists suppliers_nombre_key
  on public.suppliers (lower(btrim(nombre)));

-- ---------------------------------------------------------------------------
-- products
--   · cantidad solo cambia mediante movimientos (ver 002 y 003)
--   · estado se calcula automáticamente a partir de cantidad y stock_minimo
--   · imagen_path guarda la ruta del archivo en Supabase Storage (no el archivo)
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id             bigint generated always as identity primary key,
  nombre         text not null check (char_length(btrim(nombre)) between 2 and 150),
  codigo         text not null check (char_length(btrim(codigo)) between 1 and 50),
  descripcion    text check (descripcion is null or char_length(descripcion) <= 1000),
  cantidad       integer not null default 0 check (cantidad >= 0),
  precio_compra  numeric(14, 2) not null default 0 check (precio_compra >= 0),
  precio_venta   numeric(14, 2) not null default 0 check (precio_venta >= 0),
  categoria_id   bigint references public.categories (id) on delete restrict,
  proveedor_id   bigint references public.suppliers (id) on delete restrict,
  stock_minimo   integer not null default 0 check (stock_minimo >= 0),
  imagen_path    text,
  activo         boolean not null default true,
  estado         text generated always as (
                   case
                     when cantidad = 0 then 'agotado'
                     when cantidad <= stock_minimo then 'bajo'
                     else 'disponible'
                   end
                 ) stored,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint products_codigo_key unique (codigo)
);

comment on column public.products.cantidad is 'Solo se modifica mediante register_movement() para mantener el historial.';
comment on column public.products.estado is 'disponible | bajo | agotado (columna generada).';

create index if not exists products_categoria_idx on public.products (categoria_id);
create index if not exists products_proveedor_idx on public.products (proveedor_id);
create index if not exists products_estado_idx    on public.products (estado) where activo;
create index if not exists products_nombre_idx    on public.products (lower(nombre));

-- ---------------------------------------------------------------------------
-- inventory_movements: historial inmutable de entradas, salidas y ajustes
--   · cantidad: unidades movidas (siempre positiva)
--   · stock_anterior / stock_nuevo: foto del stock antes y después
-- ---------------------------------------------------------------------------
create table if not exists public.inventory_movements (
  id              bigint generated always as identity primary key,
  producto_id     bigint not null references public.products (id) on delete restrict,
  tipo            public.movement_type not null,
  cantidad        integer not null check (cantidad > 0),
  stock_anterior  integer not null check (stock_anterior >= 0),
  stock_nuevo     integer not null check (stock_nuevo >= 0),
  motivo          text check (motivo is null or char_length(motivo) <= 120),
  observacion     text check (observacion is null or char_length(observacion) <= 500),
  usuario_id      uuid references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint movement_consistency check (
       (tipo = 'entrada' and stock_nuevo = stock_anterior + cantidad)
    or (tipo = 'salida'  and stock_nuevo = stock_anterior - cantidad)
    or (tipo = 'ajuste'  and abs(stock_nuevo - stock_anterior) = cantidad)
  )
);

create index if not exists movements_producto_idx on public.inventory_movements (producto_id, created_at desc);
create index if not exists movements_fecha_idx    on public.inventory_movements (created_at desc);
create index if not exists movements_usuario_idx  on public.inventory_movements (usuario_id);


-- =============================================================================
-- 002_functions.sql
-- Funciones auxiliares, triggers y operaciones de negocio (RPC).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helpers de autorización (SECURITY DEFINER para poder usarse dentro de RLS
-- sin provocar recursión sobre la tabla profiles)
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select rol from public.profiles where id = auth.uid() and activo;
$$;

create or replace function public.is_active_user()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and activo);
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and activo and rol = 'admin');
$$;

-- ---------------------------------------------------------------------------
-- Trigger genérico updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_suppliers_updated_at on public.suppliers;
create trigger trg_suppliers_updated_at
  before update on public.suppliers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Normalización de datos de texto
-- ---------------------------------------------------------------------------
create or replace function public.normalize_product()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.nombre      := btrim(new.nombre);
  new.codigo      := upper(btrim(new.codigo));
  new.descripcion := nullif(btrim(new.descripcion), '');
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_products_normalize on public.products;
create trigger trg_products_normalize
  before insert or update on public.products
  for each row execute function public.normalize_product();

create or replace function public.normalize_category()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.nombre      := btrim(new.nombre);
  new.descripcion := nullif(btrim(new.descripcion), '');
  return new;
end;
$$;

drop trigger if exists trg_categories_normalize on public.categories;
create trigger trg_categories_normalize
  before insert or update on public.categories
  for each row execute function public.normalize_category();

create or replace function public.normalize_supplier()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.nombre      := btrim(new.nombre);
  new.contacto    := nullif(btrim(new.contacto), '');
  new.telefono    := nullif(btrim(new.telefono), '');
  new.correo      := nullif(lower(btrim(new.correo)), '');
  new.direccion   := nullif(btrim(new.direccion), '');
  new.descripcion := nullif(btrim(new.descripcion), '');
  return new;
end;
$$;

drop trigger if exists trg_suppliers_normalize on public.suppliers;
create trigger trg_suppliers_normalize
  before insert or update on public.suppliers
  for each row execute function public.normalize_supplier();

-- ---------------------------------------------------------------------------
-- Protección del stock: la cantidad SOLO cambia desde register_movement()
-- ---------------------------------------------------------------------------
create or replace function public.protect_product_stock()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.cantidad is distinct from old.cantidad
     and coalesce(current_setting('app.stock_mutation', true), '') <> 'on' then
    raise exception 'La cantidad solo puede modificarse registrando un movimiento de inventario'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_products_protect_stock on public.products;
create trigger trg_products_protect_stock
  before update on public.products
  for each row execute function public.protect_product_stock();

-- Stock inicial: si un producto se crea con cantidad > 0 se registra
-- automáticamente una entrada "Stock inicial" para conservar la trazabilidad.
create or replace function public.log_initial_stock()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.cantidad > 0 then
    insert into public.inventory_movements
      (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
    values
      (new.id, 'entrada', new.cantidad, 0, new.cantidad, 'Stock inicial', auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_products_initial_stock on public.products;
create trigger trg_products_initial_stock
  after insert on public.products
  for each row execute function public.log_initial_stock();

-- ---------------------------------------------------------------------------
-- Historial inmutable: los movimientos no se editan ni se eliminan
-- ---------------------------------------------------------------------------
create or replace function public.prevent_movement_changes()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'Los movimientos de inventario no se pueden modificar ni eliminar'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_movements_immutable on public.inventory_movements;
create trigger trg_movements_immutable
  before update or delete on public.inventory_movements
  for each row execute function public.prevent_movement_changes();

-- ---------------------------------------------------------------------------
-- Perfiles: creación automática al registrarse un usuario en Auth.
-- El primer usuario del sistema se convierte en administrador.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, nombre, correo, rol)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    case when exists (select 1 from public.profiles where rol = 'admin')
         then 'operador'::public.app_role
         else 'admin'::public.app_role end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Protección de perfiles: solo un admin cambia rol/estado/correo, y siempre
-- debe existir al menos un administrador activo.
create or replace function public.guard_profile_changes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- auth.uid() es NULL cuando se ejecuta desde el SQL Editor / service role
  if auth.uid() is not null and not public.is_admin() then
    if new.rol is distinct from old.rol
       or new.activo is distinct from old.activo
       or new.correo is distinct from old.correo
       or new.id is distinct from old.id then
      raise exception 'No tienes permisos para modificar el rol o el estado de un usuario'
        using errcode = '42501';
    end if;
  end if;

  if old.rol = 'admin' and old.activo and (new.rol <> 'admin' or not new.activo) then
    if not exists (
      select 1 from public.profiles
      where rol = 'admin' and activo and id <> old.id
    ) then
      raise exception 'Debe existir al menos un administrador activo'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_changes();

-- =============================================================================
-- RPC: OPERACIONES DE NEGOCIO
-- =============================================================================

-- ---------------------------------------------------------------------------
-- register_movement: registra una entrada, salida o ajuste de forma atómica.
--   · entrada: p_cantidad = unidades que ingresan
--   · salida:  p_cantidad = unidades que salen (no puede superar el stock)
--   · ajuste:  p_cantidad = NUEVO stock contado físicamente (solo admin)
-- Bloquea la fila del producto (FOR UPDATE) para evitar condiciones de carrera.
-- Si algo falla, PostgreSQL revierte todo: ni movimiento sin stock ni stock
-- sin movimiento.
-- ---------------------------------------------------------------------------
create or replace function public.register_movement(
  p_producto_id  bigint,
  p_tipo         public.movement_type,
  p_cantidad     integer,
  p_motivo       text default null,
  p_observacion  text default null
)
returns public.inventory_movements
language plpgsql security definer set search_path = ''
as $$
declare
  v_role     public.app_role;
  v_product  public.products;
  v_new      integer;
  v_mov      public.inventory_movements;
begin
  v_role := public.current_app_role();
  if v_role is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if p_tipo = 'ajuste' and v_role <> 'admin' then
    raise exception 'Solo un administrador puede registrar ajustes de inventario' using errcode = '42501';
  end if;

  if p_cantidad is null or p_cantidad < 0 or p_cantidad > 1000000 then
    raise exception 'La cantidad debe ser un número entero entre 0 y 1.000.000' using errcode = '22023';
  end if;

  if p_tipo <> 'ajuste' and p_cantidad = 0 then
    raise exception 'La cantidad debe ser mayor que cero' using errcode = '22023';
  end if;

  select * into v_product from public.products where id = p_producto_id for update;
  if not found then
    raise exception 'El producto no existe' using errcode = 'P0002';
  end if;
  if not v_product.activo then
    raise exception 'El producto "%" está archivado', v_product.nombre using errcode = 'P0001';
  end if;

  if p_tipo = 'entrada' then
    v_new := v_product.cantidad + p_cantidad;
  elsif p_tipo = 'salida' then
    if p_cantidad > v_product.cantidad then
      raise exception 'Stock insuficiente: solo hay % unidades disponibles de "%"',
        v_product.cantidad, v_product.nombre using errcode = 'P0001';
    end if;
    v_new := v_product.cantidad - p_cantidad;
  else
    if nullif(btrim(p_motivo), '') is null then
      raise exception 'El motivo es obligatorio para los ajustes de inventario' using errcode = '22023';
    end if;
    if p_cantidad = v_product.cantidad then
      raise exception 'El stock contado es igual al stock actual; no hay nada que ajustar' using errcode = '22023';
    end if;
    v_new := p_cantidad;
  end if;

  perform set_config('app.stock_mutation', 'on', true);
  update public.products set cantidad = v_new where id = p_producto_id;
  perform set_config('app.stock_mutation', 'off', true);

  insert into public.inventory_movements
    (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, observacion, usuario_id)
  values
    (p_producto_id, p_tipo, abs(v_new - v_product.cantidad), v_product.cantidad, v_new,
     nullif(btrim(p_motivo), ''), nullif(btrim(p_observacion), ''), auth.uid())
  returning * into v_mov;

  return v_mov;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_product: elimina el producto si no tiene historial; si lo tiene, lo
-- archiva (activo = false) para conservar los movimientos.
-- Devuelve 'deleted' o 'archived'.
-- ---------------------------------------------------------------------------
create or replace function public.delete_product(p_id bigint)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede eliminar productos' using errcode = '42501';
  end if;

  if not exists (select 1 from public.products where id = p_id) then
    raise exception 'El producto no existe' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.inventory_movements where producto_id = p_id) then
    update public.products set activo = false where id = p_id;
    return 'archived';
  end if;

  delete from public.products where id = p_id;
  return 'deleted';
end;
$$;

create or replace function public.restore_product(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede restaurar productos' using errcode = '42501';
  end if;
  update public.products set activo = true where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_category / delete_supplier: eliminación segura.
-- Si hay productos asociados, se reasignan a p_reassign_to (o quedan sin
-- categoría/proveedor si es NULL) dentro de la misma transacción.
-- ---------------------------------------------------------------------------
create or replace function public.delete_category(p_id bigint, p_reassign_to bigint default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_moved integer;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede eliminar categorías' using errcode = '42501';
  end if;
  if p_reassign_to = p_id then
    raise exception 'La categoría destino debe ser diferente' using errcode = '22023';
  end if;
  if p_reassign_to is not null and not exists (select 1 from public.categories where id = p_reassign_to) then
    raise exception 'La categoría destino no existe' using errcode = 'P0002';
  end if;

  update public.products set categoria_id = p_reassign_to where categoria_id = p_id;
  get diagnostics v_moved = row_count;

  delete from public.categories where id = p_id;
  if not found then
    raise exception 'La categoría no existe' using errcode = 'P0002';
  end if;
  return v_moved;
end;
$$;

create or replace function public.delete_supplier(p_id bigint, p_reassign_to bigint default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_moved integer;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede eliminar proveedores' using errcode = '42501';
  end if;
  if p_reassign_to = p_id then
    raise exception 'El proveedor destino debe ser diferente' using errcode = '22023';
  end if;
  if p_reassign_to is not null and not exists (select 1 from public.suppliers where id = p_reassign_to) then
    raise exception 'El proveedor destino no existe' using errcode = 'P0002';
  end if;

  update public.products set proveedor_id = p_reassign_to where proveedor_id = p_id;
  get diagnostics v_moved = row_count;

  delete from public.suppliers where id = p_id;
  if not found then
    raise exception 'El proveedor no existe' using errcode = 'P0002';
  end if;
  return v_moved;
end;
$$;

-- ---------------------------------------------------------------------------
-- update_my_name: cada usuario puede cambiar su propio nombre visible
-- ---------------------------------------------------------------------------
create or replace function public.update_my_name(p_nombre text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_nombre, ''))) < 2 then
    raise exception 'El nombre debe tener al menos 2 caracteres' using errcode = '22023';
  end if;
  update public.profiles set nombre = btrim(p_nombre) where id = auth.uid();
end;
$$;

-- =============================================================================
-- RPC: DASHBOARD Y REPORTES (solo agregados; requieren usuario activo)
-- Zona horaria del negocio: America/Bogota
-- =============================================================================
create or replace function public.dashboard_summary()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_result json;
begin
  if not public.is_active_user() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select json_build_object(
    'total_productos',   (select count(*) from public.products where activo),
    'total_unidades',    (select coalesce(sum(cantidad), 0) from public.products where activo),
    'stock_bajo',        (select count(*) from public.products where activo and estado = 'bajo'),
    'agotados',          (select count(*) from public.products where activo and estado = 'agotado'),
    'total_categorias',  (select count(*) from public.categories),
    'total_proveedores', (select count(*) from public.suppliers),
    'valor_costo',       (select coalesce(sum(cantidad * precio_compra), 0) from public.products where activo),
    'valor_venta',       (select coalesce(sum(cantidad * precio_venta), 0) from public.products where activo)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.movements_daily(p_days integer default 30)
returns table (dia date, entradas bigint, salidas bigint, ajustes bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  with dias as (
    select generate_series(
      (now() at time zone 'America/Bogota')::date - (greatest(least(p_days, 365), 1) - 1),
      (now() at time zone 'America/Bogota')::date,
      interval '1 day'
    )::date as dia
  )
  select d.dia,
         coalesce(sum(m.cantidad) filter (where m.tipo = 'entrada'), 0)::bigint,
         coalesce(sum(m.cantidad) filter (where m.tipo = 'salida'), 0)::bigint,
         coalesce(count(m.id) filter (where m.tipo = 'ajuste'), 0)::bigint
  from dias d
  left join public.inventory_movements m
    on (m.created_at at time zone 'America/Bogota')::date = d.dia
  group by d.dia
  order by d.dia;
end;
$$;

create or replace function public.top_products(p_days integer default 30, p_limit integer default 5)
returns table (producto_id bigint, nombre text, codigo text, entradas bigint, salidas bigint, total bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  select p.id, p.nombre, p.codigo,
         coalesce(sum(m.cantidad) filter (where m.tipo = 'entrada'), 0)::bigint,
         coalesce(sum(m.cantidad) filter (where m.tipo = 'salida'), 0)::bigint,
         coalesce(sum(m.cantidad), 0)::bigint as total
  from public.inventory_movements m
  join public.products p on p.id = m.producto_id
  where m.created_at >= now() - make_interval(days => greatest(least(p_days, 365), 1))
  group by p.id, p.nombre, p.codigo
  order by total desc
  limit greatest(least(p_limit, 20), 1);
end;
$$;

create or replace function public.products_by_category()
returns table (categoria_id bigint, categoria text, productos bigint, unidades bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  select c.id, coalesce(c.nombre, 'Sin categoría'),
         count(p.id)::bigint,
         coalesce(sum(p.cantidad), 0)::bigint
  from public.products p
  left join public.categories c on c.id = p.categoria_id
  where p.activo
  group by c.id, c.nombre
  order by count(p.id) desc;
end;
$$;


-- =============================================================================
-- 003_security.sql
-- Row Level Security, privilegios por columna y permisos de ejecución.
--
-- Modelo de permisos:
--   admin     → todo (catálogo, productos, ajustes, usuarios, reportes)
--   operador  → consultar catálogo/productos, registrar entradas y salidas,
--               consultar SUS propios movimientos
--   inactivo  → sin acceso a datos
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Privilegios base: el rol anónimo no accede a nada
-- ---------------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select on public.profiles, public.categories, public.suppliers,
                public.products, public.inventory_movements to authenticated;
grant insert, update, delete on public.categories, public.suppliers to authenticated;
grant insert, delete on public.products to authenticated;

-- products: el cliente NO puede actualizar cantidad, activo ni campos de auditoría
revoke update on public.products from authenticated;
grant update (nombre, codigo, descripcion, precio_compra, precio_venta,
              categoria_id, proveedor_id, stock_minimo, imagen_path)
  on public.products to authenticated;

-- profiles: actualización solo de columnas editables (además protegido por trigger)
revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (nombre, rol, activo) on public.profiles to authenticated;

-- movimientos: solo lectura desde el cliente; se crean vía register_movement()
revoke insert, update, delete on public.inventory_movements from authenticated;

-- ---------------------------------------------------------------------------
-- Activar RLS
-- ---------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.categories          enable row level security;
alter table public.suppliers           enable row level security;
alter table public.products            enable row level security;
alter table public.inventory_movements enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_active_user());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select to authenticated using (public.is_active_user());

drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories
  for insert to authenticated with check (public.is_admin());

drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists categories_delete on public.categories;
create policy categories_delete on public.categories
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------------
drop policy if exists suppliers_select on public.suppliers;
create policy suppliers_select on public.suppliers
  for select to authenticated using (public.is_active_user());

drop policy if exists suppliers_insert on public.suppliers;
create policy suppliers_insert on public.suppliers
  for insert to authenticated with check (public.is_admin());

drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_update on public.suppliers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists suppliers_delete on public.suppliers;
create policy suppliers_delete on public.suppliers
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select to authenticated using (public.is_active_user());

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- inventory_movements (solo SELECT; la escritura pasa por register_movement)
-- ---------------------------------------------------------------------------
drop policy if exists movements_select on public.inventory_movements;
create policy movements_select on public.inventory_movements
  for select to authenticated
  using (public.is_admin() or (public.is_active_user() and usuario_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Permisos de ejecución de funciones
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;

grant execute on function
  public.current_app_role(),
  public.is_active_user(),
  public.is_admin(),
  public.register_movement(bigint, public.movement_type, integer, text, text),
  public.delete_product(bigint),
  public.restore_product(bigint),
  public.delete_category(bigint, bigint),
  public.delete_supplier(bigint, bigint),
  public.update_my_name(text),
  public.dashboard_summary(),
  public.movements_daily(integer),
  public.top_products(integer, integer),
  public.products_by_category()
to authenticated;

-- Las funciones de trigger no deben poder invocarse por RPC
revoke execute on function
  public.set_updated_at(),
  public.normalize_product(),
  public.normalize_category(),
  public.normalize_supplier(),
  public.protect_product_stock(),
  public.log_initial_stock(),
  public.prevent_movement_changes(),
  public.handle_new_user(),
  public.guard_profile_changes()
from authenticated;


-- =============================================================================
-- 004_storage.sql
-- Bucket de imágenes de productos en Supabase Storage.
--   · Lectura pública (las imágenes se muestran con su URL pública)
--   · Subir / reemplazar / eliminar: solo administradores
--   · Máximo 2 MB; formatos JPG, PNG y WEBP
-- En la base de datos solo se guarda la ruta (products.imagen_path).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 2097152,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_select on storage.objects;
create policy product_images_select on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images');

drop policy if exists product_images_insert on storage.objects;
create policy product_images_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists product_images_update on storage.objects;
create policy product_images_update on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists product_images_delete on storage.objects;
create policy product_images_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
