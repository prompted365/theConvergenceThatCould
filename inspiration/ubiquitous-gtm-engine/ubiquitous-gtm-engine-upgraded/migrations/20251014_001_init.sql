-- init schema (SQLite)
create table if not exists events (
  event_id       text primary key,
  tenant_id      text not null,
  source         text not null,
  external_id    text,
  kind           text not null,
  tags           text not null default '[]',
  props          text not null default '{}',
  occurred_at    text not null,
  ingested_at    text not null,
  schema_version integer not null default 1,
  dedupe_hash    text
);
create unique index if not exists idx_events_source_external on events(tenant_id, source, external_id);

create table if not exists kpis (
  tenant_id text not null,
  key       text not null,
  value     real not null,
  updated_at text not null,
  primary key (tenant_id, key)
);

create table if not exists milestone_evals (
  tenant_id      text not null,
  milestone_key  text not null,
  status         text not null,
  details        text not null,
  evaluated_at   text not null,
  primary key (tenant_id, milestone_key)
);
