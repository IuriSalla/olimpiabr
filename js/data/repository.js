/**
 * CAMADA DE DADOS ABSTRATA (Repository Pattern) — Olímpia BR (Corrida do Clube).
 *
 * PONTO DE TROCA PARA SUPABASE:
 * Quando o backend Supabase estiver ligado, basta trocar `activeAdapter` abaixo
 * de `mockAdapter` para `supabaseAdapter` sem alterar nenhuma página.
 */

import { supabaseAdapter } from "./supabaseAdapter.js";
// import { mockAdapter } from "./mockAdapter.js";
import { evaluatePlayerGoals, getWeekStatus } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";

// Adaptador ativo: Supabase PostgreSQL real (troque por mockAdapter para testes offline)
const activeAdapter = supabaseAdapter;

export const repository = {
  // Sessão / Autenticação
  getCurrentSessionPlayerId: () => activeAdapter.getCurrentSessionPlayerId(),
  setCurrentSessionPlayerId: (id) => activeAdapter.setCurrentSessionPlayerId(id),
  logoutSession: () => activeAdapter.logoutSession(),
  verifyAdminPassword: (password) => activeAdapter.verifyAdminPassword(password),
  updateAdminPassword: (newPassword) => activeAdapter.updateAdminPassword(newPassword),

  // Configurações do Clube
  getClubSettings: () => activeAdapter.getClubSettings(),
  updateClubSettings: (patch) => activeAdapter.updateClubSettings(patch),

  // Catálogo de Cartas & Capitães
  getCardCatalog: () => activeAdapter.getCardCatalog(),
  upsertCard: (card) => activeAdapter.upsertCard(card),
  deleteCard: (cardId) => activeAdapter.deleteCard(cardId),
  getCaptains: () => activeAdapter.getCaptains(),
  upsertCaptain: (captain) => activeAdapter.upsertCaptain(captain),
  deleteCaptain: (captainId) => activeAdapter.deleteCaptain(captainId),

  // Jogadores & Níveis de Cartas
  getPlayers: () => activeAdapter.getPlayers(),
  getPlayerById: (id) => activeAdapter.getPlayerById(id),
  getPlayerCards: (playerId = null) => activeAdapter.getPlayerCards(playerId),
  upsertPlayer: (player) => activeAdapter.upsertPlayer(player),
  togglePlayerActive: (playerId, active) => activeAdapter.togglePlayerActive(playerId, active),

  // Semanas & Chefes (Corrida do Clube)
  getWeeks: () => activeAdapter.getWeeks(),
  upsertWeek: (week) => activeAdapter.upsertWeek(week),
  deleteWeek: (weekId) => activeAdapter.deleteWeek(weekId),
  getBosses: (weekId = null) => activeAdapter.getBosses(weekId),
  upsertBoss: (boss) => activeAdapter.upsertBoss(boss),

  // Decks 3-5-8 & Vínculos por Chefe
  listDecks: () => activeAdapter.listDecks(),
  upsertDeck: (deck) => activeAdapter.upsertDeck(deck),
  deleteDeck: (deckId) => activeAdapter.deleteDeck(deckId),
  getBossDecks: (bossId = null) => activeAdapter.getBossDecks(bossId),
  setBossDecks: (bossId, orderedDeckIds) => activeAdapter.setBossDecks(bossId, orderedDeckIds),

  // Pontuações em K & Aprovações
  getScoreEntries: (filters = {}) => activeAdapter.getScoreEntries(filters),
  upsertScore: (entry) => activeAdapter.upsertScore(entry),
  reviewScore: (entryId, review) => activeAdapter.reviewScore(entryId, review),

  // Votos em Decks
  getDeckVotes: (filters = {}) => activeAdapter.getDeckVotes(filters),
  castVote: (vote) => activeAdapter.castVote(vote),

  // Backup / Restauração
  exportAllData: () => activeAdapter.exportAllData(),
  importAllData: (payload) => activeAdapter.importAllData(payload),
  resetDemoData: () => activeAdapter.resetDemoData(),

  /**
   * Snapshot consolidado para a Corrida de Pontos do Clube:
   * calcula a melhor pontuação aprovada de cada jogador em cada chefe da semana atual,
   * total semanal (em K), total acumulado (em K) e status frente à meta semanal.
   */
  async getDashboardContext() {
    const [
      clubSettings,
      cardCatalog,
      captains,
      players,
      playerCards,
      weeks,
      bosses,
      decks,
      bossDecks,
      scoreEntries,
      deckVotes,
    ] = await Promise.all([
      this.getClubSettings(),
      this.getCardCatalog(),
      this.getCaptains(),
      this.getPlayers(),
      this.getPlayerCards(),
      this.getWeeks(),
      this.getBosses(),
      this.listDecks(),
      this.getBossDecks(),
      this.getScoreEntries(),
      this.getDeckVotes(),
    ]);

    const currentWeek =
      weeks.find((w) => getWeekStatus(w) === "active") ||
      weeks.find((w) => w.status === "active") ||
      weeks[0] ||
      null;

    const currentWeekBosses = currentWeek
      ? bosses.filter((b) => b.week_id === currentWeek.id).sort((a, b) => a.order - b.order)
      : [];

    const approvedEntries = scoreEntries.filter((s) => s.status === "approved");
    const pendingEntries = scoreEntries.filter((s) => s.status === "pending");

    // 3 Metas Gerais definidas pelo Admin (não por fase)
    const generalGoals = {
      goal_1_k: Number(clubSettings.goal_1_k) || 100,
      goal_2_k: Number(clubSettings.goal_2_k) || 180,
      goal_3_k: Number(clubSettings.goal_3_k) || 250,
    };
    const minWeekPointsK = generalGoals.goal_1_k;

    // Regra do clube: pode enviar N vezes, mas só conta a ÚLTIMA pontuação aprovada de cada chefe.
    // (`approvedEntries` já vem ordenado por `created_at DESC`, então o primeiro encontrado é o último enviado.)
    const latestByPlayerBoss = new Map();
    approvedEntries.forEach((entry) => {
      const key = `${entry.player_id}::${entry.boss_id}`;
      if (!latestByPlayerBoss.has(key)) {
        latestByPlayerBoss.set(key, Number(entry.points_k) || 0);
      }
    });

    const bossByKeyCurrent = new Map(currentWeekBosses.map((b) => [b.boss_key, b]));

    // Estatísticas apenas de perfis de JOGADORES (conta Admin não entra no ranking nem métricas do clube)
    const memberPlayers = players.filter((p) => !isAdmin(p));

    const playerStats = memberPlayers.map((player) => {
      const bossScores = {
        capn_beetlejuice: 0,
        queen_wasp: 0,
        golden_beetle: 0,
      };

      for (const bossKey of Object.keys(bossScores)) {
        const bObj = bossByKeyCurrent.get(bossKey);
        if (bObj) {
          bossScores[bossKey] = latestByPlayerBoss.get(`${player.id}::${bObj.id}`) || 0;
        }
      }

      const currentWeekTotalK =
        Math.round(
          (bossScores.capn_beetlejuice + bossScores.queen_wasp + bossScores.golden_beetle) * 10
        ) / 10;

      // Acumulado somando a última pontuação aprovada de cada chefe em todas as semanas
      let totalAccumulatedK = 0;
      bosses.forEach((b) => {
        totalAccumulatedK += latestByPlayerBoss.get(`${player.id}::${b.id}`) || 0;
      });
      totalAccumulatedK = Math.round(totalAccumulatedK * 10) / 10;

      const playerEntries = scoreEntries.filter((s) => s.player_id === player.id);
      const lastUpdate = playerEntries.length ? playerEntries[0].created_at : player.created_at;
      const pendingCount = pendingEntries.filter((s) => s.player_id === player.id).length;
      const goalInfo = evaluatePlayerGoals(currentWeekTotalK, generalGoals);

      return {
        ...player,
        bossScores,
        currentWeekTotalK,
        totalAccumulatedK,
        lastUpdate,
        pendingCount,
        goalInfo,
        belowGoal: player.active && !goalInfo.hit1,
      };
    });

    return {
      clubSettings,
      generalGoals,
      cardCatalog,
      captains,
      players,
      memberPlayers,
      playerCards,
      playerStats,
      weeks,
      bosses,
      decks,
      bossDecks,
      scoreEntries,
      approvedEntries,
      pendingEntries,
      deckVotes,
      currentWeek,
      currentWeekBosses,
      minWeekPointsK,
      bestByPlayerBoss: latestByPlayerBoss,
    };
  },
};
