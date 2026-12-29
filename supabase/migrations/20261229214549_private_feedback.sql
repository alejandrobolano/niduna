create table public.product_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('ideas', 'q-a', 'general')),
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 3000),
  contact_name text check (char_length(btrim(contact_name)) between 1 and 80),
  contact_email text check (char_length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  status text not null default 'pending' check (status in ('pending','rejected','approved','publishing','published')),
  public_title text,
  public_body text,
  discussion_url text,
  check (status in ('pending','rejected') or
    (public_title is not null and char_length(btrim(public_title)) between 3 and 120
     and public_body is not null and char_length(btrim(public_body)) between 10 and 3000)),
  check ((status = 'published') = (discussion_url is not null))
);

alter table public.product_feedback enable row level security;
revoke all on public.product_feedback from public, anon, authenticated;
grant insert (category, subject, message, contact_name, contact_email)
  on public.product_feedback to authenticated;
grant select, update on public.product_feedback to service_role;

create policy submit_own_feedback on public.product_feedback for insert to authenticated
  with check (author_id = (select auth.uid()) and status = 'pending'
    and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));

create index product_feedback_author_created on public.product_feedback (author_id, created_at);
create index product_feedback_approved on public.product_feedback (created_at) where status = 'approved';

create function private.limit_feedback_submissions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.author_id::text, 931));
  if exists (select 1 from public.product_feedback
             where author_id = new.author_id and created_at > now() - interval '1 hour' offset 4) then
    raise exception 'feedback_rate_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_feedback_submissions() from public, anon, authenticated;
create trigger limit_feedback before insert on public.product_feedback
for each row execute function private.limit_feedback_submissions();
