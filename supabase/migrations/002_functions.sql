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
