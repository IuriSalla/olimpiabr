/**
 * Dados iniciais de demonstração (seed) para o clã Olímpia BR — Plants On Fire.
 *
 * Contém:
 * - 20 jogadores (1 líder, 3 co-líderes, 16 membros; sendo 1 inativo)
 * - 2 guerras (1 encerrada e 1 ativa), cada uma com 4 fases
 * - 8 decks recomendados com plantas/cartas realistas
 * - Vínculos phase_decks priorizados
 * - Pontuações (aprovadas, pendentes para teste de aprovação e 1 rejeitada)
 * - Votos de deck (unique player_id + phase_id)
 * - Histórico leve de troféus para os gráficos de evolução
 *
 * As datas são calculadas relativamente ao momento da inicialização para que
 * a Guerra #12 tenha sempre uma fase ATIVA com contagem regressiva funcionando.
 */

function offsetHours(hoursFromNow) {
  return new Date(Date.now() + hoursFromNow * 3600 * 1000).toISOString();
}

function offsetDays(daysFromNow) {
  return offsetHours(daysFromNow * 24);
}

export function createSeedData() {
  // 3 usuários base do painel Admin com o mesmo nível de acesso (role: 'lider')
  // + 17 membros comuns (total de 20 jogadores)
  const players = [
    { id: "pl_01", nickname: "IuriSalla", role: "lider", level: 48, trophies: 6840, active: true, created_at: offsetDays(-180) },
    { id: "pl_02", nickname: "Admin_02", role: "lider", level: 46, trophies: 6520, active: true, created_at: offsetDays(-170) },
    { id: "pl_03", nickname: "Admin_03", role: "lider", level: 45, trophies: 6390, active: true, created_at: offsetDays(-165) },
    { id: "pl_04", nickname: "Solaris_POF", role: "membro", level: 44, trophies: 6180, active: true, created_at: offsetDays(-155) },
    { id: "pl_05", nickname: "BrasaVerde", role: "membro", level: 43, trophies: 5990, active: true, created_at: offsetDays(-140) },
    { id: "pl_06", nickname: "CactoNinja", role: "membro", level: 42, trophies: 5840, active: true, created_at: offsetDays(-132) },
    { id: "pl_07", nickname: "TomateFeroz", role: "membro", level: 41, trophies: 5710, active: true, created_at: offsetDays(-128) },
    { id: "pl_08", nickname: "MilhoTatico", role: "membro", level: 40, trophies: 5560, active: true, created_at: offsetDays(-120) },
    { id: "pl_09", nickname: "DonaGirassol", role: "membro", level: 40, trophies: 5480, active: true, created_at: offsetDays(-115) },
    { id: "pl_10", nickname: "VulcaoJardim", role: "membro", level: 39, trophies: 5310, active: true, created_at: offsetDays(-105) },
    { id: "pl_11", nickname: "CogumeloX", role: "membro", level: 38, trophies: 5120, active: true, created_at: offsetDays(-98) },
    { id: "pl_12", nickname: "VinhaSombria", role: "membro", level: 38, trophies: 4990, active: true, created_at: offsetDays(-92) },
    { id: "pl_13", nickname: "BambuGuard", role: "membro", level: 37, trophies: 4860, active: true, created_at: offsetDays(-85) },
    { id: "pl_14", nickname: "ErvilhaCrit", role: "membro", level: 36, trophies: 4720, active: true, created_at: offsetDays(-76) },
    { id: "pl_15", nickname: "SementeAlfa", role: "membro", level: 35, trophies: 4590, active: true, created_at: offsetDays(-68) },
    { id: "pl_16", nickname: "FogoNoVaso", role: "membro", level: 34, trophies: 4410, active: true, created_at: offsetDays(-60) },
    { id: "pl_17", nickname: "BrotinhoOP", role: "membro", level: 33, trophies: 4230, active: true, created_at: offsetDays(-52) },
    { id: "pl_18", nickname: "NozBlindada", role: "membro", level: 32, trophies: 4080, active: true, created_at: offsetDays(-45) },
    { id: "pl_19", nickname: "FolhaAfiada", role: "membro", level: 31, trophies: 3890, active: true, created_at: offsetDays(-38) },
    { id: "pl_20", nickname: "JardineiroAFK", role: "membro", level: 29, trophies: 3610, active: false, created_at: offsetDays(-90) },
  ];

  const wars = [
    {
      id: "war_11",
      name: "Guerra #11 — Cinzas do Jardim",
      start_at: offsetDays(-20),
      end_at: offsetDays(-8),
      status: "finished",
      min_points_goal: 2400,
    },
    {
      id: "war_12",
      name: "Guerra #12 — Colheita Flamejante",
      start_at: offsetDays(-5),
      end_at: offsetDays(4),
      status: "active",
      min_points_goal: 2500,
    },
  ];

  const phases = [
    // Guerra #11 (todas encerradas)
    {
      id: "ph_11_1",
      war_id: "war_11",
      name: "Fase 1 — Abertura da Estufa",
      order: 1,
      start_at: offsetDays(-20),
      end_at: offsetDays(-17),
      objective: "Garantir vitórias rápidas no PvP para abrir vantagem inicial e somar 600+ pts por membro.",
    },
    {
      id: "ph_11_2",
      war_id: "war_11",
      name: "Fase 2 — Enxame de Pragas",
      order: 2,
      start_at: offsetDays(-17),
      end_at: offsetDays(-14),
      objective: "Controlar ondas densas com dano em área e lentidão sem perder torres centrais.",
    },
    {
      id: "ph_11_3",
      war_id: "war_11",
      name: "Fase 3 — Chefe Raiz Ancestral",
      order: 3,
      start_at: offsetDays(-14),
      end_at: offsetDays(-11),
      objective: "Maximizar DPS de alvo único nas janelas de vulnerabilidade do chefe.",
    },
    {
      id: "ph_11_4",
      war_id: "war_11",
      name: "Fase 4 — Final das Cinzas",
      order: 4,
      start_at: offsetDays(-11),
      end_at: offsetDays(-8),
      objective: "Consolidar a liderança do clã e bater a meta individual de 2.400 pontos.",
    },

    // Guerra #12 (Fase 1 e 2 encerradas, Fase 3 ATIVA agora, Fase 4 próxima)
    {
      id: "ph_12_1",
      war_id: "war_12",
      name: "Fase 1 — Semeadura Relâmpago",
      order: 1,
      start_at: offsetDays(-5),
      end_at: offsetDays(-3),
      objective: "Acelerar economia solar no início das partidas e fechar 800 pontos mínimos.",
    },
    {
      id: "ph_12_2",
      war_id: "war_12",
      name: "Fase 2 — Cerco das Brasas",
      order: 2,
      start_at: offsetDays(-3),
      end_at: offsetHours(-10),
      objective: "Sobreviver às ondas incendiárias usando escudos e fusões rápidas no centro do grid.",
    },
    {
      id: "ph_12_3",
      war_id: "war_12",
      name: "Fase 3 — Assalto ao Chefe Magma",
      order: 3,
      start_at: offsetHours(-10),
      end_at: offsetHours(38),
      objective: "Explodir o Chefe Magma com sinergia de queimadura e duplicação de fusão (meta da fase: 950 pts).",
    },
    {
      id: "ph_12_4",
      war_id: "war_12",
      name: "Fase 4 — Arena Solar Decisiva",
      order: 4,
      start_at: offsetHours(38),
      end_at: offsetDays(4),
      objective: "Sprint final de pontuação para fechar no Top 3 regional e bater 2.500+ pts por membro.",
    },
  ];

  const decks = [
    {
      id: "dk_01",
      name: "Fúria de Pimenta & Milho",
      cards: ["Pimenta Dragão", "Milho Metralha", "Girassol Turbo", "Cogumelo Brasa", "Cacto Escudo"],
      strategy: "DPS explosivo de fogo com sustentação solar. Priorize fundir Pimenta Dragão até tier 4 nas casas centrais.",
      notes: "Excelente contra chefes de armadura alta; evite gastar fusões antes da onda 3.",
      difficulty: "medio",
    },
    {
      id: "dk_02",
      name: "Tomate Explosivo Co-op",
      cards: ["Tomate Bomba", "Ervilha Gêmea", "Girassol Turbo", "Raiz Curativa", "Bambu Sentinela"],
      strategy: "Dano em área consistente para limpar ondas rápidas com rotação segura e fácil de pilotar.",
      notes: "Recomendado para membros abaixo do nível 38 ou partidas rápidas no celular.",
      difficulty: "facil",
    },
    {
      id: "dk_03",
      name: "Esporos Tóxicos Control",
      cards: ["Cogumelo Veneno", "Planta Carnívora", "Vinha Congelante", "Cacto Escudo", "Semente Eco"],
      strategy: "Controle total de mapa: desacelere inimigos com Vinha Congelante enquanto o veneno acumula dano percentual.",
      notes: "Exige bom timing de Semente Eco para clonar a Planta Carnívora no late game.",
      difficulty: "dificil",
    },
    {
      id: "dk_04",
      name: "Rush Solar Rápido",
      cards: ["Girassol Turbo", "Brotinho Veloz", "Pimenta Dragão", "Feijão Mola", "Folha Navalha"],
      strategy: "Pressão intensa nos primeiros 90 segundos para fechar partidas de PvP antes do adversário escalar.",
      notes: "Perfeito para fases de abertura; perde força se a partida passar de 3 minutos.",
      difficulty: "facil",
    },
    {
      id: "dk_05",
      name: "Muralha de Cacto & Raiz",
      cards: ["Cacto Escudo", "Raiz Curativa", "Noz Blindada", "Milho Metralha", "Bambu Sentinela"],
      strategy: "Defesa sólida com contra-ataque de espinhos e cura contínua para resistir a ondas de cerco.",
      notes: "Posicione Cacto Escudo na linha de frente e Milho Metralha protegido atrás.",
      difficulty: "medio",
    },
    {
      id: "dk_06",
      name: "Combo Magma Boss Killer",
      cards: ["Pimenta Dragão", "Tomate Bomba", "Semente Eco", "Cogumelo Brasa", "Flor Vulcânica"],
      strategy: "Especialista em chefe: empilha marcas de queimadura e estoura tudo com a habilidade da Flor Vulcânica.",
      notes: "Deck #1 da Fase 3. Guarde 2 Sementes Eco para o segundo escudo do Chefe Magma.",
      difficulty: "dificil",
    },
    {
      id: "dk_07",
      name: "Gelo & Espinho Anti-Horda",
      cards: ["Vinha Congelante", "Cacto Escudo", "Folha Navalha", "Ervilha Gêmea", "Girassol Turbo"],
      strategy: "Trava hordas volumosas no meio do corredor enquanto Folha Navalha fatia múltiplos alvos.",
      notes: "Muito consistente em fases com bônus de velocidade para os monstros.",
      difficulty: "medio",
    },
    {
      id: "dk_08",
      name: "Fusão Carnívora Late Game",
      cards: ["Planta Carnívora", "Flor Vulcânica", "Semente Eco", "Raiz Curativa", "Milho Metralha"],
      strategy: "Escala absurda no minuto final ao combinar fusões de alto nível com amplificação vulcânica.",
      notes: "Use apenas se tiver Flor Vulcânica nível 9+; início mais lento exige calma.",
      difficulty: "dificil",
    },
  ];

  const phase_decks = [
    // Guerra #11
    { id: "pd_01", phase_id: "ph_11_1", deck_id: "dk_04", priority: 1 },
    { id: "pd_02", phase_id: "ph_11_1", deck_id: "dk_02", priority: 2 },
    { id: "pd_03", phase_id: "ph_11_1", deck_id: "dk_01", priority: 3 },

    { id: "pd_04", phase_id: "ph_11_2", deck_id: "dk_07", priority: 1 },
    { id: "pd_05", phase_id: "ph_11_2", deck_id: "dk_03", priority: 2 },
    { id: "pd_06", phase_id: "ph_11_2", deck_id: "dk_02", priority: 3 },

    { id: "pd_07", phase_id: "ph_11_3", deck_id: "dk_06", priority: 1 },
    { id: "pd_08", phase_id: "ph_11_3", deck_id: "dk_01", priority: 2 },
    { id: "pd_09", phase_id: "ph_11_3", deck_id: "dk_08", priority: 3 },

    { id: "pd_10", phase_id: "ph_11_4", deck_id: "dk_01", priority: 1 },
    { id: "pd_11", phase_id: "ph_11_4", deck_id: "dk_08", priority: 2 },
    { id: "pd_12", phase_id: "ph_11_4", deck_id: "dk_05", priority: 3 },

    // Guerra #12
    { id: "pd_13", phase_id: "ph_12_1", deck_id: "dk_04", priority: 1 },
    { id: "pd_14", phase_id: "ph_12_1", deck_id: "dk_02", priority: 2 },
    { id: "pd_15", phase_id: "ph_12_1", deck_id: "dk_01", priority: 3 },

    { id: "pd_16", phase_id: "ph_12_2", deck_id: "dk_05", priority: 1 },
    { id: "pd_17", phase_id: "ph_12_2", deck_id: "dk_07", priority: 2 },
    { id: "pd_18", phase_id: "ph_12_2", deck_id: "dk_03", priority: 3 },

    // Fase 3 ATIVA — 4 decks recomendados
    { id: "pd_19", phase_id: "ph_12_3", deck_id: "dk_06", priority: 1 },
    { id: "pd_20", phase_id: "ph_12_3", deck_id: "dk_01", priority: 2 },
    { id: "pd_21", phase_id: "ph_12_3", deck_id: "dk_02", priority: 3 },
    { id: "pd_22", phase_id: "ph_12_3", deck_id: "dk_08", priority: 4 },

    // Fase 4 PRÓXIMA
    { id: "pd_23", phase_id: "ph_12_4", deck_id: "dk_08", priority: 1 },
    { id: "pd_24", phase_id: "ph_12_4", deck_id: "dk_01", priority: 2 },
    { id: "pd_25", phase_id: "ph_12_4", deck_id: "dk_03", priority: 3 },
  ];

  // Gerar pontuações determinísticas e realistas para todos os jogadores
  const score_entries = [];
  let scoreSeq = 1;

  // Base de desempenho por jogador (primeiros jogadores pontuam mais; últimos ficam abaixo da meta de 2500 na Guerra 12)
  const baseFactor = [
    1.28, 1.22, 1.19, 1.14, 1.11, 1.06, 1.03, 0.99, 0.96, 0.94,
    0.91, 0.89, 0.86, 0.84, 0.80, 0.72, 0.65, 0.58, 0.50, 0.25,
  ];

  const war11Phases = ["ph_11_1", "ph_11_2", "ph_11_3", "ph_11_4"];
  const war11Base = [760, 810, 890, 940];

  players.forEach((p, idx) => {
    const f = baseFactor[idx];

    // Guerra #11 (todas aprovadas)
    war11Phases.forEach((phId, phIdx) => {
      if (!p.active && phIdx >= 2) return;
      const pts = Math.round((war11Base[phIdx] * f + ((idx * 37 + phIdx * 19) % 75)) / 5) * 5;
      score_entries.push({
        id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
        player_id: p.id,
        phase_id: phId,
        points: pts,
        note: phIdx === 3 ? "Sprint final fechado!" : "",
        proof_url: null,
        status: "approved",
        created_at: offsetDays(-18 + phIdx * 3),
        reviewed_by: idx % 2 === 0 ? "pl_01" : "pl_02",
      });
    });

    if (!p.active) return;

    // Guerra #12 — Fase 1 (aprovada)
    const p12_1 = Math.round((980 * f + ((idx * 29) % 80)) / 5) * 5;
    score_entries.push({
      id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
      player_id: p.id,
      phase_id: "ph_12_1",
      points: p12_1,
      note: idx < 5 ? "Combo solar encaixou em todas" : "",
      proof_url: null,
      status: "approved",
      created_at: offsetDays(-3.2),
      reviewed_by: "pl_01",
    });

    // Guerra #12 — Fase 2 (aprovada)
    const p12_2 = Math.round((1050 * f + ((idx * 41) % 90)) / 5) * 5;
    score_entries.push({
      id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
      player_id: p.id,
      phase_id: "ph_12_2",
      points: p12_2,
      note: "",
      proof_url: null,
      status: "approved",
      created_at: offsetHours(-14),
      reviewed_by: "pl_02",
    });

    // Guerra #12 — Fase 3 ATIVA:
    // Top 10 já têm pontuação aprovada, 5 estão PENDENTES para revisão do admin,
    // e os últimos ainda não bateram a meta (ou não lançaram na fase 3).
    if (idx < 10) {
      const p12_3 = Math.round((1180 * f + ((idx * 23) % 95)) / 5) * 5;
      score_entries.push({
        id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
        player_id: p.id,
        phase_id: "ph_12_3",
        points: p12_3,
        note: idx === 0 ? "Chefe Magma derretido no 2º ciclo" : "Partidas da manhã concluídas",
        proof_url: idx < 3 ? "https://www.plantsonfire.com/" : null,
        status: "approved",
        created_at: offsetHours(-5 + idx * 0.2),
        reviewed_by: "pl_01",
      });
    } else if (idx >= 10 && idx < 15) {
      const p12_3Pending = Math.round((1020 * f + ((idx * 31) % 85)) / 5) * 5;
      score_entries.push({
        id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
        player_id: p.id,
        phase_id: "ph_12_3",
        points: p12_3Pending,
        note: "Enviei o print no grupo, aguardando aprovação!",
        proof_url: "https://www.plantsonfire.com/",
        status: "pending",
        created_at: offsetHours(-2.5 + (idx - 10) * 0.35),
        reviewed_by: null,
      });
    }
  });

  // Um lançamento rejeitado de exemplo para transparência no histórico
  score_entries.push({
    id: `sc_${String(scoreSeq++).padStart(3, "0")}`,
    player_id: "pl_16",
    phase_id: "ph_12_2",
    points: 2900,
    note: "Digitação duplicada (enviei por engano)",
    proof_url: null,
    status: "rejected",
    created_at: offsetHours(-20),
    reviewed_by: "pl_03",
  });

  // Votos de decks (unique player_id + phase_id)
  const deck_votes = [];
  let voteSeq = 1;

  const phase3DecksWeighted = [
    "dk_06", "dk_06", "dk_06", "dk_06", "dk_06", "dk_06", "dk_06",
    "dk_01", "dk_01", "dk_01", "dk_01", "dk_01",
    "dk_02", "dk_02", "dk_02",
    "dk_08",
  ];

  // Votos da Fase 2 (encerrada)
  const phase2Decks = ["dk_05", "dk_07", "dk_03"];
  players.slice(0, 17).forEach((p, idx) => {
    deck_votes.push({
      id: `vt_${String(voteSeq++).padStart(3, "0")}`,
      player_id: p.id,
      phase_id: "ph_12_2",
      deck_id: phase2Decks[idx % phase2Decks.length],
      created_at: offsetDays(-2),
    });
  });

  // Votos da Fase 3 (ativa) — 16 votos
  players.slice(0, 16).forEach((p, idx) => {
    deck_votes.push({
      id: `vt_${String(voteSeq++).padStart(3, "0")}`,
      player_id: p.id,
      phase_id: "ph_12_3",
      deck_id: phase3DecksWeighted[idx],
      created_at: offsetHours(-6 + idx * 0.25),
    });
  });

  // Votos da Fase 1 da Guerra #12
  const phase1Decks = ["dk_04", "dk_02", "dk_01"];
  players.slice(0, 18).forEach((p, idx) => {
    deck_votes.push({
      id: `vt_${String(voteSeq++).padStart(3, "0")}`,
      player_id: p.id,
      phase_id: "ph_12_1",
      deck_id: phase1Decks[idx % phase1Decks.length],
      created_at: offsetDays(-4),
    });
  });

  // Histórico de evolução de troféus para o gráfico de detalhe do jogador
  const trophy_history = {};
  players.forEach((p, idx) => {
    const step = 95 + (idx % 4) * 25;
    trophy_history[p.id] = [
      { label: "Sem -4", date: offsetDays(-28), trophies: Math.max(2200, p.trophies - step * 3) },
      { label: "Guerra #11", date: offsetDays(-18), trophies: Math.max(2400, p.trophies - step * 2) },
      { label: "Fim G#11", date: offsetDays(-8), trophies: Math.max(2600, p.trophies - step) },
      { label: "Atual", date: offsetHours(-1), trophies: p.trophies },
    ];
  });

  return {
    version: 1,
    clan: {
      name: "Olímpia BR",
      game: "Plants On Fire",
      tag: "#OLIMPIABR",
      default_min_points_goal: 2500,
    },
    players,
    wars,
    phases,
    decks,
    phase_decks,
    score_entries,
    deck_votes,
    trophy_history,
  };
}
