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
-- The language of the book. The child row has one too, from before a child could have books in both.
alter table pages add column if not exists reading_lang text not null default 'hi-IN';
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
-- True once a parent message was made for this attempt.
alter table attempts add column if not exists coached boolean not null default false;
create index if not exists attempts_sentence on attempts (sentence_id, created_at);

-- Speech we have already paid for. The hash covers text, language, voice and speed.
create table if not exists tts_cache (
  hash text primary key,
  audio bytea not null,
  created_at timestamptz not null default now()
);

-- A simple meaning for a word, as it is used in one sentence.
create table if not exists word_meanings (
  sentence_id uuid not null references sentences (id) on delete cascade,
  word text not null,
  meaning text not null,
  primary key (sentence_id, word)
);

create table if not exists daily_usage (
  day date primary key, -- India time
  calls int not null
);

-- Hard words that come back after 1, 3 and 7 days (stage 0, 1 and 2).
create table if not exists word_reviews (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children (id) on delete cascade,
  word text not null,
  sentence_id uuid not null references sentences (id) on delete cascade,
  stage int not null default 0,
  next_review date not null, -- India time
  done boolean not null default false,
  created_at timestamptz not null default now(),
  unique (child_id, word)
);

create table if not exists review_results (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references word_reviews (id) on delete cascade,
  stage int not null, -- the stage before this result
  outcome text not null,
  is_demo boolean not null, -- done with the "skip to tomorrow" button
  created_at timestamptz not null default now()
);
create index if not exists review_results_review on review_results (review_id);
