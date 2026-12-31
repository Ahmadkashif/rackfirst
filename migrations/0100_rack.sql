-- All sizes are in millimetres. Shapes are JSON: outlines that keep their arcs (see src/engine/contour.ts).
create table shop (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  unit text not null default 'in' check (unit in ('in', 'mm')),
  currency text not null default 'USD',
  gap real not null default 4.7625,
  margin real not null default 6.35,
  min_width real not null default 101.6,
  min_area real not null default 23225.76,
  next_code integer not null default 1,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create table material (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, name collate nocase)
);
create table sheet_size (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  material_id text not null references material(id) on delete cascade,
  width real not null check (width > 0),
  height real not null check (height > 0),
  price real not null check (price >= 0),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index sheet_size_material on sheet_size (material_id);
create table job (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  customer text not null default '',
  due text,
  hold integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_workspace on job (workspace_id, created_at);
create table part (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  job_id text not null references job(id) on delete cascade,
  material_id text not null references material(id),
  name text not null,
  shape text not null,
  qty integer not null check (qty > 0),
  done integer not null default 0 check (done >= 0 and done <= qty),
  grain text not null default 'none' check (grain in ('none', 'along', 'across')),
  flip integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index part_job on part (job_id);
create index part_workspace on part (workspace_id);
create table plan (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  number integer not null,
  status text not null check (status in ('running', 'ready', 'failed', 'cancelled')),
  error text,
  made_by text not null,
  input text not null,
  result text,
  seconds real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, number)
);
create table piece (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  code text not null,
  material_id text not null references material(id),
  shape text not null,
  bad text not null default '[]',
  area real not null,
  location text not null default '',
  heat text not null default '',
  note text not null default '',
  origin text not null check (origin in ('typed', 'photo', 'list', 'drawing', 'cut')),
  photo_id text references file(id) on delete set null,
  status text not null default 'rack' check (status in ('rack', 'used', 'scrapped')),
  hold integer not null default 0,
  from_layout text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, code)
);
create index piece_rack on piece (workspace_id, status, material_id);
create table layout (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  plan_id text not null references plan(id) on delete cascade,
  number integer not null,
  material_id text not null references material(id),
  source text not null check (source in ('rack', 'sheet')),
  piece_id text references piece(id) on delete set null,
  sheet_size_id text,
  data text not null,
  kept integer not null default 0,
  status text not null default 'planned' check (status in ('planned', 'cut')),
  cut_at text,
  cut_by text,
  made text not null default '[]',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index layout_plan on layout (plan_id, number);
-- One piece can be cut only once, whatever two people press at the same moment.
create unique index layout_piece_cut on layout (piece_id) where status = 'cut' and piece_id is not null;
