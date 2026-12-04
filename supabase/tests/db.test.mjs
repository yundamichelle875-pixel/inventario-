// Pruebas de la base de datos con PGlite (PostgreSQL embebido) simulando Auth y Storage de Supabase.
// Ejecutar: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIG = process.argv[2] ?? fileURLToPath(new URL('../migrations', import.meta.url));
const db = new PGlite();

// ---- Simulación mínima de Supabase ----
await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
grant usage on schema public, auth, storage to anon, authenticated;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id serial primary key, bucket_id text, name text);
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated; grant usage on all sequences in schema storage to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
`);

for (const f of fs.readdirSync(MIG).sort()) {
  try { await db.exec(fs.readFileSync(path.join(MIG, f), 'utf8')); console.log('OK  ', f); }
  catch (e) { console.log('FAIL', f, e.message); process.exit(1); }
}

const A = '11111111-1111-1111-1111-111111111111';
const O = '22222222-2222-2222-2222-222222222222';
const O2 = '33333333-3333-3333-3333-333333333333';
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${A}', 'admin@test.co', '{"nombre":"Ana Admin"}'),
  ('${O}', 'op@test.co', '{}'),
  ('${O2}', 'op2@test.co', '{}');`);

let pass = 0, fail = 0;
async function as(uid, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}
async function ok(name, fn) {
  try { const r = await fn(); console.log('  ✔', name, r !== undefined ? JSON.stringify(r) : ''); pass++; }
  catch (e) { console.log('  ✘', name, '→', e.message); fail++; }
}
async function denied(name, fn, match) {
  try { const r = await fn(); console.log('  ✘', name, '→ debería fallar, devolvió', JSON.stringify(r?.rows ?? r)); fail++; }
  catch (e) {
    if (match && !e.message.includes(match)) { console.log('  ✘', name, '→ error inesperado:', e.message); fail++; }
    else { console.log('  ✔', name, '→', e.message); pass++; }
  }
}
async function expectRows(name, fn, n) {
  const r = await fn();
  if (r.rows.length === n) { console.log('  ✔', name, `(${n} filas)`); pass++; }
  else { console.log('  ✘', name, `esperaba ${n} filas, obtuvo ${r.rows.length}`); fail++; }
}

console.log('\nPerfiles');
await ok('primer usuario es admin, demás operadores', async () => {
  const r = await db.query('select correo, rol, nombre from public.profiles order by correo');
  if (r.rows.find(x => x.correo === 'admin@test.co').rol !== 'admin') throw new Error('admin incorrecto');
  if (r.rows.find(x => x.correo === 'op@test.co').rol !== 'operador') throw new Error('operador incorrecto');
  return r.rows.map(x => `${x.correo}:${x.rol}:${x.nombre}`);
});
await denied('operador no puede hacerse admin', () => as(O, `update public.profiles set rol='admin' where id='${O}' returning id`).then(r => { if (!r.rows.length) throw new Error('0 filas (RLS)'); return r; }));
await denied('anon no lee perfiles', () => as(null, 'select * from public.profiles'), 'permission denied');
await denied('no se puede quitar el último admin', () => as(A, `update public.profiles set rol='operador' where id='${A}'`), 'al menos un administrador');
await ok('operador cambia su propio nombre vía RPC', () => as(O, `select public.update_my_name('Olga Operadora')`).then(() => 'ok'));

console.log('\nCatálogo');
await ok('admin crea categoría y proveedor', async () => {
  await as(A, `insert into public.categories (nombre) values ('  Bebidas '), ('Snacks')`);
  await as(A, `insert into public.suppliers (nombre, correo, telefono) values ('Distribuidora Andina', ' VENTAS@ANDINA.CO ', '+57 300 123 4567')`);
  return (await db.query('select nombre from public.categories order by id')).rows.map(r => r.nombre).concat((await db.query('select correo from public.suppliers')).rows.map(r => r.correo));
});
await denied('categoría duplicada (mayúsculas)', () => as(A, `insert into public.categories (nombre) values ('BEBIDAS')`), 'duplicate');
await denied('operador no crea categorías', () => as(O, `insert into public.categories (nombre) values ('X')`), 'row-level security');
await denied('correo de proveedor inválido', () => as(A, `insert into public.suppliers (nombre, correo) values ('Malo', 'no-es-correo')`), 'check');

console.log('\nProductos');
await ok('admin crea producto con stock inicial 10', async () => {
  const r = await as(A, `insert into public.products (nombre, codigo, cantidad, precio_compra, precio_venta, categoria_id, proveedor_id, stock_minimo)
    values ('Gaseosa 400ml', ' gas-001 ', 10, 1500, 2500, 1, 1, 5) returning id, codigo, estado, created_by`);
  return r.rows[0];
});
await ok('stock inicial generó movimiento', async () => {
  const r = await db.query('select tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id from public.inventory_movements');
  if (r.rows.length !== 1 || r.rows[0].motivo !== 'Stock inicial') throw new Error(JSON.stringify(r.rows));
  return r.rows[0];
});
await ok('producto sin stock inicial', () => as(A, `insert into public.products (nombre, codigo, precio_compra, precio_venta, stock_minimo) values ('Papas', 'SNK-01', 1000, 1800, 3) returning estado`).then(r => r.rows[0]));
await denied('código duplicado', () => as(A, `insert into public.products (nombre, codigo) values ('Otra', 'GAS-001')`), 'products_codigo_key');
await denied('precio negativo', () => as(A, `insert into public.products (nombre, codigo, precio_venta) values ('Neg', 'N1', -5)`), 'check');
await denied('categoría inexistente', () => as(A, `insert into public.products (nombre, codigo, categoria_id) values ('FK', 'FK1', 999)`), 'foreign key');
await denied('admin no puede editar cantidad directamente', () => as(A, `update public.products set cantidad = 999 where id = 1`), 'permission denied');
await denied('ni siquiera desde SQL (trigger)', () => db.query(`update public.products set cantidad = 999 where id = 1`), 'solo puede modificarse');
await ok('admin edita precio', () => as(A, `update public.products set precio_venta = 2700 where id = 1 returning precio_venta`).then(r => r.rows[0]));
await expectRows('operador no puede editar productos (0 filas)', () => as(O, `update public.products set precio_venta = 1 where id = 1 returning id`), 0);
await expectRows('operador sí puede ver productos', () => as(O, `select id from public.products`), 2);

