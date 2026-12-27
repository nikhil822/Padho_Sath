-- Runs every time the server starts, so it must be safe to repeat.
-- No table holds audio, photos, transcripts or heard words.

create table if not exists children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  name text not null,
  reading_lang text not null default 'hi-IN',
  parent_lang text not null default 'hi-IN',
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists children_family on children (family_id);

create table if not exists pages (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);
create index if not exists pages_child on pages (child_id);
-- A photo's fingerprint, or 'sample'. Stops the same page being added twice for a child.
alter table pages add column if not exists source_key text;
create unique index if not exists pages_source on pages (child_id, source_key);

create table if not exists sentences (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references pages (id) on delete cascade,
  position int not null,
  text text not null,
  unique (page_id, position)
);

create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  sentence_id uuid not null references sentences (id) on delete cascade,
  outcomes jsonb not null, -- one { outcome, longPause } per word, in sentence order
  uncertain boolean not null,
  accuracy real,
  message_played_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists attempts_sentence on attempts (sentence_id, created_at);

create table if not exists daily_usage (
  day date primary key, -- India time
  calls int not null
);
