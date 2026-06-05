-- ONE DAY Barbería - Phase 1 database planning schema for Neon PostgreSQL.
-- This file is a proposal and intentionally does not replace the existing
-- Prisma schema yet. Existing auth, booking, admin, and payment code remains
-- preserved until Phase 2 migration work is approved.
--
-- Money values use cents. Status fields are enum-like text for Phase 1; stricter
-- PostgreSQL enums or CHECK constraints can be added in a future migration.

create extension if not exists "pgcrypto";

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists barbers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  bio text,
  specialties text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_minutes integer not null,
  price_cents integer not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id),
  barber_id uuid references barbers(id),
  service_id uuid references services(id),
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'pending',
  payment_method text not null default 'cash',
  payment_status text not null default 'unpaid',
  notes text,
  no_show_fee_cents integer not null default 10000,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists barber_availability (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references barbers(id),
  weekday integer not null,
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists blocked_slots (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid references barbers(id),
  block_date date not null,
  start_time time not null,
  end_time time not null,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id),
  provider text,
  provider_payment_id text,
  amount_cents integer not null,
  currency text not null default 'MXN',
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists cancellation_policies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cancel_before_minutes integer not null default 240,
  no_show_fee_cents integer not null default 10000,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists no_show_fees (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id),
  customer_id uuid references customers(id),
  amount_cents integer not null default 10000,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists appointments_barber_date_idx
  on appointments (barber_id, appointment_date, start_time);

create index if not exists blocked_slots_barber_date_idx
  on blocked_slots (barber_id, block_date, start_time);
