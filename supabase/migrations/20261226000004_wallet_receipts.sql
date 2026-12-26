-- Pascal Wallet: photos of receipts and invoices, each one joined to its movement (ADR-084). The file lives in the
-- private bucket «receipts», in the person's folder; only the person and the worker can open it.
create table wallet_receipts (
  id          uuid primary key,
  user_id     uuid not null references users(id) on delete cascade,
  tx_id       uuid not null unique references wallet_transactions(id) on delete cascade,
  file_path   text not null,
  mime        text not null,
  -- To recognize the same photo, or the same electronic invoice, sent again.
  sha256      text not null,
  cufe        text,
  merchant    text,
  nit         text,
  number      text,
  issued_on   date,
  amount      bigint not null check (amount > 0),
  -- What was read, to create the movement later («Es otro gasto»).
  reading     jsonb not null,
  created_at  timestamptz not null default now()
);
create index wallet_receipts_sha on wallet_receipts (user_id, sha256);
create index wallet_receipts_cufe on wallet_receipts (user_id, cufe) where cufe is not null;

alter table wallet_receipts enable row level security;
revoke all on wallet_receipts from anon;
create policy own_all on wallet_receipts for all to authenticated
  using (user_id = portal_self_id())
  with check (user_id = portal_self_id()
              and exists (select 1 from wallet_transactions t where t.id = tx_id and t.user_id = portal_self_id()));
grant select, delete on wallet_receipts to authenticated;
revoke insert, update on wallet_receipts from authenticated;
grant select, insert, update, delete on wallet_receipts to service_role;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
    on conflict (id) do nothing;
    execute $p$create policy wallet_receipts_read on storage.objects for select to authenticated
      using (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.portal_self_id()::text)$p$;
    execute $p$create policy wallet_receipts_delete on storage.objects for delete to authenticated
      using (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.portal_self_id()::text)$p$;
  else
    raise notice 'storage schema not available: bucket receipts skipped';
  end if;
end $$;
