alter table lists add column owner_sub text not null default '';
alter table lists add column read_token text not null default '';

create unique index lists_owner_sub_unique on lists (owner_sub) where owner_sub <> '';
