/**
 * Seed realista do clube Olímpia BR — Plants on Fire (Corrida de Pontos do Clube).
 *
 * Contém:
 * - Catálogo oficial de 79 cartas (`INITIAL_CARD_CATALOG`)
 * - 20 jogadores (3 admins base com acesso igual + 17 membros; 1 inativo)
 * - Níveis de cartas-chave (`player_cards`) para jogadores de exemplo
 * - 3 semanas (ciclo terça a terça), 3 chefes fixos por semana (9 chefes)
 * - 6 decks reais (2 por chefe) validados estritamente em 3+3+3 cartas do catálogo
 * - Pontuações em K (41K–135K por chefe; aprovadas, 5 pendentes e 1 rejeitada)
 * - Votos de deck (`unique(player_id, boss_id)`)
 */

import { INITIAL_CARD_CATALOG } from "./cardsCatalog.js";

/**
 * Calcula a última terça-feira às 09:00 (horário de virada semanal) para manter
 * a semana ativa sempre válida com contagem regressiva até a próxima terça.
 */
function getCurrentCycleStartMs() {
  const now = new Date();
  const day = now.getDay(); // 0=Dom, 1=Seg, 2=Ter...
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

function isoOffsetHoursFromNow(hours) {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

export function createSeedData() {
  const cycleStart = getCurrentCycleStartMs();
  const fmtDM = (iso) => {
    const d = new Date(iso);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  // 20 jogadores: 3 admins base de mesmo nível ('lider') + 17 membros
  const players = [
    { id: "pl_01", nickname: "IuriSalla", role: "lider", trophies: 2480, account_power_pct: 485, active: true, created_at: isoOffsetDays(cycleStart, -150) },
    { id: "pl_02", nickname: "Admin_02", role: "lider", trophies: 2310, account_power_pct: 460, active: true, created_at: isoOffsetDays(cycleStart, -145) },
    { id: "pl_03", nickname: "Admin_03", role: "lider", trophies: 2190, account_power_pct: 435, active: true, created_at: isoOffsetDays(cycleStart, -140) },
    { id: "pl_04", nickname: "Solaris_POF", role: "membro", trophies: 1980, account_power_pct: 410, active: true, created_at: isoOffsetDays(cycleStart, -130) },
    { id: "pl_05", nickname: "BrasaVerde", role: "membro", trophies: 1840, account_power_pct: 390, active: true, created_at: isoOffsetDays(cycleStart, -120) },
    { id: "pl_06", nickname: "ChomperBR", role: "membro", trophies: 1720, account_power_pct: 375, active: true, created_at: isoOffsetDays(cycleStart, -112) },
    { id: "pl_07", nickname: "TomateFeroz", role: "membro", trophies: 1610, account_power_pct: 360, active: true, created_at: isoOffsetDays(cycleStart, -105) },
    { id: "pl_08", nickname: "GuacaMaster", role: "membro", trophies: 1490, account_power_pct: 350, active: true, created_at: isoOffsetDays(cycleStart, -98) },
    { id: "pl_09", nickname: "DonaGirassol", role: "membro", trophies: 1380, account_power_pct: 340, active: true, created_at: isoOffsetDays(cycleStart, -92) },
    { id: "pl_10", nickname: "VulcaoJardim", role: "membro", trophies: 1260, account_power_pct: 325, active: true, created_at: isoOffsetDays(cycleStart, -86) },
    { id: "pl_11", nickname: "ShroomuraiX", role: "membro", trophies: 1150, account_power_pct: 310, active: true, created_at: isoOffsetDays(cycleStart, -80) },
    { id: "pl_12", nickname: "OrchidSombra", role: "membro", trophies: 1040, account_power_pct: 295, active: true, created_at: isoOffsetDays(cycleStart, -74) },
    { id: "pl_13", nickname: "MelonCrit", role: "membro", trophies: 940, account_power_pct: 280, active: true, created_at: isoOffsetDays(cycleStart, -68) },
    { id: "pl_14", nickname: "SuncoinKing", role: "membro", trophies: 860, account_power_pct: 265, active: true, created_at: isoOffsetDays(cycleStart, -60) },
    { id: "pl_15", nickname: "BrocLoko", role: "membro", trophies: 780, account_power_pct: 250, active: true, created_at: isoOffsetDays(cycleStart, -52) },
    { id: "pl_16", nickname: "FogoNoGrid", role: "membro", trophies: 710, account_power_pct: 235, active: true, created_at: isoOffsetDays(cycleStart, -46) },
    { id: "pl_17", nickname: "BrotinhoOP", role: "membro", trophies: 640, account_power_pct: 215, active: true, created_at: isoOffsetDays(cycleStart, -38) },
    { id: "pl_18", nickname: "SpudEconomia", role: "membro", trophies: 580, account_power_pct: 195, active: true, created_at: isoOffsetDays(cycleStart, -30) },
    { id: "pl_19", nickname: "FolhaAfiada", role: "membro", trophies: 555, account_power_pct: 180, active: true, created_at: isoOffsetDays(cycleStart, -22) },
    { id: "pl_20", nickname: "JardineiroAFK", role: "membro", trophies: 420, account_power_pct: 165, active: false, created_at: isoOffsetDays(cycleStart, -70) },
  ];

  // Níveis opcionais de cartas-chave (níveis comuns 7 a 12)
  const player_cards = [
    { player_id: "pl_01", card_id: "c5_chomper", level: 12 },
    { player_id: "pl_01", card_id: "c8_archmandrake", level: 11 },
    { player_id: "pl_01", card_id: "c8_cashew_sage", level: 11 },
    { player_id: "pl_01", card_id: "c8_muscle_melon", level: 12 },
    { player_id: "pl_02", card_id: "c5_chomper", level: 11 },
    { player_id: "pl_02", card_id: "c5_broc_presley", level: 11 },
    { player_id: "pl_02", card_id: "c8_shamaness", level: 10 },
    { player_id: "pl_03", card_id: "c3_guaca_sage", level: 11 },
    { player_id: "pl_03", card_id: "c5_prof_nutter", level: 10 },
    { player_id: "pl_03", card_id: "c8_muscle_melon", level: 11 },
    { player_id: "pl_04", card_id: "c5_orange_bros", level: 10 },
    { player_id: "pl_04", card_id: "c8_chuckleberry", level: 9 },
  ];

  // 3 Semanas (terça a terça)
  const w1Start = isoOffsetDays(cycleStart, -14);
  const w1End = isoOffsetDays(cycleStart, -7);
  const w2Start = isoOffsetDays(cycleStart, -7);
  const w2End = isoOffsetDays(cycleStart, 0);
  const w3Start = isoOffsetDays(cycleStart, 0);
  const w3End = isoOffsetDays(cycleStart, 7);

  const weeks = [
    {
      id: "wk_01",
      label: `Semana ${fmtDM(w1Start)}–${fmtDM(w1End)}`,
      start_at: w1Start,
      end_at: w1End,
      status: "finished",
      min_points_k: 140,
    },
    {
      id: "wk_02",
      label: `Semana ${fmtDM(w2Start)}–${fmtDM(w2End)}`,
      start_at: w2Start,
      end_at: w2End,
      status: "finished",
      min_points_k: 145,
    },
    {
      id: "wk_03",
      label: `Semana ${fmtDM(w3Start)}–${fmtDM(w3End)}`,
      start_at: w3Start,
      end_at: w3End,
      status: "active",
      min_points_k: 150,
    },
  ];

  // 3 Chefes fixos por semana (9 chefes)
  const bosses = [
    // Semana 1
    {
      id: "bs_w1_1",
      week_id: "wk_01",
      boss_key: "capn_beetlejuice",
      modifier_name: "Suncoin Surge",
      modifier_text: "Cada atualização da loja na rodada de chefe concede +2 Suncoins bônus no próximo turno.",
      how_to_win: "Acumule economia nas rodadas 1–3, quebre o escudo do chefe sempre e proteja a vida do Capitão.",
      order: 1,
    },
    {
      id: "bs_w1_2",
      week_id: "wk_01",
      boss_key: "queen_wasp",
      modifier_name: "Royal Swarm",
      modifier_text: "Inimigos invocados ganham +25% de velocidade; quebrar o escudo atordoa a colmeia por 2s.",
      how_to_win: "Priorize dano em área e controle para não perder vida do Capitão nas ondas 6 e 9.",
      order: 2,
    },
    {
      id: "bs_w1_3",
      week_id: "wk_01",
      boss_key: "golden_beetle",
      modifier_name: "Gilded Armor",
      modifier_text: "O chefe inicia com +30% de escudo extra; cada Promoção ★ reduz a armadura inimiga.",
      how_to_win: "Ative promoções rápidas na onda 6 e segure o truque da onda 9 se o Power da conta for abaixo de 250%.",
      order: 3,
    },

    // Semana 2
    {
      id: "bs_w2_1",
      week_id: "wk_02",
      boss_key: "capn_beetlejuice",
      modifier_name: "Mirror Tide",
      modifier_text: "Ao promover um Minion para 3★, uma cópia Temp 1★ surge em casa livre.",
      how_to_win: "Deixe sempre 1–2 casas vazias para os clones Temp e use Archmandrake/Chomper para escalar.",
      order: 1,
    },
    {
      id: "bs_w2_2",
      week_id: "wk_02",
      boss_key: "queen_wasp",
      modifier_name: "Sting Tax",
      modifier_text: "Minions de custo 8 recebem +35% de ATK no Ready, mas custam +1 Suncoin na loja.",
      how_to_win: "Economize Suncoins com Coco Coinhog/Sunkeeper antes da rodada 4 e rode 2 carregadores de custo 8.",
      order: 2,
    },
    {
      id: "bs_w2_3",
      week_id: "wk_02",
      boss_key: "golden_beetle",
      modifier_name: "Minimalist Carapace",
      modifier_text: "Quanto menos tipos repetidos no tabuleiro, maior o bônus de penetração contra o escudo do chefe.",
      how_to_win: "Evite duplicatas no grid, combine Shamaness e Mangotello e quebre o escudo sem perder HP do Capitão.",
      order: 3,
    },

    // Semana 3 (ATIVA — modificadores reais do exemplo 17–24/11)
    {
      id: "bs_w3_1",
      week_id: "wk_03",
      boss_key: "capn_beetlejuice",
      modifier_name: "Chrono Conversion",
      modifier_text: "A cada Ready, todo Minion cria 1 clone Temp.",
      how_to_win:
        "Deixe casas livres suficientes para os clones Temp entrarem no Ready. Chomper devora os clones Temp para escalar ATK massivo e Archmandrake buffa todos os invocados Temp. Quebre o escudo toda rodada de chefe sem perder vida do Capitão.",
      order: 1,
    },
    {
      id: "bs_w3_2",
      week_id: "wk_03",
      boss_key: "queen_wasp",
      modifier_name: "Champion the Weak",
      modifier_text:
        "No Ready, todo Minion ganha +40% ATK; no início da rodada o Minion de maior ATK perde 80% do ATK.",
      how_to_win:
        "NÃO concentre todo o dano em um único carry! Distribua o ATK entre 3–4 Minions (Prof. Nutter / Will-o-Cut) ou use uma isca de ATK alto enquanto Cashew Sage e Valkyris entram no ritmo certo. Contas menores podem usar o truque da onda 9.",
      order: 2,
    },
    {
      id: "bs_w3_3",
      week_id: "wk_03",
      boss_key: "golden_beetle",
      modifier_name: "Shield Field",
      modifier_text:
        "Cada casa vazia dá +10% ATK e +15% vel. de ataque; com mais de 3 Minions, cada extra dá +3 de escudo ao inimigo.",
      how_to_win:
        "Jogue estritamente com NO MÁXIMO 3 Minions no tabuleiro (6 casas vazias = +60% ATK e +90% vel. de ataque!) para não dar escudo ao Golden Beetle. Suba os 3 escolhidos para 3★ rápido e priorize quebra de escudo com Mister Hiss e Muscle Melon.",
      order: 3,
    },
  ];

  // 6 Decks de exemplo (2 por chefe), 100% com cartas reais do catálogo (3 + 3 + 3)
  const decks = [
    // Cap'n Beetlejuice (Chrono Conversion)
    {
      id: "dk_01",
      name: "Chomper Temp Feast",
      tier: "avancado",
      cards_cost3: ["c3_guaca_sage", "c3_coco_coinhog", "c3_sister_cherry"],
      cards_cost5: ["c5_chomper", "c5_orange_bros", "c5_azure_astrologer"],
      cards_cost8: ["c8_archmandrake", "c8_chuckleberry", "c8_cashew_sage"],
      strategy:
        "Explora o modificador Chrono Conversion: gera avalanche de clones Temp no Ready para alimentar Chomper e amplificar tudo com Archmandrake.",
      how_to_play:
        "Rodadas 1–3: economize com Coco Coinhog e busque Chomper na rodada 4. Mantenha 2–3 casas abertas para os clones Temp entrarem no Ready. No Fated Gift (4/7/10), priorize Suncoins ou ATK global.",
      difficulty: "dificil",
      source_note: "Meta da comunidade + testes Olímpia BR (80K–135K em contas 380%+)",
      author: "IuriSalla",
    },
    {
      id: "dk_02",
      name: "Clones Solares Econômico",
      tier: "iniciante",
      cards_cost3: ["c3_cheerbloom", "c3_spudchant", "c3_bamboscout"],
      cards_cost5: ["c5_leeky_beats", "c5_sunkeeper", "c5_sir_rose"],
      cards_cost8: ["c8_alchemush", "c8_muscle_melon", "c8_sunny_banker"],
      strategy:
        "Versão acessível sem Lendárias obrigatórias: aproveita Sir Rose para buffar os clones Temp e Muscle Melon para derreter o escudo do chefe.",
      how_to_play:
        "Use Spudchant e Sunkeeper para manter a loja girando. Posicione Leeky Beats no centro do grid 3×3 para buffar adjacentes e guarde Muscle Melon 2★+ para a onda 6 e 9.",
      difficulty: "facil",
      source_note: "Recomendado para contas 180%–320% (45K–68K)",
      author: "Admin_02",
    },

    // Queen Wasp (Champion the Weak)
    {
      id: "dk_03",
      name: "Coluna Equilibrada & Will-o-Cut",
      tier: "avancado",
      cards_cost3: ["c3_guaca_sage", "c3_pom_piper", "c3_seed_peon"],
      cards_cost5: ["c5_prof_nutter", "c5_ghost_orchid", "c5_broc_presley"],
      cards_cost8: ["c8_will_o_cut", "c8_cashew_sage", "c8_valkyris"],
      strategy:
        "Contorna a penalidade de -80% ATK no maior Minion redistribuindo ATK com Will-o-Cut e Prof. Nutter na coluna, mantendo 3 atacantes fortes.",
      how_to_play:
        "Evite deixar apenas 1 unidade com ATK disparado. Use Ghost Orchid e Broc Presley para sustentar DPS por velocidade de ataque enquanto Cashew Sage copia o pico no momento certo.",
      difficulty: "dificil",
      source_note: "Testado na semana Champion the Weak (70K–115K)",
      author: "IuriSalla",
    },
    {
      id: "dk_04",
      name: "Aura Uniforme da Colmeia",
      tier: "iniciante",
      cards_cost3: ["c3_cheerbloom", "c3_apple_sheriff", "c3_spudchant"],
      cards_cost5: ["c5_leeky_beats", "c5_bardcore_onion", "c5_dr_kraut"],
      cards_cost8: ["c8_alchemush", "c8_joe_tycoon", "c8_muscle_melon"],
      strategy:
        "Escala velocidade de ataque (Bardcore Onion) e buffs distribuídos para que a perda de ATK em 1 unidade não derrube o DPS total.",
      how_to_play:
        "Mantenha dois Muscle Melon ou Apple Sheriff em níveis parecidos. Em contas mais fracas, deixe o chefe no limite na onda 8 e finalize no início da onda 9 (truque da onda 9).",
      difficulty: "facil",
      source_note: "Deck seguro para não perder vida do Capitão (42K–64K)",
      author: "Admin_03",
    },

    // Golden Beetle (Shield Field)
    {
      id: "dk_05",
      name: "Trio Letal Anti-Escudo",
      tier: "avancado",
      cards_cost3: ["c3_turnipette", "c3_coco_coinhog", "c3_thornmelon"],
      cards_cost5: ["c5_mangotello", "c5_broc_presley", "c5_dandelion"],
      cards_cost8: ["c8_shamaness", "c8_mister_hiss", "c8_muscle_melon"],
      strategy:
        "Feito sob medida para Shield Field: joga com exatamente 3 Minions únicos (Shamaness + Mangotello + 6 casas vazias = +60% ATK / +90% vel.) e zero escudo extra para o chefe.",
      how_to_play:
        "Nunca ultrapasse 3 Minions em campo no Ready! Funda rapidamente para 3★ usando economia do Coco Coinhog nas rodadas iniciais e substitua por Mister Hiss + Muscle Melon + Shamaness na reta final.",
      difficulty: "medio",
      source_note: "Melhor consistência no Golden Beetle (68K–110K)",
      author: "Admin_02",
    },
    {
      id: "dk_06",
      name: "Trio Econômico 3×3",
      tier: "intermediario",
      cards_cost3: ["c3_pop_gunner", "c3_spudchant", "c3_sharp_sentry"],
      cards_cost5: ["c5_carrot_broker", "c5_sunkeeper", "c5_math_melon"],
      cards_cost8: ["c8_lady_tulip", "c8_alchemush", "c8_tomato_twister"],
      strategy:
        "Foca em gastar Suncoins para escalar Sharp Sentry e Lady Tulip mantendo apenas 3 peças fortes no tabuleiro para maximizar o bônus das casas vazias.",
      how_to_play:
        "Gire a loja com Spudchant para subir Tomato Twister e Lady Tulip para 3★. Venda suportes extras antes do Ready para manter exatamente 3 Minions ativos.",
      difficulty: "medio",
      source_note: "Ótimo custo-benefício para contas 220%–360% (48K–74K)",
      author: "Admin_03",
    },
  ];

  // Vínculos boss_decks para as 3 semanas (2 decks recomendados por chefe)
  const boss_decks = [
    // Semana 1
    { id: "bd_01", boss_id: "bs_w1_1", deck_id: "dk_01", priority: 1 },
    { id: "bd_02", boss_id: "bs_w1_1", deck_id: "dk_02", priority: 2 },
    { id: "bd_03", boss_id: "bs_w1_2", deck_id: "dk_03", priority: 1 },
    { id: "bd_04", boss_id: "bs_w1_2", deck_id: "dk_04", priority: 2 },
    { id: "bd_05", boss_id: "bs_w1_3", deck_id: "dk_05", priority: 1 },
    { id: "bd_06", boss_id: "bs_w1_3", deck_id: "dk_06", priority: 2 },

    // Semana 2
    { id: "bd_07", boss_id: "bs_w2_1", deck_id: "dk_01", priority: 1 },
    { id: "bd_08", boss_id: "bs_w2_1", deck_id: "dk_02", priority: 2 },
    { id: "bd_09", boss_id: "bs_w2_2", deck_id: "dk_03", priority: 1 },
    { id: "bd_10", boss_id: "bs_w2_2", deck_id: "dk_04", priority: 2 },
    { id: "bd_11", boss_id: "bs_w2_3", deck_id: "dk_05", priority: 1 },
    { id: "bd_12", boss_id: "bs_w2_3", deck_id: "dk_06", priority: 2 },

    // Semana 3 (ATIVA)
    { id: "bd_13", boss_id: "bs_w3_1", deck_id: "dk_01", priority: 1 },
    { id: "bd_14", boss_id: "bs_w3_1", deck_id: "dk_02", priority: 2 },
    { id: "bd_15", boss_id: "bs_w3_2", deck_id: "dk_03", priority: 1 },
    { id: "bd_16", boss_id: "bs_w3_2", deck_id: "dk_04", priority: 2 },
    { id: "bd_17", boss_id: "bs_w3_3", deck_id: "dk_05", priority: 1 },
    { id: "bd_18", boss_id: "bs_w3_3", deck_id: "dk_06", priority: 2 },
  ];

  // Gerar pontuações realistas em K baseadas no Account Power %
  const score_entries = [];
  let seq = 1;

  const weekBossTriples = [
    { bosses: ["bs_w1_1", "bs_w1_2", "bs_w1_3"], decks: ["dk_01", "dk_03", "dk_05"], decksLow: ["dk_02", "dk_04", "dk_06"], dayOffset: -10, mult: 0.92 },
    { bosses: ["bs_w2_1", "bs_w2_2", "bs_w2_3"], decks: ["dk_01", "dk_03", "dk_05"], decksLow: ["dk_02", "dk_04", "dk_06"], dayOffset: -3, mult: 0.97 },
  ];

  players.forEach((p, idx) => {
    const powerScale = p.account_power_pct / 350; // conta 350% -> ~58K–72K por chefe

    // Semanas 1 e 2 (encerradas, aprovadas)
    weekBossTriples.forEach((wk, wIdx) => {
      if (!p.active && wIdx === 1) return;
      wk.bosses.forEach((bossId, bIdx) => {
        const baseK = [64, 56, 59][bIdx];
        const ptsK = Math.round((baseK * powerScale * wk.mult + ((idx * 7 + bIdx * 5) % 11) - 3) * 10) / 10;
        score_entries.push({
          id: `sc_${String(seq++).padStart(3, "0")}`,
          player_id: p.id,
          boss_id: bossId,
          points_k: Math.max(28, ptsK),
          deck_id: p.account_power_pct >= 340 ? wk.decks[bIdx] : wk.decksLow[bIdx],
          hp_lost_note: idx % 4 === 0 ? "0 HP perdido" : "Perdi 1 HP na onda 9",
          note: "",
          screenshot_url: null,
          status: "approved",
          created_at: isoOffsetDays(cycleStart, wk.dayOffset + bIdx * 0.4),
          reviewed_by: idx % 2 === 0 ? "pl_01" : "pl_02",
        });
      });
    });

    if (!p.active) return;

    // Semana 3 (ATIVA):
    // - Primeiros 13 membros têm pontuações aprovadas nos 3 chefes (acima da meta 150K)
    // - Membros 14–16 têm 2 chefes aprovados e 1 PENDENTE (para testar fila de aprovação)
    // - Membros 17–19 ainda estão abaixo da meta de 150K (2 chefes feitos ou contas mais novas)
    const w3Bosses = ["bs_w3_1", "bs_w3_2", "bs_w3_3"];
    const w3DecksHigh = ["dk_01", "dk_03", "dk_05"];
    const w3DecksLow = ["dk_02", "dk_04", "dk_06"];

    w3Bosses.forEach((bossId, bIdx) => {
      if (idx >= 16 && bIdx === 2) return; // Deixa 3 membros abaixo da meta faltando Golden Beetle

      const baseK = [72, 60, 65][bIdx];
      const ptsK = Math.max(
        36,
        Math.round((baseK * powerScale + ((idx * 9 + bIdx * 4) % 12) - 4) * 10) / 10
      );
      const isPending = idx >= 11 && idx < 16 && bIdx === 2;

      score_entries.push({
        id: `sc_${String(seq++).padStart(3, "0")}`,
        player_id: p.id,
        boss_id: bossId,
        points_k: ptsK,
        deck_id: p.account_power_pct >= 330 ? w3DecksHigh[bIdx] : w3DecksLow[bIdx],
        hp_lost_note:
          idx < 6
            ? "Sem perda de vida (multiplicador máximo)"
            : bIdx === 1
            ? "Usei truque da onda 9"
            : "Perdi 1 vida no chefe 9",
        note: isPending ? "Enviei o print da melhor tentativa!" : idx === 0 && bIdx === 0 ? "Chomper 3★ com 9 clones Temp" : "",
        screenshot_url: isPending || idx < 2 ? "https://www.plantsonfire.com/" : null,
        status: isPending ? "pending" : "approved",
        created_at: isoOffsetHoursFromNow(-18 + idx * 0.6 + bIdx * 1.2),
        reviewed_by: isPending ? null : idx % 3 === 0 ? "pl_01" : idx % 3 === 1 ? "pl_02" : "pl_03",
      });
    });
  });

  // 1 lançamento rejeitado de exemplo
  score_entries.push({
    id: `sc_${String(seq++).padStart(3, "0")}`,
    player_id: "pl_17",
    boss_id: "bs_w3_1",
    points_k: 450,
    deck_id: "dk_02",
    hp_lost_note: "",
    note: "Digitei um zero a mais por engano",
    screenshot_url: null,
    status: "rejected",
    created_at: isoOffsetHoursFromNow(-12),
    reviewed_by: "pl_03",
  });

  // Votos de deck (unique player_id + boss_id) na Semana 3 ativa
  const deck_votes = [];
  let vSeq = 1;
  const activePlayers = players.filter((p) => p.active);

  activePlayers.slice(0, 16).forEach((p, i) => {
    deck_votes.push({
      id: `vt_${String(vSeq++).padStart(3, "0")}`,
      player_id: p.id,
      boss_id: "bs_w3_1",
      deck_id: i < 10 ? "dk_01" : "dk_02",
      created_at: isoOffsetHoursFromNow(-24 + i),
    });
    deck_votes.push({
      id: `vt_${String(vSeq++).padStart(3, "0")}`,
      player_id: p.id,
      boss_id: "bs_w3_2",
      deck_id: i < 9 ? "dk_03" : "dk_04",
      created_at: isoOffsetHoursFromNow(-20 + i),
    });
    if (i < 14) {
      deck_votes.push({
        id: `vt_${String(vSeq++).padStart(3, "0")}`,
        player_id: p.id,
        boss_id: "bs_w3_3",
        deck_id: i < 8 ? "dk_05" : "dk_06",
        created_at: isoOffsetHoursFromNow(-16 + i),
      });
    }
  });

  return {
    version: 3,
    club_settings: {
      club_name: "Olímpia BR",
      game: "Plants on Fire",
      tag: "#OLIMPIABR",
      member_limit: 50,
      attempts_per_boss: 3,
      default_min_week_points_k: 150,
      ranking_rule_note: "Soma da melhor pontuação aprovada de cada membro nos 3 chefes da semana.",
      roles_note: "Admin (Líder), Co-líder e Membro — configurável conforme as regras do clube.",
    },
    card_catalog: INITIAL_CARD_CATALOG,
    players,
    player_cards,
    weeks,
    bosses,
    decks,
    boss_decks,
    score_entries,
    deck_votes,
  };
}
