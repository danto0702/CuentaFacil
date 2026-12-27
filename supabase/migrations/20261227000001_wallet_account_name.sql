-- Pascal Wallet: names such as «Tarjeta de Crédito MasterCard Bancolombia» (41) fit (ADR-088).
alter table wallet_accounts drop constraint wallet_accounts_name_check;
alter table wallet_accounts add constraint wallet_accounts_name_check check (length(name) between 1 and 60);
