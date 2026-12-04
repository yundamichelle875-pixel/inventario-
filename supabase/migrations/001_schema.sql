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
