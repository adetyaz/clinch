-- What the app calls you, and whether first-run onboarding is done.
alter table users add column if not exists name text;
alter table users add column if not exists onboarded_at timestamptz;