console.log('\nMovimientos');
await ok('operador registra salida de 4', () => as(O, `select tipo, cantidad, stock_anterior, stock_nuevo from public.register_movement(1, 'salida', 4, 'Venta', null)`).then(r => r.rows[0]));
await ok('estado pasa a "bajo" (6 > 5? no → disponible)', () => db.query('select cantidad, estado from public.products where id=1').then(r => r.rows[0]));
await ok('operador registra salida de 1 → bajo', async () => { await as(O, `select public.register_movement(1, 'salida', 1)`); return (await db.query('select cantidad, estado from public.products where id=1')).rows[0]; });
await denied('salida mayor al stock', () => as(O, `select public.register_movement(1, 'salida', 50)`), 'Stock insuficiente');
await denied('cantidad cero', () => as(O, `select public.register_movement(1, 'entrada', 0)`), 'mayor que cero');
await denied('cantidad negativa', () => as(O, `select public.register_movement(1, 'entrada', -3)`), 'entero');
await denied('operador no hace ajustes', () => as(O, `select public.register_movement(1, 'ajuste', 3, 'Conteo')`), 'Solo un administrador');
await denied('ajuste sin motivo', () => as(A, `select public.register_movement(1, 'ajuste', 3)`), 'motivo es obligatorio');
await ok('admin ajusta a 0 → agotado', async () => { await as(A, `select public.register_movement(1, 'ajuste', 0, 'Conteo físico')`); return (await db.query('select cantidad, estado from public.products where id=1')).rows[0]; });
await ok('entrada de 20', async () => { await as(O2, `select public.register_movement(1, 'entrada', 20, 'Compra')`); return (await db.query('select cantidad, estado from public.products where id=1')).rows[0]; });
await denied('operador no inserta movimientos directo', () => as(O, `insert into public.inventory_movements (producto_id, tipo, cantidad, stock_anterior, stock_nuevo) values (1,'entrada',1,0,1)`), 'permission denied');
await denied('movimientos inmutables (ni siquiera desde SQL)', () => db.query(`delete from public.inventory_movements`), 'no se pueden modificar');
await expectRows('operador solo ve sus movimientos', () => as(O, `select id from public.inventory_movements`), 2);
await expectRows('admin ve todos los movimientos', () => as(A, `select id from public.inventory_movements`), 5);
await denied('anon no puede registrar movimientos', () => as(null, `select public.register_movement(1, 'entrada', 1)`), 'permission denied');

console.log('\nEliminaciones seguras');
await denied('borrar categoría con productos directamente', () => as(A, `delete from public.categories where id = 1`), 'foreign key');
await ok('delete_category reasignando a Snacks', () => as(A, `select public.delete_category(1, 2) as movidos`).then(r => r.rows[0]));
await ok('producto quedó en Snacks', () => db.query('select categoria_id from public.products where id=1').then(r => r.rows[0]));
await ok('delete_supplier dejando productos sin proveedor', () => as(A, `select public.delete_supplier(1, null) as movidos`).then(r => r.rows[0]));
await denied('operador no elimina productos', () => as(O, `select public.delete_product(2)`), 'Solo un administrador');
await ok('producto con historial se archiva', () => as(A, `select public.delete_product(1) as r`).then(r => r.rows[0]));
await ok('producto sin historial se elimina', () => as(A, `select public.delete_product(2) as r`).then(r => r.rows[0]));
await denied('no se mueve stock de archivado', () => as(A, `select public.register_movement(1, 'entrada', 1)`), 'archivado');
await ok('restaurar producto', async () => { await as(A, `select public.restore_product(1)`); return (await db.query('select activo from public.products where id=1')).rows[0]; });

console.log('\nDashboard');
await ok('dashboard_summary', () => as(O, `select public.dashboard_summary() as s`).then(r => r.rows[0].s));
await ok('movements_daily(7)', () => as(O, `select * from public.movements_daily(7)`).then(r => r.rows.slice(-1)));
await ok('top_products', () => as(O, `select * from public.top_products(30, 5)`).then(r => r.rows));
await ok('products_by_category', () => as(O, `select * from public.products_by_category()`).then(r => r.rows));

console.log('\nUsuarios inactivos y Storage');
await ok('admin desactiva operador 2', () => as(A, `update public.profiles set activo = false where id = '${O2}' returning activo`).then(r => r.rows[0]));
await expectRows('inactivo no ve productos', () => as(O2, `select id from public.products`), 0);
await denied('inactivo no registra movimientos', () => as(O2, `select public.register_movement(1, 'entrada', 1)`), 'No autorizado');
await expectRows('inactivo ve su propio perfil', () => as(O2, `select activo from public.profiles`), 1);
await denied('operador no sube imágenes', () => as(O, `insert into storage.objects (bucket_id, name) values ('product-images', 'x.png')`), 'row-level security');
await ok('admin sube imagen', () => as(A, `insert into storage.objects (bucket_id, name) values ('product-images', 'x.png') returning name`).then(r => r.rows[0]));

console.log(`\n${pass} correctas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
