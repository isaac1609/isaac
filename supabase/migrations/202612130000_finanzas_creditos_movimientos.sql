-- Finanzas activas de Peluditos Spa: créditos, pagos semanales y validación atómica de saldos.
-- Esta migración se prepara en Git; no se aplica al proyecto activo sin autorización de despliegue.

create table if not exists public.finanzas_creditos (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  category text not null default 'credito' check (category in ('credito', 'proveedor', 'servicios', 'otro')),
  principal_amount numeric(14,2) not null check (principal_amount > 0),
  installment_amount numeric(14,2) not null check (installment_amount > 0),
  total_installments integer not null check (total_installments between 1 and 520),
  paid_installments integer not null default 0 check (paid_installments between 0 and total_installments),
  total_amount numeric(16,2) generated always as (installment_amount * total_installments) stored,
  paid_amount numeric(16,2) not null default 0 check (paid_amount >= 0),
  due_weekday smallint not null check (due_weekday between 0 and 6),
  first_due_date date not null,
  pay_from text not null check (pay_from in ('efectivo', 'cuenta')),
  active boolean not null default true,
  created_by_device_id uuid references public.peluditos_dispositivos(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now(),
  constraint finanzas_creditos_paid_amount_check check (paid_amount <= total_amount)
);

create index if not exists finanzas_creditos_active_created_idx
  on public.finanzas_creditos (active, created_at desc);

create table if not exists public.finanzas_pagos_credito (
  id uuid primary key default gen_random_uuid(),
  credit_id uuid not null references public.finanzas_creditos(id) on delete restrict,
  installments_count integer not null check (installments_count > 0),
  amount numeric(16,2) not null check (amount > 0),
  payment_kind text not null check (payment_kind in ('scheduled', 'advance')),
  payment_date date not null,
  pay_from text not null check (pay_from in ('efectivo', 'cuenta')),
  device_id uuid references public.peluditos_dispositivos(id) on delete set null,
  device_name text,
  created_at timestamptz not null default now()
);

create index if not exists finanzas_pagos_credito_credit_date_idx
  on public.finanzas_pagos_credito (credit_id, payment_date desc, created_at desc);

alter table public.finanzas_creditos enable row level security;
alter table public.finanzas_pagos_credito enable row level security;
revoke all on table public.finanzas_creditos, public.finanzas_pagos_credito from public, anon, authenticated;
grant all on table public.finanzas_creditos, public.finanzas_pagos_credito to service_role;

-- Helper interno: los saldos parten de las ventas existentes y aplican todos los movimientos.
create or replace function public._peluditos_finanzas_saldos_actuales()
returns table (efectivo numeric, cuenta numeric)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with ingresos as (
    select
      coalesce(sum(monto) filter (where forma_pago = 'efectivo'), 0) as efectivo,
      coalesce(sum(monto) filter (where forma_pago = 'cuenta'), 0) as cuenta
    from public.finanzas_ventas
  ), movimientos as (
    select
      coalesce(sum(monto) filter (where origen = 'efectivo'), 0) as salida_efectivo,
      coalesce(sum(monto) filter (where origen = 'cuenta'), 0) as salida_cuenta,
      coalesce(sum(monto) filter (where tipo = 'transferencia' and destino = 'efectivo'), 0) as entrada_efectivo,
      coalesce(sum(monto) filter (where tipo = 'transferencia' and destino = 'cuenta'), 0) as entrada_cuenta
    from public.finanzas_movimientos
  )
  select ingresos.efectivo - movimientos.salida_efectivo + movimientos.entrada_efectivo,
         ingresos.cuenta - movimientos.salida_cuenta + movimientos.entrada_cuenta
  from ingresos cross join movimientos;
$$;

create or replace function public.peluditos_registrar_movimiento_finanzas(
  p_tipo text,
  p_origen text,
  p_destino text,
  p_categoria text,
  p_beneficiario text,
  p_descripcion text,
  p_monto numeric,
  p_fecha date,
  p_device_id uuid,
  p_device_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_saldo_efectivo numeric;
  v_saldo_cuenta numeric;
  v_disponible numeric;
  v_movimiento public.finanzas_movimientos%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'Acceso no autorizado.';
  end if;
  if p_tipo is null or p_origen is null or p_categoria is null
     or p_tipo not in ('retiro', 'pago', 'transferencia')
     or p_origen not in ('efectivo', 'cuenta')
     or p_monto is null or p_monto <= 0 or p_fecha is null
     or p_categoria not in ('empleado', 'arriendo', 'servicios', 'insumos', 'retiro_personal', 'otro', 'credito') then
    raise exception using errcode = '22023', message = 'Los datos del movimiento no son válidos.';
  end if;
  if (p_tipo = 'transferencia' and (p_destino is null or p_destino not in ('efectivo', 'cuenta') or p_destino = p_origen))
     or (p_tipo <> 'transferencia' and p_destino is not null) then
    raise exception using errcode = '22023', message = 'Para una transferencia selecciona dos cuentas distintas.';
  end if;

  perform pg_advisory_xact_lock(86270413001);
  select efectivo, cuenta into v_saldo_efectivo, v_saldo_cuenta
    from public._peluditos_finanzas_saldos_actuales();
  v_disponible := case when p_origen = 'efectivo' then v_saldo_efectivo else v_saldo_cuenta end;
  if p_monto > greatest(v_disponible, 0) then
    raise exception using errcode = 'P0001', message = format('Saldo insuficiente en %s. Disponible: %s.', p_origen, greatest(v_disponible, 0));
  end if;

  insert into public.finanzas_movimientos (
    tipo, origen, destino, categoria, beneficiario, descripcion, monto,
    fecha_movimiento, trabajador_device_id, trabajador_nombre
  ) values (
    p_tipo, p_origen, case when p_tipo = 'transferencia' then p_destino else null end,
    p_categoria, nullif(btrim(p_beneficiario), ''), nullif(btrim(p_descripcion), ''), p_monto,
    p_fecha, p_device_id, nullif(btrim(p_device_name), '')
  ) returning * into v_movimiento;

  return to_jsonb(v_movimiento);
end;
$$;

create or replace function public.peluditos_registrar_pago_credito(
  p_credit_id uuid,
  p_installments_count integer,
  p_is_advance boolean,
  p_payment_date date,
  p_device_id uuid,
  p_device_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_credit public.finanzas_creditos%rowtype;
  v_pago public.finanzas_pagos_credito%rowtype;
  v_movimiento public.finanzas_movimientos%rowtype;
  v_saldo_efectivo numeric;
  v_saldo_cuenta numeric;
  v_disponible numeric;
  v_monto numeric;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'Acceso no autorizado.';
  end if;
  if p_credit_id is null or p_installments_count is null or p_installments_count < 1
     or p_is_advance is null or p_payment_date is null then
    raise exception using errcode = '22023', message = 'Los datos del pago no son válidos.';
  end if;
  if not p_is_advance and p_installments_count <> 1 then
    raise exception using errcode = '22023', message = 'Un pago semanal regular debe cubrir una cuota.';
  end if;

  perform pg_advisory_xact_lock(86270413001);
  select * into v_credit
    from public.finanzas_creditos
    where id = p_credit_id and active = true
    for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'No se encontró un crédito activo.';
  end if;
  if p_installments_count > v_credit.total_installments - v_credit.paid_installments then
    raise exception using errcode = 'P0001', message = 'La cantidad supera las cuotas pendientes.';
  end if;
  v_monto := v_credit.installment_amount * p_installments_count;

  select efectivo, cuenta into v_saldo_efectivo, v_saldo_cuenta
    from public._peluditos_finanzas_saldos_actuales();
  v_disponible := case when v_credit.pay_from = 'efectivo' then v_saldo_efectivo else v_saldo_cuenta end;
  if v_monto > greatest(v_disponible, 0) then
    raise exception using errcode = 'P0001', message = format('Saldo insuficiente en %s. Disponible: %s.', v_credit.pay_from, greatest(v_disponible, 0));
  end if;

  update public.finanzas_creditos
    set paid_installments = paid_installments + p_installments_count,
        paid_amount = paid_amount + v_monto
    where id = p_credit_id
    returning * into v_credit;

  insert into public.finanzas_pagos_credito (
    credit_id, installments_count, amount, payment_kind, payment_date,
    pay_from, device_id, device_name
  ) values (
    v_credit.id, p_installments_count, v_monto,
    case when p_is_advance then 'advance' else 'scheduled' end,
    p_payment_date, v_credit.pay_from, p_device_id, nullif(btrim(p_device_name), '')
  ) returning * into v_pago;

  insert into public.finanzas_movimientos (
    tipo, origen, destino, categoria, beneficiario, descripcion, monto,
    fecha_movimiento, trabajador_device_id, trabajador_nombre
  ) values (
    'pago', v_credit.pay_from, null, 'credito', v_credit.name,
    format('Pago de %s cuota(s) de compromiso semanal', p_installments_count),
    v_monto, p_payment_date, p_device_id, nullif(btrim(p_device_name), '')
  ) returning * into v_movimiento;

  return jsonb_build_object(
    'credit', to_jsonb(v_credit),
    'payment', to_jsonb(v_pago),
    'movement', to_jsonb(v_movimiento)
  );
end;
$$;

revoke all on function public._peluditos_finanzas_saldos_actuales() from public, anon, authenticated;
revoke all on function public.peluditos_registrar_movimiento_finanzas(text, text, text, text, text, text, numeric, date, uuid, text) from public, anon, authenticated;
revoke all on function public.peluditos_registrar_pago_credito(uuid, integer, boolean, date, uuid, text) from public, anon, authenticated;
grant execute on function public._peluditos_finanzas_saldos_actuales() to service_role;
grant execute on function public.peluditos_registrar_movimiento_finanzas(text, text, text, text, text, text, numeric, date, uuid, text) to service_role;
grant execute on function public.peluditos_registrar_pago_credito(uuid, integer, boolean, date, uuid, text) to service_role;
