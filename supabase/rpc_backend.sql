-- ============================================================================
-- Olímpia BR — RPCs Seguros do Backend Supabase (Admin com sessão por token + Jogadores)
-- ============================================================================
-- Permite que o site 100% estático (GitHub Pages) salve todas as alterações
-- diretamente no PostgreSQL do Supabase usando apenas a Publishable Key,
-- mantendo as tabelas protegidas por RLS (nenhuma escrita direta anônima).

create extension if not exists "pgcrypto";

-- 1. Sessões administrativas com expiração (sem leitura pública via RLS)
create table if not exists public.admin_sessions (
  token text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

alter table public.admin_sessions enable row level security;

-- Helper: valida token administrativo ativo
create or replace function public.assert_admin_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.admin_sessions where expires_at <= now();

  if p_token is null or not exists (
    select 1 from public.admin_sessions
    where token = p_token and expires_at > now()
  ) then
    raise exception 'Sessão administrativa inválida ou expirada. Faça login novamente como Admin.';
  end if;
end;
$$;

-- 2. Autenticação Admin (gera token criptográfico válido por 24h)
create or replace function public.admin_login(input_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ok boolean;
  v_token text;
begin
  delete from public.admin_sessions where expires_at <= now();

  select exists (
    select 1
    from public.admin_credentials
    where id = 1
      and password_hash = crypt(coalesce(input_password, ''), password_hash)
  ) into v_ok;

  if not v_ok then
    return jsonb_build_object('ok', false);
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.admin_sessions (token, expires_at)
  values (v_token, now() + interval '24 hours');

  return jsonb_build_object('ok', true, 'token', v_token);
end;
$$;

create or replace function public.admin_logout(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.admin_sessions where token = p_token;
end;
$$;

create or replace function public.admin_check_session(p_token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_sessions
    where token = p_token and expires_at > now()
  );
$$;

create or replace function public.admin_set_password(p_token text, new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(new_password, ''))) < 4 then
    raise exception 'A senha precisa ter pelo menos 4 caracteres.';
  end if;

  insert into public.admin_credentials (id, password_hash, updated_at)
  values (1, crypt(trim(new_password), gen_salt('bf')), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();
end;
$$;

-- 3. Configurações do Clube (3 Metas Gerais + Feature Flags + regras)
create or replace function public.admin_update_club_settings(
  p_token text,
  p_member_limit int,
  p_attempts_per_boss int,
  p_goal_1_k numeric,
  p_goal_2_k numeric,
  p_goal_3_k numeric,
  p_ranking_rule_note text,
  p_enable_player_auth boolean default null,
  p_enable_ranking boolean default null,
  p_enable_scores boolean default null,
  p_enable_phase_videos boolean default null,
  p_enable_phase_videos_supabase boolean default null,
  p_enable_phase_videos_youtube boolean default null
)
returns public.club_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.club_settings;
  v_sup boolean;
  v_yt boolean;
begin
  perform public.assert_admin_token(p_token);
  if p_goal_1_k <= 0 or not (p_goal_1_k < p_goal_2_k and p_goal_2_k < p_goal_3_k) then
    raise exception 'As metas gerais devem ser crescentes (Meta 1 < Meta 2 < Meta 3).';
  end if;

  select
    coalesce(p_enable_phase_videos_supabase, enable_phase_videos_supabase),
    coalesce(p_enable_phase_videos_youtube, enable_phase_videos_youtube)
  into v_sup, v_yt
  from public.club_settings
  where id = 1;

  update public.club_settings
  set member_limit = greatest(1, coalesce(p_member_limit, 50)),
      attempts_per_boss = greatest(1, coalesce(p_attempts_per_boss, 3)),
      goal_1_k = p_goal_1_k,
      goal_2_k = p_goal_2_k,
      goal_3_k = p_goal_3_k,
      ranking_rule_note = coalesce(p_ranking_rule_note, ''),
      enable_player_auth = coalesce(p_enable_player_auth, enable_player_auth),
      enable_ranking = coalesce(p_enable_ranking, enable_ranking),
      enable_scores = coalesce(p_enable_scores, enable_scores),
      enable_phase_videos_supabase = v_sup,
      enable_phase_videos_youtube = v_yt,
      enable_phase_videos = coalesce(p_enable_phase_videos, (v_sup or v_yt))
  where id = 1
  returning * into v_row;

  return v_row;
end;
$$;

-- 4. Catálogo de Cartas (CRUD Admin — suporta Base64 e ./img/...)
create or replace function public.admin_upsert_card(
  p_token text,
  p_id text,
  p_name text,
  p_name_pt text,
  p_cost int,
  p_rarity text,
  p_tags text[],
  p_ability_text text,
  p_base_card_id text,
  p_variant text,
  p_image_url text
)
returns public.card_catalog
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id text;
  v_row public.card_catalog;
begin
  perform public.assert_admin_token(p_token);

  if length(trim(coalesce(p_name_pt, ''))) = 0 then
    raise exception 'O nome da carta é obrigatório.';
  end if;
  if p_cost not in (3, 5, 8) then
    raise exception 'O custo da carta deve ser 3, 5 ou 8.';
  end if;

  v_id := coalesce(nullif(trim(p_id), ''), 'c' || p_cost || '_' || substr(encode(gen_random_bytes(6), 'hex'), 1, 10));

  insert into public.card_catalog (
    id, name, name_pt, cost, rarity, tags, ability_text, base_card_id, variant, image_url
  )
  values (
    v_id,
    coalesce(nullif(trim(p_name), ''), trim(p_name_pt)),
    trim(p_name_pt),
    p_cost,
    case when p_rarity in ('R', 'E', 'L') then p_rarity else 'E' end,
    coalesce(p_tags, array['dano']::text[]),
    coalesce(trim(p_ability_text), ''),
    case when p_variant in ('I', 'II', 'III') then nullif(trim(p_base_card_id), '') else null end,
    case when p_variant in ('I', 'II', 'III') then p_variant else null end,
    nullif(trim(coalesce(p_image_url, '')), '')
  )
  on conflict (id) do update set
    name = excluded.name,
    name_pt = excluded.name_pt,
    cost = excluded.cost,
    rarity = excluded.rarity,
    tags = excluded.tags,
    ability_text = excluded.ability_text,
    base_card_id = excluded.base_card_id,
    variant = excluded.variant,
    image_url = excluded.image_url
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_delete_card(p_token text, p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);

  if exists (
    select 1 from public.decks
    where p_id = any(cards_cost3) or p_id = any(cards_cost5) or p_id = any(cards_cost8)
  ) then
    raise exception 'Esta carta está em uso em um ou mais decks. Edite os decks antes de removê-la.';
  end if;

  delete from public.card_catalog where id = p_id;
  return true;
end;
$$;

-- 5. Catálogo de Capitães (CRUD Admin com adereços/emblemas próprios)
create or replace function public.admin_upsert_captain(
  p_token text,
  p_id text,
  p_name text,
  p_name_pt text,
  p_rarity text,
  p_ability_text text,
  p_image_url text,
  p_emblems jsonb default '[]'::jsonb
)
returns public.captains
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id text;
  v_row public.captains;
  v_emblems jsonb;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_name_pt, ''))) = 0 then
    raise exception 'O nome do capitão é obrigatório.';
  end if;

  v_id := coalesce(nullif(trim(p_id), ''), 'cap_' || substr(encode(gen_random_bytes(6), 'hex'), 1, 10));
  v_emblems := case when p_emblems is not null and jsonb_typeof(p_emblems) = 'array' then p_emblems else '[]'::jsonb end;

  insert into public.captains (id, name, name_pt, rarity, ability_text, image_url, emblems)
  values (
    v_id,
    coalesce(nullif(trim(p_name), ''), trim(p_name_pt)),
    trim(p_name_pt),
    case when p_rarity in ('R', 'E', 'L') then p_rarity else 'L' end,
    coalesce(trim(p_ability_text), ''),
    nullif(trim(coalesce(p_image_url, '')), ''),
    v_emblems
  )
  on conflict (id) do update set
    name = excluded.name,
    name_pt = excluded.name_pt,
    rarity = excluded.rarity,
    ability_text = excluded.ability_text,
    image_url = excluded.image_url,
    emblems = excluded.emblems
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_delete_captain(p_token text, p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.captains where id = p_id;
  return true;
end;
$$;

-- 6. Jogadores (CRUD Admin com e-mail opcional + reset de e-mail)
create or replace function public.admin_upsert_player(
  p_token text,
  p_id uuid,
  p_nickname text,
  p_role text,
  p_trophies int,
  p_account_power_pct int,
  p_active boolean,
  p_email text default null
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.players;
  v_clean_email text;
  v_old_email text;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_nickname, ''))) = 0 then
    raise exception 'O apelido do jogador é obrigatório.';
  end if;

  v_clean_email := nullif(lower(trim(coalesce(p_email, ''))), '');

  if p_id is not null then
    select email into v_old_email from public.players where id = p_id;
    update public.players
    set nickname = trim(p_nickname),
        role = case when p_role in ('lider', 'co_lider', 'membro') then p_role else role end,
        trophies = greatest(0, coalesce(p_trophies, trophies)),
        account_power_pct = greatest(100, coalesce(p_account_power_pct, account_power_pct)),
        active = coalesce(p_active, active),
        email = v_clean_email,
        auth_user_id = case when coalesce(v_old_email, '') is distinct from coalesce(v_clean_email, '') then null else auth_user_id end
    where id = p_id
    returning * into v_row;
  else
    insert into public.players (nickname, email, role, trophies, account_power_pct, active)
    values (
      trim(p_nickname),
      v_clean_email,
      case when p_role in ('lider', 'co_lider', 'membro') then p_role else 'membro' end,
      greatest(0, coalesce(p_trophies, 0)),
      greatest(100, coalesce(p_account_power_pct, 200)),
      coalesce(p_active, true)
    )
    returning * into v_row;
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_reset_player_email(
  p_token text,
  p_id uuid
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.players;
begin
  perform public.assert_admin_token(p_token);
  update public.players
  set email = null,
      auth_user_id = null
  where id = p_id
  returning * into v_row;
  return v_row;
end;
$$;

-- Vincula o e-mail verificado via OTP (Supabase Auth) ao perfil do jogador
create or replace function public.claim_player_email(p_player_id uuid)
returns public.players
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid;
  v_auth_email text;
  v_player public.players;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Sessão de autenticação inválida. Valide o código enviado ao seu e-mail.';
  end if;

  select lower(trim(email)) into v_auth_email from auth.users where id = v_uid;
  if v_auth_email is null then
    raise exception 'E-mail não encontrado na sessão autenticada.';
  end if;

  select * into v_player
  from public.players
  where id = p_player_id and active = true and role = 'membro';

  if v_player.id is null then
    raise exception 'Perfil de jogador não encontrado ou inativo.';
  end if;

  if v_player.email is not null and lower(trim(v_player.email)) <> v_auth_email then
    raise exception 'Este perfil já está vinculado a outro e-mail. Peça ao Admin para resetar o e-mail se necessário.';
  end if;

  if exists (
    select 1 from public.players
    where id <> p_player_id
      and (lower(trim(coalesce(email, ''))) = v_auth_email or auth_user_id = v_uid)
  ) then
    raise exception 'Este e-mail já está vinculado a outro jogador do clube.';
  end if;

  update public.players
  set email = v_auth_email,
      auth_user_id = v_uid
  where id = p_player_id
  returning * into v_player;

  return v_player;
end;
$$;

-- 6b. Autenticação de Jogador por Senha (1º acesso define senha; Admin pode limpar)
create or replace function public.player_set_first_password(
  p_player_id uuid,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_player public.players;
begin
  if length(trim(coalesce(p_password, ''))) < 4 then
    raise exception 'A senha precisa ter pelo menos 4 caracteres.';
  end if;

  select * into v_player
  from public.players
  where id = p_player_id and active = true and role = 'membro';

  if v_player.id is null then
    raise exception 'Perfil de jogador não encontrado ou inativo.';
  end if;

  if v_player.has_password then
    raise exception 'Este jogador já possui senha cadastrada. Informe sua senha ou peça ao Admin para limpar.';
  end if;

  insert into public.player_credentials (player_id, password_hash, updated_at)
  values (p_player_id, crypt(trim(p_password), gen_salt('bf')), now())
  on conflict (player_id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  update public.players
  set has_password = true
  where id = p_player_id;

  return jsonb_build_object('ok', true, 'player_id', p_player_id);
end;
$$;

create or replace function public.player_login_password(
  p_player_id uuid,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ok boolean;
begin
  select exists (
    select 1
    from public.player_credentials pc
    join public.players p on p.id = pc.player_id
    where pc.player_id = p_player_id
      and p.active = true
      and p.role = 'membro'
      and pc.password_hash = crypt(coalesce(p_password, ''), pc.password_hash)
  ) into v_ok;

  return jsonb_build_object('ok', coalesce(v_ok, false));
end;
$$;

create or replace function public.admin_reset_player_password(
  p_token text,
  p_id uuid
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.players;
begin
  perform public.assert_admin_token(p_token);
  delete from public.player_credentials where player_id = p_id;
  update public.players
  set has_password = false
  where id = p_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_toggle_player_active(
  p_token text,
  p_id uuid,
  p_active boolean
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.players;
begin
  perform public.assert_admin_token(p_token);
  update public.players set active = p_active where id = p_id returning * into v_row;
  return v_row;
end;
$$;

-- 7. Catálogo de Chefes, Semanas & Chefes da Semana (CRUD Admin)
create or replace function public.admin_upsert_boss_catalog(
  p_token text,
  p_boss_key text,
  p_name text,
  p_emblem text default '👹',
  p_default_how_to_win text default ''
)
returns public.boss_catalog
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text;
  v_row public.boss_catalog;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'O nome do chefe é obrigatório.';
  end if;

  v_key := nullif(trim(coalesce(p_boss_key, '')), '');
  if v_key is null then
    v_key := 'boss_' || regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '_', 'g');
    v_key := trim(both '_' from v_key);
    if length(v_key) < 6 then
      v_key := 'boss_' || substr(encode(gen_random_bytes(4), 'hex'), 1, 8);
    end if;
    if exists (select 1 from public.boss_catalog where boss_key = v_key) then
      v_key := v_key || '_' || substr(encode(gen_random_bytes(2), 'hex'), 1, 4);
    end if;
  end if;

  insert into public.boss_catalog (boss_key, name, emblem, default_how_to_win)
  values (
    v_key,
    trim(p_name),
    coalesce(nullif(trim(p_emblem), ''), '👹'),
    coalesce(trim(p_default_how_to_win), '')
  )
  on conflict (boss_key) do update set
    name = excluded.name,
    emblem = excluded.emblem,
    default_how_to_win = excluded.default_how_to_win
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_delete_boss_catalog(
  p_token text,
  p_boss_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);
  if exists (select 1 from public.bosses where boss_key = p_boss_key) then
    raise exception 'Este chefe está vinculado a uma ou mais semanas. Troque o chefe nessas semanas antes de removê-lo.';
  end if;
  delete from public.boss_catalog where boss_key = p_boss_key;
  return true;
end;
$$;

create or replace function public.admin_upsert_week(
  p_token text,
  p_id uuid,
  p_label text,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_status text,
  p_min_points_k numeric,
  p_boss_keys text[] default null
)
returns public.weeks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.weeks;
  v_k1 text;
  v_k2 text;
  v_k3 text;
  v_how1 text;
  v_how2 text;
  v_how3 text;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_label, ''))) = 0 then
    raise exception 'O nome da semana é obrigatório.';
  end if;

  v_k1 := coalesce(nullif(trim(p_boss_keys[1]), ''), 'capn_beetlejuice');
  v_k2 := coalesce(nullif(trim(p_boss_keys[2]), ''), 'queen_wasp');
  v_k3 := coalesce(nullif(trim(p_boss_keys[3]), ''), 'golden_beetle');

  if p_id is not null then
    update public.weeks
    set label = trim(p_label),
        start_at = p_start_at,
        end_at = p_end_at,
        status = case when p_status in ('upcoming', 'active', 'finished') then p_status else status end,
        min_points_k = greatest(0, coalesce(p_min_points_k, min_points_k))
    where id = p_id
    returning * into v_row;

    if p_boss_keys is not null and array_length(p_boss_keys, 1) >= 3 then
      update public.bosses set boss_key = v_k1 where week_id = p_id and "order" = 1;
      update public.bosses set boss_key = v_k2 where week_id = p_id and "order" = 2;
      update public.bosses set boss_key = v_k3 where week_id = p_id and "order" = 3;
    end if;
  else
    insert into public.weeks (label, start_at, end_at, status, min_points_k)
    values (
      trim(p_label),
      p_start_at,
      p_end_at,
      case when p_status in ('upcoming', 'active', 'finished') then p_status else 'upcoming' end,
      greatest(0, coalesce(p_min_points_k, 100))
    )
    returning * into v_row;

    select coalesce(nullif(default_how_to_win, ''), 'Quebre o escudo do chefe e proteja a vida do Capitão.') into v_how1 from public.boss_catalog where boss_key = v_k1;
    select coalesce(nullif(default_how_to_win, ''), 'Quebre o escudo do chefe e proteja a vida do Capitão.') into v_how2 from public.boss_catalog where boss_key = v_k2;
    select coalesce(nullif(default_how_to_win, ''), 'Quebre o escudo do chefe e proteja a vida do Capitão.') into v_how3 from public.boss_catalog where boss_key = v_k3;

    insert into public.bosses (week_id, boss_key, modifier_name, modifier_text, how_to_win, "order")
    values
      (v_row.id, v_k1, 'Modificador a definir', 'Descreva a regra semanal deste chefe.', coalesce(v_how1, ''), 1),
      (v_row.id, v_k2, 'Modificador a definir', 'Descreva a regra semanal deste chefe.', coalesce(v_how2, ''), 2),
      (v_row.id, v_k3, 'Modificador a definir', 'Descreva a regra semanal deste chefe.', coalesce(v_how3, ''), 3);
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_delete_week(p_token text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.weeks where id = p_id;
  return true;
end;
$$;

create or replace function public.admin_upsert_boss(
  p_token text,
  p_id uuid,
  p_modifier_name text,
  p_modifier_text text,
  p_how_to_win text,
  p_boss_key text default null
)
returns public.bosses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.bosses;
begin
  perform public.assert_admin_token(p_token);
  update public.bosses
  set boss_key = coalesce(nullif(trim(p_boss_key), ''), boss_key),
      modifier_name = trim(coalesce(p_modifier_name, '')),
      modifier_text = trim(coalesce(p_modifier_text, '')),
      how_to_win = trim(coalesce(p_how_to_win, ''))
  where id = p_id
  returning * into v_row;
  return v_row;
end;
$$;

-- 8. Decks & Vínculos (CRUD Admin — com Capitão, 2 Emblemas e Carta de Empréstimo opcionais)
create or replace function public.admin_upsert_deck(
  p_token text,
  p_id uuid,
  p_name text,
  p_tier text,
  p_cards_cost3 text[],
  p_cards_cost5 text[],
  p_cards_cost8 text[],
  p_strategy text,
  p_how_to_play text,
  p_difficulty text,
  p_source_note text,
  p_author text,
  p_captain_id text default null,
  p_emblem_1 text default null,
  p_emblem_2 text default null,
  p_loan_card_id text default null
)
returns public.decks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.decks;
  v_captain_id text;
  v_loan_card_id text;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'O nome do deck é obrigatório.';
  end if;

  v_captain_id := nullif(trim(coalesce(p_captain_id, '')), '');
  v_loan_card_id := nullif(trim(coalesce(p_loan_card_id, '')), '');

  if p_id is not null then
    update public.decks
    set name = trim(p_name),
        tier = coalesce(p_tier, 'intermediario'),
        cards_cost3 = p_cards_cost3,
        cards_cost5 = p_cards_cost5,
        cards_cost8 = p_cards_cost8,
        captain_id = v_captain_id,
        emblem_1 = nullif(trim(coalesce(p_emblem_1, '')), ''),
        emblem_2 = nullif(trim(coalesce(p_emblem_2, '')), ''),
        loan_card_id = v_loan_card_id,
        strategy = coalesce(trim(p_strategy), ''),
        how_to_play = coalesce(trim(p_how_to_play), ''),
        difficulty = coalesce(p_difficulty, 'medio'),
        source_note = coalesce(trim(p_source_note), ''),
        author = coalesce(trim(p_author), '')
    where id = p_id
    returning * into v_row;
  else
    insert into public.decks (
      name, tier, cards_cost3, cards_cost5, cards_cost8,
      captain_id, emblem_1, emblem_2, loan_card_id,
      strategy, how_to_play, difficulty, source_note, author
    )
    values (
      trim(p_name),
      coalesce(p_tier, 'intermediario'),
      p_cards_cost3,
      p_cards_cost5,
      p_cards_cost8,
      v_captain_id,
      nullif(trim(coalesce(p_emblem_1, '')), ''),
      nullif(trim(coalesce(p_emblem_2, '')), ''),
      v_loan_card_id,
      coalesce(trim(p_strategy), ''),
      coalesce(trim(p_how_to_play), ''),
      coalesce(p_difficulty, 'medio'),
      coalesce(trim(p_source_note), ''),
      coalesce(trim(p_author), '')
    )
    returning * into v_row;
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_delete_deck(p_token text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.decks where id = p_id;
  return true;
end;
$$;

create or replace function public.admin_set_boss_decks(
  p_token text,
  p_boss_id uuid,
  p_deck_ids uuid[]
)
returns setof public.boss_decks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idx int;
begin
  perform public.assert_admin_token(p_token);
  delete from public.boss_decks where boss_id = p_boss_id;

  if p_deck_ids is not null and array_length(p_deck_ids, 1) > 0 then
    for v_idx in 1..array_length(p_deck_ids, 1) loop
      insert into public.boss_decks (boss_id, deck_id, priority)
      values (p_boss_id, p_deck_ids[v_idx], v_idx);
    end loop;
  end if;

  return query select * from public.boss_decks where boss_id = p_boss_id order by priority asc;
end;
$$;

-- 8b. Sugestões de Decks de Jogadores + Aprovação pelo Admin (publica direto no Chefe)
create or replace function public.player_submit_deck_suggestion(
  p_boss_id uuid,
  p_name text,
  p_tier text,
  p_difficulty text,
  p_cards_cost3 text[],
  p_cards_cost5 text[],
  p_cards_cost8 text[],
  p_strategy text,
  p_how_to_play text,
  p_author text,
  p_source_note text,
  p_captain_id text default null,
  p_emblem_1 text default null,
  p_emblem_2 text default null,
  p_loan_card_id text default null
)
returns public.deck_suggestions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.deck_suggestions;
begin
  if p_boss_id is not null and not exists (select 1 from public.bosses where id = p_boss_id) then
    raise exception 'Chefe da semana não encontrado.';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'O nome do deck sugerido é obrigatório.';
  end if;
  if cardinality(p_cards_cost3) <> 3 or cardinality(p_cards_cost5) <> 3 or cardinality(p_cards_cost8) <> 3 then
    raise exception 'O deck precisa ter exatamente 3 cartas de custo 3, 3 de custo 5 e 3 de custo 8.';
  end if;

  insert into public.deck_suggestions (
    boss_id, name, tier, difficulty, cards_cost3, cards_cost5, cards_cost8,
    captain_id, emblem_1, emblem_2, loan_card_id,
    strategy, how_to_play, author, source_note, status
  )
  values (
    p_boss_id,
    trim(p_name),
    case when p_tier in ('iniciante', 'intermediario', 'avancado') then p_tier else 'intermediario' end,
    case when p_difficulty in ('facil', 'medio', 'dificil') then p_difficulty else 'medio' end,
    p_cards_cost3,
    p_cards_cost5,
    p_cards_cost8,
    nullif(trim(coalesce(p_captain_id, '')), ''),
    nullif(trim(coalesce(p_emblem_1, '')), ''),
    nullif(trim(coalesce(p_emblem_2, '')), ''),
    nullif(trim(coalesce(p_loan_card_id, '')), ''),
    coalesce(trim(p_strategy), ''),
    coalesce(trim(p_how_to_play), ''),
    coalesce(nullif(trim(p_author), ''), 'Jogador'),
    coalesce(trim(p_source_note), ''),
    'pending'
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_review_deck_suggestion(
  p_token text,
  p_suggestion_id uuid,
  p_status text
)
returns public.deck_suggestions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sug public.deck_suggestions;
  v_deck public.decks;
  v_next_priority int;
begin
  perform public.assert_admin_token(p_token);
  if p_status not in ('approved', 'rejected') then
    raise exception 'Situação inválida para sugestão de deck.';
  end if;

  select * into v_sug from public.deck_suggestions where id = p_suggestion_id;
  if v_sug.id is null then
    raise exception 'Sugestão de deck não encontrada.';
  end if;

  if p_status = 'approved' and v_sug.approved_deck_id is null then
    insert into public.decks (
      name, tier, cards_cost3, cards_cost5, cards_cost8,
      captain_id, emblem_1, emblem_2, loan_card_id,
      strategy, how_to_play, difficulty, source_note, author
    )
    values (
      v_sug.name, v_sug.tier, v_sug.cards_cost3, v_sug.cards_cost5, v_sug.cards_cost8,
      v_sug.captain_id, v_sug.emblem_1, v_sug.emblem_2, v_sug.loan_card_id,
      v_sug.strategy, v_sug.how_to_play, v_sug.difficulty, v_sug.source_note, v_sug.author
    )
    returning * into v_deck;

    select coalesce(max(priority), 0) + 1 into v_next_priority
    from public.boss_decks
    where boss_id = v_sug.boss_id;

    insert into public.boss_decks (boss_id, deck_id, priority)
    values (v_sug.boss_id, v_deck.id, v_next_priority)
    on conflict (boss_id, deck_id) do nothing;

    update public.deck_suggestions
    set status = 'approved',
        approved_deck_id = v_deck.id
    where id = p_suggestion_id
    returning * into v_sug;
  else
    update public.deck_suggestions
    set status = p_status
    where id = p_suggestion_id
    returning * into v_sug;
  end if;

  return v_sug;
end;
$$;

create or replace function public.admin_delete_deck_suggestion(
  p_token text,
  p_suggestion_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.deck_suggestions where id = p_suggestion_id;
  return true;
end;
$$;

-- 8c. Vídeos das Fases (Upload Supabase Storage ou Link YouTube + Aprovação Admin)
create or replace function public.player_submit_boss_video(
  p_boss_id uuid,
  p_title text,
  p_source_type text,
  p_video_url text,
  p_deck_id uuid default null,
  p_author text default 'Jogador',
  p_points_k numeric default null,
  p_notes text default '',
  p_storage_path text default null,
  p_file_size_bytes bigint default null
)
returns public.boss_videos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sup_enabled boolean;
  v_yt_enabled boolean;
  v_row public.boss_videos;
begin
  select enable_phase_videos_supabase, enable_phase_videos_youtube
  into v_sup_enabled, v_yt_enabled
  from public.club_settings
  where id = 1;

  if p_source_type not in ('upload', 'youtube') then
    raise exception 'Tipo de vídeo inválido.';
  end if;
  if p_source_type = 'upload' and not coalesce(v_sup_enabled, false) then
    raise exception 'O envio de vídeos por upload no Supabase está desabilitado nas configurações.';
  end if;
  if p_source_type = 'youtube' and not coalesce(v_yt_enabled, false) then
    raise exception 'O envio de vídeos via YouTube está desabilitado nas configurações.';
  end if;

  if p_boss_id is not null and not exists (select 1 from public.bosses where id = p_boss_id) then
    raise exception 'Chefe da semana não encontrado.';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'O título do vídeo é obrigatório.';
  end if;
  if length(trim(coalesce(p_video_url, ''))) = 0 then
    raise exception 'A URL do vídeo é obrigatória.';
  end if;

  insert into public.boss_videos (
    boss_id, deck_id, title, author, points_k, notes,
    source_type, video_url, storage_path, file_size_bytes, status
  )
  values (
    p_boss_id,
    p_deck_id,
    trim(p_title),
    coalesce(nullif(trim(p_author), ''), 'Jogador'),
    case when p_points_k is not null and p_points_k >= 0 then p_points_k else null end,
    coalesce(trim(p_notes), ''),
    p_source_type,
    trim(p_video_url),
    nullif(trim(coalesce(p_storage_path, '')), ''),
    p_file_size_bytes,
    'pending'
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_review_boss_video(
  p_token text,
  p_video_id uuid,
  p_status text
)
returns public.boss_videos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.boss_videos;
  v_next_priority int;
begin
  perform public.assert_admin_token(p_token);
  if p_status not in ('approved', 'rejected') then
    raise exception 'Situação inválida para revisão de vídeo.';
  end if;

  update public.boss_videos
  set status = p_status
  where id = p_video_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Vídeo não encontrado.';
  end if;

  -- Ao aprovar, vincula automaticamente ao chefe sugerido (pode depois vincular a outros chefes também)
  if p_status = 'approved' and v_row.boss_id is not null then
    select coalesce(max(priority), 0) + 1 into v_next_priority
    from public.boss_video_links
    where boss_id = v_row.boss_id;

    insert into public.boss_video_links (boss_id, video_id, priority)
    values (v_row.boss_id, v_row.id, v_next_priority)
    on conflict (boss_id, video_id) do nothing;
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_update_boss_video(
  p_token text,
  p_video_id uuid,
  p_title text,
  p_deck_id uuid default null,
  p_author text default 'Jogador',
  p_points_k numeric default null,
  p_notes text default ''
)
returns public.boss_videos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.boss_videos;
begin
  perform public.assert_admin_token(p_token);
  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'O título do vídeo é obrigatório.';
  end if;

  update public.boss_videos
  set title = trim(p_title),
      deck_id = p_deck_id,
      author = coalesce(nullif(trim(p_author), ''), 'Jogador'),
      points_k = case when p_points_k is not null and p_points_k >= 0 then p_points_k else null end,
      notes = coalesce(trim(p_notes), '')
  where id = p_video_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Vídeo não encontrado.';
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_set_boss_video_links(
  p_token text,
  p_boss_id uuid,
  p_video_ids uuid[]
)
returns setof public.boss_video_links
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idx int;
begin
  perform public.assert_admin_token(p_token);
  delete from public.boss_video_links where boss_id = p_boss_id;

  if p_video_ids is not null and array_length(p_video_ids, 1) > 0 then
    for v_idx in 1..array_length(p_video_ids, 1) loop
      insert into public.boss_video_links (boss_id, video_id, priority)
      values (p_boss_id, p_video_ids[v_idx], v_idx)
      on conflict (boss_id, video_id) do nothing;
    end loop;
  end if;

  return query select * from public.boss_video_links where boss_id = p_boss_id order by priority asc;
end;
$$;

create or replace function public.admin_delete_boss_video(
  p_token text,
  p_video_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_storage_path text;
begin
  perform public.assert_admin_token(p_token);

  select storage_path into v_storage_path from public.boss_videos where id = p_video_id;
  delete from public.boss_videos where id = p_video_id;

  return v_storage_path;
end;
$$;

create or replace function public.admin_review_score(
  p_token text,
  p_entry_id uuid,
  p_status text,
  p_points_k numeric,
  p_reviewed_by uuid,
  p_note text
)
returns public.score_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.score_entries;
begin
  perform public.assert_admin_token(p_token);
  if p_status not in ('approved', 'rejected') then
    raise exception 'Situação de revisão inválida.';
  end if;

  update public.score_entries
  set status = p_status,
      points_k = coalesce(p_points_k, points_k),
      reviewed_by = p_reviewed_by,
      note = coalesce(p_note, note)
  where id = p_entry_id
  returning * into v_row;

  return v_row;
end;
$$;

-- 9. Ações do Jogador (enviar N vezes, editar lançamento existente, votar em deck)
create or replace function public.player_upsert_score(
  p_entry_id uuid,
  p_player_id uuid,
  p_boss_id uuid,
  p_points_k numeric,
  p_deck_id uuid,
  p_hp_lost_note text,
  p_note text,
  p_screenshot_url text
)
returns public.score_entries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.score_entries;
  v_player_auth_id uuid;
begin
  select auth_user_id into v_player_auth_id
  from public.players
  where id = p_player_id and active = true and role = 'membro';

  if not found then
    raise exception 'Perfil de jogador inválido ou inativo.';
  end if;
  if v_player_auth_id is not null and auth.uid() is distinct from v_player_auth_id then
    raise exception 'Sessão expirada ou sem permissão para alterar este jogador. Faça login novamente.';
  end if;
  if p_points_k is null or p_points_k < 0 then
    raise exception 'Pontuação inválida.';
  end if;

  -- Edição de um lançamento existente (corrige sem duplicar)
  if p_entry_id is not null then
    update public.score_entries
    set boss_id = p_boss_id,
        points_k = p_points_k,
        deck_id = p_deck_id,
        hp_lost_note = coalesce(trim(p_hp_lost_note), ''),
        note = coalesce(trim(p_note), ''),
        screenshot_url = nullif(trim(coalesce(p_screenshot_url, '')), ''),
        status = 'pending',
        reviewed_by = null,
        created_at = now()
    where id = p_entry_id and player_id = p_player_id
    returning * into v_row;

    if v_row.id is null then
      raise exception 'Lançamento não encontrado para este jogador.';
    end if;
    return v_row;
  end if;

  -- Novo envio (mantém histórico semanal; só a última aprovada conta no placar)
  insert into public.score_entries (
    player_id, boss_id, points_k, deck_id, hp_lost_note, note, screenshot_url, status
  )
  values (
    p_player_id,
    p_boss_id,
    p_points_k,
    p_deck_id,
    coalesce(trim(p_hp_lost_note), ''),
    coalesce(trim(p_note), ''),
    nullif(trim(coalesce(p_screenshot_url, '')), ''),
    'pending'
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.player_cast_vote(
  p_player_id uuid,
  p_boss_id uuid,
  p_deck_id uuid
)
returns public.deck_votes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.deck_votes;
  v_player_auth_id uuid;
begin
  select auth_user_id into v_player_auth_id
  from public.players
  where id = p_player_id and active = true and role = 'membro';

  if not found then
    raise exception 'Perfil de jogador inválido ou inativo.';
  end if;
  if v_player_auth_id is not null and auth.uid() is distinct from v_player_auth_id then
    raise exception 'Sessão expirada ou sem permissão para votar por este jogador. Faça login novamente.';
  end if;

  if not exists (
    select 1
    from public.bosses b
    join public.weeks w on w.id = b.week_id
    where b.id = p_boss_id and w.status = 'active'
  ) then
    raise exception 'A votação só está aberta enquanto a semana estiver ativa.';
  end if;

  insert into public.deck_votes (player_id, boss_id, deck_id, created_at)
  values (p_player_id, p_boss_id, p_deck_id, now())
  on conflict (player_id, boss_id) do update
    set deck_id = excluded.deck_id,
        created_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Permissões de execução para clientes com Publishable Key (anon / authenticated)
grant execute on function public.admin_login(text) to anon, authenticated;
grant execute on function public.admin_logout(text) to anon, authenticated;
grant execute on function public.admin_check_session(text) to anon, authenticated;
grant execute on function public.admin_set_password(text, text) to anon, authenticated;
grant execute on function public.admin_update_club_settings(text, int, int, numeric, numeric, numeric, text, boolean, boolean, boolean, boolean, boolean, boolean) to anon, authenticated;
grant execute on function public.admin_upsert_card(text, text, text, text, int, text, text[], text, text, text, text) to anon, authenticated;
grant execute on function public.admin_delete_card(text, text) to anon, authenticated;
grant execute on function public.admin_upsert_captain(text, text, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_captain(text, text) to anon, authenticated;
grant execute on function public.admin_upsert_player(text, uuid, text, text, int, int, boolean, text) to anon, authenticated;
grant execute on function public.admin_reset_player_email(text, uuid) to anon, authenticated;
grant execute on function public.claim_player_email(uuid) to authenticated;
grant execute on function public.player_set_first_password(uuid, text) to anon, authenticated;
grant execute on function public.player_login_password(uuid, text) to anon, authenticated;
grant execute on function public.admin_reset_player_password(text, uuid) to anon, authenticated;
grant execute on function public.admin_toggle_player_active(text, uuid, boolean) to anon, authenticated;
grant execute on function public.admin_upsert_boss_catalog(text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_delete_boss_catalog(text, text) to anon, authenticated;
grant execute on function public.admin_upsert_week(text, uuid, text, timestamptz, timestamptz, text, numeric, text[]) to anon, authenticated;
grant execute on function public.admin_delete_week(text, uuid) to anon, authenticated;
grant execute on function public.admin_upsert_boss(text, uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_upsert_deck(text, uuid, text, text, text[], text[], text[], text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_delete_deck(text, uuid) to anon, authenticated;
grant execute on function public.admin_set_boss_decks(text, uuid, uuid[]) to anon, authenticated;
grant execute on function public.player_submit_deck_suggestion(uuid, text, text, text, text[], text[], text[], text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_review_deck_suggestion(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_delete_deck_suggestion(text, uuid) to anon, authenticated;
grant execute on function public.player_submit_boss_video(uuid, text, text, text, uuid, text, numeric, text, text, bigint) to anon, authenticated;
grant execute on function public.admin_review_boss_video(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_update_boss_video(text, uuid, text, uuid, text, numeric, text) to anon, authenticated;
grant execute on function public.admin_set_boss_video_links(text, uuid, uuid[]) to anon, authenticated;
grant execute on function public.admin_delete_boss_video(text, uuid) to anon, authenticated;
grant execute on function public.admin_review_score(text, uuid, text, numeric, uuid, text) to anon, authenticated;
grant execute on function public.player_upsert_score(uuid, uuid, uuid, numeric, uuid, text, text, text) to anon, authenticated;
grant execute on function public.player_cast_vote(uuid, uuid, uuid) to anon, authenticated;
