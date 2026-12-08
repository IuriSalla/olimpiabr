/**
 * Base inicial limpa do clube Olímpia BR — Plants on Fire.
 *
 * - Catálogo completo com 79 cartas em português (`INITIAL_CARD_CATALOG`)
 * - Lista enxuta de contas: apenas os 3 admins base (mesmo acesso) + 1 jogador de teste
 * - Decks, vínculos, votos e pontuações limpos (prontos para cadastro real)
 * - 1 semana ativa (terça a terça) com os 3 chefes fixos e modificadores em português
 */

import { INITIAL_CARD_CATALOG } from "./cardsCatalog.js";

function getCurrentCycleStartMs() {
  const now = new Date();
  const day = now.getDay();
  const daysSinceTuesday = (day + 5) % 7;
  const start = new Date(now);
  start.setDate(now.getDate() - daysSinceTuesday);
  start.setHours(9, 0, 0, 0);
  if (start.getTime() > now.getTime()) {
    start.setDate(start.getDate() - 7);
  }
  return start.getTime();
}

function isoOffsetDays(baseMs, days) {
  return new Date(baseMs + days * 86400 * 1000).toISOString();
}

export function createSeedData() {
  const cycleStart = getCurrentCycleStartMs();
  const fmtDM = (iso) => {
    const d = new Date(iso);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  // Lista enxuta: 3 admins base com acesso igual + 1 jogador base para testes
  const players = [
    { id: "pl_01", nickname: "IuriSalla", role: "lider", trophies: 2000, account_power_pct: 400, active: true, created_at: isoOffsetDays(cycleStart, -30) },
    { id: "pl_02", nickname: "Admin_02", role: "lider", trophies: 1800, account_power_pct: 380, active: true, created_at: isoOffsetDays(cycleStart, -30) },
    { id: "pl_03", nickname: "Admin_03", role: "lider", trophies: 1700, account_power_pct: 360, active: true, created_at: isoOffsetDays(cycleStart, -30) },
    { id: "pl_04", nickname: "Jogador_01", role: "membro", trophies: 800, account_power_pct: 250, active: true, created_at: isoOffsetDays(cycleStart, -10) },
  ];

  const weekStart = isoOffsetDays(cycleStart, 0);
  const weekEnd = isoOffsetDays(cycleStart, 7);

  const weeks = [
    {
      id: "wk_atual",
      label: `Semana ${fmtDM(weekStart)}–${fmtDM(weekEnd)}`,
      start_at: weekStart,
      end_at: weekEnd,
      status: "active",
      min_points_k: 150,
    },
  ];

  // 3 chefes fixos da semana atual em português
  const bosses = [
    {
      id: "bs_01",
      week_id: "wk_atual",
      boss_key: "capn_beetlejuice",
      modifier_name: "Conversão Temporal",
      modifier_text: "Ao preparar, toda planta cria 1 clone temporário.",
      how_to_win:
        "Deixe casas vazias para os clones temporários entrarem. Quebre sempre o escudo do chefe sem perder vida do Capitão.",
      order: 1,
    },
    {
      id: "bs_02",
      week_id: "wk_atual",
      boss_key: "queen_wasp",
      modifier_name: "Força dos Fracos",
      modifier_text:
        "Ao preparar, toda planta ganha +40% de ATQ; no início da rodada, a planta de maior ATQ perde 80% de ATQ.",
      how_to_win:
        "Distribua o dano entre 3 ou 4 plantas em vez de concentrar tudo em uma única carta. Contas mais fracas podem usar o truque da onda 9.",
      order: 2,
    },
    {
      id: "bs_03",
      week_id: "wk_atual",
      boss_key: "golden_beetle",
      modifier_name: "Campo de Escudo",
      modifier_text:
        "Cada casa vazia dá +10% de ATQ e +15% de velocidade de ataque; com mais de 3 plantas, cada extra dá +3 de escudo ao inimigo.",
      how_to_win:
        "Mantenha no máximo 3 plantas em campo para aproveitar o bônus das casas vazias sem gerar escudo extra no chefe.",
      order: 3,
    },
  ];

  return {
    version: 4,
    club_settings: {
      club_name: "Olímpia BR",
      game: "Plants on Fire",
      tag: "#OLIMPIABR",
      member_limit: 50,
      attempts_per_boss: 3,
      default_min_week_points_k: 150,
      ranking_rule_note: "Soma da melhor pontuação aprovada de cada membro nos 3 chefes da semana.",
    },
    card_catalog: INITIAL_CARD_CATALOG,
    players,
    player_cards: [],
    weeks,
    bosses,
    decks: [],
    boss_decks: [],
    score_entries: [],
    deck_votes: [],
  };
}
