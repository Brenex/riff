create table if not exists lists (
  id text primary key,
  base text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists list_subs (
  list_id text not null references lists (id),
  name text not null,
  position integer not null,
  primary key (list_id, name)
);
