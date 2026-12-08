-- ============================================================================
-- Olímpia BR — Plants On Fire
-- Schema PostgreSQL + Políticas RLS prontas para o Supabase
-- ============================================================================
-- Execute este script no SQL Editor do projeto Supabase ("olimpiabr").

-- 1. Extensão para UUIDs
create extension if not exists "pgcrypto";

-- 2. Tabelas principais
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  nickname text not null unique,
  role text not null default 'membro' check (role in ('lider', 'co_lider', 'membro')),
  level integer not null default 1 check (level >= 1),
  trophies integer not null default 0 check (trophies >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.wars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'active', 'finished')),
  min_points_goal integer not null default 2500 check (min_points_goal >= 0),
  created_at timestamptz not null default now(),
  check (end_at > start_at)
);

create table if not exists public.phases (
  id uuid primary key default gen_random_uuid(),
  war_id uuid not null references public.wars(id) on delete cascade,
  name text not null,
  "order" integer not null check ("order" >= 1),
  start_at timestamptz not null,
  end_at timestamptz not null,
  objective text not null default '',
  check (end_at > start_at),
  unique (war_id, "order")
);

create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cards text[] not null default '{}',
  strategy text not null default '',
  notes text not null default '',
  difficulty text not null default 'medio' check (difficulty in ('facil', 'medio', 'dificil')),
  created_at timestamptz not null default now()
);

create table if not exists public.phase_decks (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid not null references public.phases(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  priority integer not null default 1 check (priority >= 1),
  unique (phase_id, deck_id)
);

create table if not exists public.score_entries (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  phase_id uuid not null references public.phases(id) on delete cascade,
  points integer not null check (points >= 0),
  note text not null default '',
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.players(id) on delete set null
);

create table if not exists public.deck_votes (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  phase_id uuid not null references public.phases(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (player_id, phase_id)
);

create table if not exists public.player_trophy_history (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  label text not null,
  trophies integer not null check (trophies >= 0),
  recorded_at timestamptz not null default now()
);

-- Índices úteis para performance das consultas da UI
create index if not exists idx_phases_war_id on public.phases(war_id);
create index if not exists idx_phase_decks_phase_id on public.phase_decks(phase_id);
create index if not exists idx_score_entries_player_phase on public.score_entries(player_id, phase_id);
create index if not exists idx_score_entries_status on public.score_entries(status);
create index if not exists idx_deck_votes_phase_id on public.deck_votes(phase_id);

-- ============================================================================
-- 3. Funções auxiliares de segurança (usadas nas políticas RLS)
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

create or replace function public.is_clan_admin()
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

-- ============================================================================
-- 4. Row Level Security (RLS)
-- ============================================================================
alter table public.players enable row level security;
alter table public.wars enable row level security;
alter table public.phases enable row level security;
alter table public.decks enable row level security;
alter table public.phase_decks enable row level security;
alter table public.score_entries enable row level security;
alter table public.deck_votes enable row level security;
alter table public.player_trophy_history enable row level security;

-- Leitura pública (ou restrinja a `to authenticated` caso queira o site fechado para login)
create policy "Leitura de players" on public.players for select using (true);
create policy "Leitura de wars" on public.wars for select using (true);
create policy "Leitura de phases" on public.phases for select using (true);
create policy "Leitura de decks" on public.decks for select using (true);
create policy "Leitura de phase_decks" on public.phase_decks for select using (true);
create policy "Leitura de score_entries" on public.score_entries for select using (true);
create policy "Leitura de deck_votes" on public.deck_votes for select using (true);
create policy "Leitura de player_trophy_history" on public.player_trophy_history for select using (true);

-- Escrita administrativa (apenas Líder e Co-líder)
create policy "Admins gerenciam players"
  on public.players for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

create policy "Admins gerenciam wars"
  on public.wars for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

create policy "Admins gerenciam phases"
  on public.phases for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

create policy "Admins gerenciam decks"
  on public.decks for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

create policy "Admins gerenciam phase_decks"
  on public.phase_decks for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

create policy "Admins gerenciam historico de trofeus"
  on public.player_trophy_history for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

-- Pontuações: jogador envia apenas a própria como 'pending'; admin aprova/edita/rejeita
create policy "Jogador envia propria pontuacao pendente"
  on public.score_entries for insert
  to authenticated
  with check (
    player_id = public.current_player_id()
    and status = 'pending'
    and reviewed_by is null
  );

create policy "Jogador edita propria pontuacao enquanto pendente"
  on public.score_entries for update
  to authenticated
  using (player_id = public.current_player_id() and status = 'pending')
  with check (player_id = public.current_player_id() and status = 'pending');

create policy "Admins revisam qualquer pontuacao"
  on public.score_entries for all
  to authenticated
  using (public.is_clan_admin())
  with check (public.is_clan_admin());

-- Votos de decks: jogador só cria/altera o próprio voto ENQUANTO a fase estiver ativa
create policy "Jogador vota em fase ativa"
  on public.deck_votes for insert
  to authenticated
  with check (
    player_id = public.current_player_id()
    and exists (
      select 1 from public.phases ph
      where ph.id = phase_id
        and now() between ph.start_at and ph.end_at
    )
  );

create policy "Jogador altera proprio voto em fase ativa"
  on public.deck_votes for update
  to authenticated
  using (
    player_id = public.current_player_id()
    and exists (
      select 1 from public.phases ph
      where ph.id = phase_id
        and now() between ph.start_at and ph.end_at
    )
  )
  with check (
    player_id = public.current_player_id()
    and exists (
      select 1 from public.phases ph
      where ph.id = phase_id
        and now() between ph.start_at and ph.end_at
    )
  );
