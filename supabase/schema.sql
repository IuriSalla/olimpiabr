-- ============================================================================
-- Olímpia BR — Plants on Fire (Corrida de Pontos do Clube)
-- Schema PostgreSQL revisado + Políticas RLS para Supabase
-- ============================================================================
-- Observação: se você já executou a versão anterior (wars/phases), pode
-- remover as tabelas antigas antes ou rodar este script em um schema limpo.

create extension if not exists "pgcrypto";

-- 0. Credencial de acesso rápido do Admin (hash bcrypt protegido — sem leitura pública)
create table if not exists public.admin_credentials (
  id integer primary key default 1 check (id = 1),
  password_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_credentials enable row level security;

-- 1. Configurações do Clube (3 Metas Gerais + Feature Flags ajustáveis pela liderança)
create table if not exists public.club_settings (
  id integer primary key default 1 check (id = 1),
  club_name text not null default 'Olímpia BR',
  member_limit integer not null default 50 check (member_limit >= 1),
  attempts_per_boss integer not null default 3 check (attempts_per_boss >= 1),
  goal_1_k numeric(8,1) not null default 100 check (goal_1_k > 0),
  goal_2_k numeric(8,1) not null default 180 check (goal_2_k > goal_1_k),
  goal_3_k numeric(8,1) not null default 250 check (goal_3_k > goal_2_k),
  ranking_rule_note text not null default 'Soma da melhor pontuação aprovada de cada membro nos 3 chefes da semana.',
  enable_player_auth boolean not null default false,
  enable_ranking boolean not null default false,
  enable_scores boolean not null default false,
  enable_phase_videos boolean not null default false,
  enable_phase_videos_supabase boolean not null default false,
  enable_phase_videos_youtube boolean not null default false
);

insert into public.club_settings (id) values (1) on conflict (id) do nothing;

-- 2. Jogadores (com senha opcional no 1º acesso via player_credentials, Power % e troféus)
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  nickname text not null unique,
  email text unique,
  has_password boolean not null default false,
  role text not null default 'membro' check (role in ('lider', 'co_lider', 'membro')),
  trophies integer not null default 550 check (trophies >= 0),
  account_power_pct integer not null default 200 check (account_power_pct >= 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2b. Credenciais de senha dos jogadores (hash bcrypt protegido — sem leitura pública)
create table if not exists public.player_credentials (
  player_id uuid primary key references public.players(id) on delete cascade,
  password_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.player_credentials enable row level security;

-- 3. Catálogo oficial de cartas (79 cartas + suporte a variantes I/II/III)
create table if not exists public.card_catalog (
  id text primary key,
  name text not null,
  name_pt text not null,
  cost integer not null check (cost in (3, 5, 8)),
  rarity text not null check (rarity in ('R', 'E', 'L')),
  tags text[] not null default '{}',
  ability_text text not null default '',
  base_card_id text references public.card_catalog(id) on delete set null,
  variant text check (variant is null or variant in ('I', 'II', 'III')),
  image_url text
);

-- 3b. Catálogo de Capitães (mantido pelo Admin, com adereços/emblemas próprios)
create table if not exists public.captains (
  id text primary key,
  name text not null,
  name_pt text not null,
  rarity text not null default 'L' check (rarity in ('R', 'E', 'L')),
  ability_text text not null default '',
  image_url text,
  emblems jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Níveis das cartas-chave por jogador (opcional, níveis 7–12+)
create table if not exists public.player_cards (
  player_id uuid not null references public.players(id) on delete cascade,
  card_id text not null references public.card_catalog(id) on delete cascade,
  level integer not null default 7 check (level >= 1),
  primary key (player_id, card_id)
);

-- 5. Semanas da Corrida do Clube (terça a terça)
create table if not exists public.weeks (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'active', 'finished')),
  min_points_k numeric(8,1) not null default 150 check (min_points_k >= 0),
  created_at timestamptz not null default now(),
  check (end_at > start_at)
);

-- 5b. Catálogo de Chefes (reutilizável ao configurar as 3 fases de cada semana)
create table if not exists public.boss_catalog (
  boss_key text primary key,
  name text not null,
  emblem text not null default '👹',
  default_how_to_win text not null default '',
  created_at timestamptz not null default now()
);

insert into public.boss_catalog (boss_key, name, emblem, default_how_to_win)
values
  ('capn_beetlejuice', 'Capitão Besouro', '🪲', 'Quebre o escudo do chefe e proteja a vida do Capitão.'),
  ('queen_wasp',       'Rainha Vespa',    '🐝', 'Use controle de grupo e dano em área contra o enxame.'),
  ('golden_beetle',    'Besouro Dourado', '✨', 'Aproveite o pico de dano nas janelas de vulnerabilidade.')
on conflict (boss_key) do nothing;

-- 6. 3 Chefes por semana (Fase 1, 2 e 3) vinculados ao catálogo de chefes
create table if not exists public.bosses (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks(id) on delete cascade,
  boss_key text not null references public.boss_catalog(boss_key) on update cascade,
  modifier_name text not null,
  modifier_text text not null,
  how_to_win text not null default '',
  "order" integer not null check ("order" between 1 and 3),
  unique (week_id, "order")
);

-- 7. Decks 3–5–8 (exatamente 3 cartas de cada custo + Capitão, 2 Emblemas e Carta de Empréstimo)
create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text not null default 'intermediario' check (tier in ('iniciante', 'intermediario', 'avancado')),
  cards_cost3 text[] not null check (cardinality(cards_cost3) = 3),
  cards_cost5 text[] not null check (cardinality(cards_cost5) = 3),
  cards_cost8 text[] not null check (cardinality(cards_cost8) = 3),
  captain_id text references public.captains(id) on delete set null,
  emblem_1 text,
  emblem_2 text,
  loan_card_id text references public.card_catalog(id) on delete set null,
  strategy text not null default '',
  how_to_play text not null default '',
  difficulty text not null default 'medio' check (difficulty in ('facil', 'medio', 'dificil')),
  source_note text not null default '',
  author text not null default '',
  created_at timestamptz not null default now()
);

-- 8. Vínculo Deck <-> Chefe com prioridade
create table if not exists public.boss_decks (
  id uuid primary key default gen_random_uuid(),
  boss_id uuid not null references public.bosses(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  priority integer not null default 1 check (priority >= 1),
  unique (boss_id, deck_id)
);

-- 8b. Sugestões de Decks enviadas por jogadores (aguardam aprovação do Admin)
create table if not exists public.deck_suggestions (
  id uuid primary key default gen_random_uuid(),
  boss_id uuid not null references public.bosses(id) on delete cascade,
  name text not null,
  tier text not null default 'intermediario' check (tier in ('iniciante', 'intermediario', 'avancado')),
  difficulty text not null default 'medio' check (difficulty in ('facil', 'medio', 'dificil')),
  cards_cost3 text[] not null check (cardinality(cards_cost3) = 3),
  cards_cost5 text[] not null check (cardinality(cards_cost5) = 3),
  cards_cost8 text[] not null check (cardinality(cards_cost8) = 3),
  captain_id text references public.captains(id) on delete set null,
  emblem_1 text,
  emblem_2 text,
  loan_card_id text references public.card_catalog(id) on delete set null,
  strategy text not null default '',
  how_to_play text not null default '',
  author text not null default 'Jogador',
  source_note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approved_deck_id uuid references public.decks(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 8c. Biblioteca de Vídeos do Clube (vinculados ao Deck; reutilizáveis em vários chefes via boss_video_links)
create table if not exists public.boss_videos (
  id uuid primary key default gen_random_uuid(),
  boss_id uuid references public.bosses(id) on delete set null,
  deck_id uuid references public.decks(id) on delete set null,
  title text not null,
  author text not null default 'Jogador',
  points_k numeric(8,1) check (points_k is null or points_k >= 0),
  notes text not null default '',
  source_type text not null check (source_type in ('upload', 'youtube')),
  video_url text not null,
  storage_path text,
  file_size_bytes bigint,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- 8d. Vínculo Vídeo <-> Chefe com prioridade (permite reutilizar o mesmo vídeo em vários chefes)
create table if not exists public.boss_video_links (
  id uuid primary key default gen_random_uuid(),
  boss_id uuid not null references public.bosses(id) on delete cascade,
  video_id uuid not null references public.boss_videos(id) on delete cascade,
  priority integer not null default 1 check (priority >= 1),
  unique (boss_id, video_id)
);

-- 9. Lançamentos de pontuação (em K) por chefe
create table if not exists public.score_entries (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  boss_id uuid not null references public.bosses(id) on delete cascade,
  points_k numeric(8,1) not null check (points_k >= 0),
  deck_id uuid references public.decks(id) on delete set null,
  hp_lost_note text not null default '',
  note text not null default '',
  screenshot_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.players(id) on delete set null
);

-- 10. Votos de deck (1 voto por jogador por chefe)
create table if not exists public.deck_votes (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  boss_id uuid not null references public.bosses(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (player_id, boss_id)
);

-- Índices
create index if not exists idx_bosses_week_id on public.bosses(week_id);
create index if not exists idx_boss_decks_boss_id on public.boss_decks(boss_id);
create index if not exists idx_score_entries_player_boss on public.score_entries(player_id, boss_id);
create index if not exists idx_score_entries_status on public.score_entries(status);
create index if not exists idx_deck_votes_boss_id on public.deck_votes(boss_id);

-- ============================================================================
-- Funções auxiliares de segurança (RLS)
-- ============================================================================
create or replace function public.current_player_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.players where auth_user_id = auth.uid() and active = true limit 1;
$$;

create or replace function public.is_club_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.players
    where auth_user_id = auth.uid()
      and active = true
      and role in ('lider', 'co_lider')
  );
$$;

-- Valida a senha do Admin no servidor sem expor o hash para o navegador
create or replace function public.verify_admin_password(input_password text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.admin_credentials
    where id = 1
      and password_hash = crypt(coalesce(input_password, ''), password_hash)
  );
$$;

grant execute on function public.verify_admin_password(text) to anon, authenticated;

-- Permite ao Admin autenticado atualizar a senha armazenada em bcrypt
create or replace function public.set_admin_password(new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_club_admin() then
    raise exception 'Acesso negado: apenas administradores podem alterar a senha.';
  end if;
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

grant execute on function public.set_admin_password(text) to authenticated;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.club_settings enable row level security;
alter table public.players enable row level security;
alter table public.card_catalog enable row level security;
alter table public.captains enable row level security;
alter table public.player_cards enable row level security;
alter table public.weeks enable row level security;
alter table public.boss_catalog enable row level security;
alter table public.bosses enable row level security;
alter table public.decks enable row level security;
alter table public.boss_decks enable row level security;
alter table public.deck_suggestions enable row level security;
alter table public.boss_videos enable row level security;
alter table public.boss_video_links enable row level security;
alter table public.score_entries enable row level security;
alter table public.deck_votes enable row level security;

-- Leitura pública (ou restrinja a `to authenticated` para fechar o painel com login)
create policy "Leitura club_settings" on public.club_settings for select using (true);
create policy "Leitura players" on public.players for select using (true);
create policy "Leitura card_catalog" on public.card_catalog for select using (true);
create policy "Leitura captains" on public.captains for select using (true);
create policy "Leitura player_cards" on public.player_cards for select using (true);
create policy "Leitura weeks" on public.weeks for select using (true);
create policy "Leitura boss_catalog" on public.boss_catalog for select using (true);
create policy "Leitura bosses" on public.bosses for select using (true);
create policy "Leitura decks" on public.decks for select using (true);
create policy "Leitura boss_decks" on public.boss_decks for select using (true);
create policy "Leitura deck_suggestions" on public.deck_suggestions for select using (true);
create policy "Leitura boss_videos" on public.boss_videos for select using (true);
create policy "Leitura boss_video_links" on public.boss_video_links for select using (true);
create policy "Leitura score_entries" on public.score_entries for select using (true);
create policy "Leitura deck_votes" on public.deck_votes for select using (true);

-- Escrita administrativa (Líder / Co-líder)
create policy "Admins gerenciam club_settings" on public.club_settings for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam players" on public.players for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam card_catalog" on public.card_catalog for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam captains" on public.captains for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam weeks" on public.weeks for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam bosses" on public.bosses for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam decks" on public.decks for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());
create policy "Admins gerenciam boss_decks" on public.boss_decks for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());

-- Jogador gerencia suas próprias cartas-chave
create policy "Jogador gerencia proprias cartas" on public.player_cards for all to authenticated
  using (player_id = public.current_player_id() or public.is_club_admin())
  with check (player_id = public.current_player_id() or public.is_club_admin());

-- Pontuações: jogador envia apenas a própria como 'pending'; admins revisam tudo
create policy "Jogador envia propria pontuacao pendente"
  on public.score_entries for insert to authenticated
  with check (
    player_id = public.current_player_id()
    and status = 'pending'
    and reviewed_by is null
  );

create policy "Jogador edita propria pontuacao pendente"
  on public.score_entries for update to authenticated
  using (player_id = public.current_player_id() and status = 'pending')
  with check (player_id = public.current_player_id() and status = 'pending');

create policy "Admins revisam score_entries"
  on public.score_entries for all to authenticated
  using (public.is_club_admin()) with check (public.is_club_admin());

-- Votos de deck: 1 por jogador por chefe, editável apenas enquanto a semana estiver ativa
create policy "Jogador vota em semana ativa"
  on public.deck_votes for insert to authenticated
  with check (
    player_id = public.current_player_id()
    and exists (
      select 1
      from public.bosses b
      join public.weeks w on w.id = b.week_id
      where b.id = boss_id
        and w.status = 'active'
        and now() between w.start_at and w.end_at
    )
  );

create policy "Jogador altera proprio voto em semana ativa"
  on public.deck_votes for update to authenticated
  using (
    player_id = public.current_player_id()
    and exists (
      select 1
      from public.bosses b
      join public.weeks w on w.id = b.week_id
      where b.id = boss_id
        and w.status = 'active'
        and now() between w.start_at and w.end_at
    )
  )
  with check (
    player_id = public.current_player_id()
    and exists (
      select 1
      from public.bosses b
      join public.weeks w on w.id = b.week_id
      where b.id = boss_id
        and w.status = 'active'
        and now() between w.start_at and w.end_at
    )
  );
