-- Personal Planday iCal links. The URL is a secret, so only the service role
-- reads it. Members see the shifts through the planday-shifts function.

create table if not exists public.member_shift_feeds (
  user_id uuid primary key references auth.users (id) on delete cascade,
  feed_url text not null,
  updated_at timestamptz not null default now(),
  constraint member_shift_feeds_url check (
    feed_url ~ '^https://ical\.[a-z0-9-]+\.planday\.cloud/[A-Za-z0-9_-]{16,200}$'
  )
);

comment on table public.member_shift_feeds is
  'Private Planday iCal URL per account. Not readable by other members.';

alter table public.member_shift_feeds enable row level security;

revoke all on public.member_shift_feeds from public, anon, authenticated;
grant select, insert, update, delete on public.member_shift_feeds to service_role;
