-- Shakuf: anonymous reports of products with no price tag (Consumer Protection Law §17b)

create table if not exists public.reports (
  id           uuid primary key,
  created_at   timestamptz not null default now(),
  chain        text not null check (char_length(chain) between 2 and 40),
  city         text not null check (char_length(city) between 2 and 40),
  address      text not null check (char_length(address) between 2 and 80),
  product      text not null check (char_length(product) between 2 and 80),
  seen_date    date not null,
  violation    text not null default 'ללא סימון מחיר כלל' check (violation = 'ללא סימון מחיר כלל'),
  photo_path   text not null,
  receipt_path text
);
create index if not exists reports_created_at_idx on public.reports (created_at desc);

-- Collection period (change here to open a new round)
create or replace function public.collection_open(d date) returns boolean
language sql stable as $$
  select d between date '2026-12-01' and least(date '2026-12-31', (now() at time zone 'Asia/Jerusalem')::date + 1)
     and (now() at time zone 'Asia/Jerusalem')::date <= date '2026-12-31'
$$;

-- A report must point at a photo that was really uploaded
create or replace function public.photo_exists(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects where bucket_id = 'photos' and name = p)
$$;
revoke all on function public.photo_exists(text) from public;
grant execute on function public.photo_exists(text) to anon, authenticated;

alter table public.reports enable row level security;

drop policy if exists "anyone can read reports" on public.reports;
create policy "anyone can read reports" on public.reports
  for select to anon, authenticated using (true);

drop policy if exists "anyone can submit a complete report" on public.reports;
create policy "anyone can submit a complete report" on public.reports
  for insert to anon, authenticated
  with check (
    public.collection_open(seen_date)
    and photo_path = 'reports/' || id::text || '/product.jpg'
    and public.photo_exists(photo_path)
    and (receipt_path is null or (receipt_path = 'reports/' || id::text || '/receipt.jpg' and public.photo_exists(receipt_path)))
  );
-- no update / delete policies: only the team (service role / dashboard) can edit or remove

grant select, insert on public.reports to anon, authenticated;
revoke update, delete on public.reports from anon, authenticated;

-- Photo storage: public read via URL, anonymous upload only into reports/<uuid>/(product|receipt).jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 3145728, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

drop policy if exists "anon upload report photos" on storage.objects;
create policy "anon upload report photos" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'photos'
    and name ~ '^reports/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(product|receipt)\.jpg$'
  );
