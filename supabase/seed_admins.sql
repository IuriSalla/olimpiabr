-- ============================================================================
-- Olímpia BR — Seed do Admin único + Senha de Admin (hash bcrypt no banco)
-- ============================================================================
-- Mantém 1 administrador base (IuriSalla) e grava a senha inicial
-- 'olimpiabr-admin' protegida com hash bcrypt (pgcrypto).

delete from public.players
where nickname in ('Admin_02', 'Admin_03');

insert into public.players (nickname, role, trophies, account_power_pct, active)
values ('IuriSalla', 'lider', 2000, 400, true)
on conflict (nickname) do update
  set role   = 'lider',
      active = true;

insert into public.admin_credentials (id, password_hash, updated_at)
values (1, extensions.crypt('olimpiabr-admin', extensions.gen_salt('bf')), now())
on conflict (id) do update
  set password_hash = excluded.password_hash,
      updated_at    = now();

-- Para alterar a senha depois pelo SQL Editor:
-- update public.admin_credentials
-- set password_hash = extensions.crypt('sua-nova-senha', extensions.gen_salt('bf')), updated_at = now()
-- where id = 1;
