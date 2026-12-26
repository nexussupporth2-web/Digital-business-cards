-- DIGITAL CARD – run ONCE in your database SQL editor

create table if not exists cards (
  slug         text primary key,
  pin          text not null,
  owner_name   text not null,
  mobile       text not null unique,
  email        text not null unique,
  data         jsonb not null default '{}'::jsonb,
  free_until   timestamptz not null,
  premium      boolean not null default false,
  premium_at   timestamptz,
  nfc_id       text unique,
  nfc_until    timestamptz,
  fail_count   int not null default 0,
  locked_until timestamptz,
  views        int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists codes (
  code       text primary key,
  type       text not null check (type in ('premium', 'nfc')),
  created_at timestamptz not null default now(),
  used_by    text,
  used_at    timestamptz
);

create table if not exists settings (
  id            int primary key default 1,
  upi           text not null default '',
  mobile        text not null default '',
  price_premium int  not null default 1199,
  price_nfc     int  not null default 199,
  free_days     int  not null default 365
);
insert into settings (id) values (1) on conflict (id) do nothing;

create table if not exists enquiries (
  id         text primary key,
  slug       text not null,
  name       text not null,
  mobile     text not null,
  message    text not null,
  created_at timestamptz not null default now()
);
create index if not exists enquiries_slug on enquiries (slug, created_at);

-- visit counter
create or replace function add_view(card_slug text) returns void language sql as
$$ update cards set views = views + 1 where slug = card_slug; $$;

-- only the app's server (secret key) can read/write
alter table cards     enable row level security;
alter table codes     enable row level security;
alter table settings  enable row level security;
alter table enquiries enable row level security;
revoke execute on function add_view(text) from public, anon, authenticated;

-- public folder for photos and PDF brochures
insert into storage.buckets (id, name, public)
values ('card-files', 'card-files', true)
on conflict (id) do nothing;
