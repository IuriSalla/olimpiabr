-- ============================================================================
-- Olímpia BR — Seed dos 3 Usuários Base do Painel Admin (Mesmo Nível de Acesso)
-- ============================================================================
-- Execute este script no SQL Editor do Supabase após subir `supabase/schema.sql`.
-- Todos os 3 usuários abaixo recebem `role = 'lider'` (acesso administrativo total
-- equivalente nas políticas RLS definidas em `is_clan_admin()`).

insert into public.players (nickname, role, level, trophies, active)
values
  ('IuriSalla', 'lider', 48, 6840, true),
  ('Admin_02',  'lider', 46, 6520, true),
  ('Admin_03',  'lider', 45, 6390, true)
on conflict (nickname) do update
  set role   = excluded.role,
      active = true;

-- ============================================================================
-- COMO VINCULAR AO LOGIN REAL (Supabase Auth):
-- ============================================================================
-- Depois que cada um dos 3 admins criar conta no Supabase Auth (Authentication → Users),
-- vincule o `auth_user_id` correspondente rodando um UPDATE como o exemplo abaixo:
--
-- update public.players
-- set auth_user_id = (select id from auth.users where email = 'admin1@exemplo.com')
-- where nickname = 'IuriSalla';
--
-- update public.players
-- set auth_user_id = (select id from auth.users where email = 'admin2@exemplo.com')
-- where nickname = 'Admin_02';
--
-- update public.players
-- set auth_user_id = (select id from auth.users where email = 'admin3@exemplo.com')
-- where nickname = 'Admin_03';
