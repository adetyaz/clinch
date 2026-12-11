-- Clinch schema. On-chain is the source of truth for balances; this is for
-- history, messages and speed.

create table if not exists users (
  wallet        text primary key,
  push_token    text,
  created_at    timestamptz not null default now()
);

create table if not exists auth_nonces (
  nonce       text primary key,
  wallet      text not null,
  created_at  timestamptz not null default now()
);

create table if not exists mirrors (
  coingecko_id  text primary key,
  mirror_pda    text not null unique,
  mint          text not null unique,
  decimals      int  not null,
  created_at    timestamptz not null default now()
);

create table if not exists goals (
  id               text primary key,            -- goal PDA address
  owner            text not null references users(wallet),
  onchain_goal_id  numeric(20,0) not null,      -- u64 goal_id seed
  name             text not null,
  target_usd       numeric(20,6) not null,
  start_usd        numeric(20,6) not null default 0,
  deadline         timestamptz not null,
  auto_clinch      boolean not null default true,
  status           text not null default 'active', -- active | clinched | withdrawn | closed
  last_status      text,                          -- green | amber | red
  clinched_at      timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists goals_owner_idx on goals(owner);
create index if not exists goals_status_idx on goals(status);

create table if not exists goal_picks (
  goal_id       text not null references goals(id) on delete cascade,
  coingecko_id  text not null,
  symbol        text not null,
  name          text not null,
  image         text,
  mirror_mint   text,
  risk          text,
  last_liquidity_usd numeric(24,2),
  added_at      timestamptz not null default now(),
  primary key (goal_id, coingecko_id)
);

create table if not exists snapshots (
  id            bigserial primary key,
  goal_id       text not null references goals(id) on delete cascade,
  at            timestamptz not null default now(),
  safe_usd      numeric(20,6) not null,
  grow_usd      numeric(20,6) not null,
  total_usd     numeric(20,6) not null,
  expected_usd  numeric(20,6) not null,
  status        text not null
);
create index if not exists snapshots_goal_at_idx on snapshots(goal_id, at desc);

create table if not exists suggestions (
  id            bigserial primary key,
  goal_id       text not null references goals(id) on delete cascade,
  at            timestamptz not null default now(),
  kind          text not null,      -- on_track | behind | danger | schedule | hit_goal | clinched
  options_json  jsonb not null default '[]',
  title         text not null,
  message       text not null,
  pushed        boolean not null default false,
  acted_on      text
);
create index if not exists suggestions_goal_at_idx on suggestions(goal_id, at desc);

create table if not exists txs (
  signature  text primary key,
  goal_id    text references goals(id) on delete set null,
  wallet     text,
  kind       text not null,  -- faucet | create_goal | deposit | buy | sell | clinch | withdraw | close | settings
  status     text not null default 'pending', -- pending | confirmed | failed
  detail     jsonb not null default '{}',
  at         timestamptz not null default now()
);
create index if not exists txs_goal_idx on txs(goal_id, at desc);
create index if not exists txs_wallet_idx on txs(wallet, at desc);

create table if not exists price_cache (
  coingecko_id  text primary key,
  price         double precision not null,
  change_24h    double precision,
  at            timestamptz not null default now()
);
