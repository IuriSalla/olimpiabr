-- ============================================================================
-- Olímpia BR — Seed dos 3 Usuários Base do Painel Admin (Mesmo Nível de Acesso)
-- ============================================================================
-- Execute após aplicar `supabase/schema.sql`.

insert into public.players (nickname, role, trophies, account_power_pct, active)
values
  ('IuriSalla', 'lider', 2480, 485, true),
  ('Admin_02',  'lider', 2310, 460, true),
  ('Admin_03',  'lider', 2190, 435, true)
on conflict (nickname) do update
  set role   = excluded.role,
      active = true;

-- Depois que cada admin criar conta em Authentication -> Users, vincule o auth_user_id:
-- update public.players
-- set auth_user_id = (select id from auth.users where email = 'admin1@exemplo.com')
-- where nickname = 'IuriSalla';
