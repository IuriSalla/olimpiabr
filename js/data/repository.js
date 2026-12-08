/**
 * CAMADA DE DADOS ABSTRATA (Repository Pattern)
 *
 * Todas as páginas e componentes importam exclusivamente este módulo.
 *
 * PONTO DE TROCA PARA SUPABASE:
 * Quando o backend Supabase estiver configurado, basta alterar a constante
 * `activeAdapter` abaixo de `mockAdapter` para `supabaseAdapter`, sem precisar
 * modificar as páginas da aplicação.
 */

import { mockAdapter } from "./mockAdapter.js";
// import { supabaseAdapter } from "./supabaseAdapter.js";
import { getPhaseStatus } from "../utils/sanitize.js";

const activeAdapter = mockAdapter;
// const activeAdapter = supabaseAdapter;

export const repository = {
  // Sessão / Autenticação
  getCurrentSessionPlayerId: () => activeAdapter.getCurrentSessionPlayerId(),
  setCurrentSessionPlayerId: (playerId) => activeAdapter.setCurrentSessionPlayerId(playerId),

  // Configurações do Clã
  getClanSettings: () => activeAdapter.getClanSettings(),
  updateClanSettings: (patch) => activeAdapter.updateClanSettings(patch),

  // Jogadores
  getPlayers: () => activeAdapter.getPlayers(),
  getPlayerById: (id) => activeAdapter.getPlayerById(id),
  upsertPlayer: (player) => activeAdapter.upsertPlayer(player),
  togglePlayerActive: (playerId, active) => activeAdapter.togglePlayerActive(playerId, active),
  getPlayerTrophyHistory: (playerId) => activeAdapter.getPlayerTrophyHistory(playerId),

  // Guerras e Fases
  getWars: () => activeAdapter.getWars(),
  upsertWar: (war) => activeAdapter.upsertWar(war),
  deleteWar: (warId) => activeAdapter.deleteWar(warId),

  getPhases: () => activeAdapter.getPhases(),
  getPhasesByWar: (warId) => activeAdapter.getPhasesByWar(warId),
  upsertPhase: (phase) => activeAdapter.upsertPhase(phase),
  deletePhase: (phaseId) => activeAdapter.deletePhase(phaseId),

  // Decks e Vínculos por Fase
  listDecks: () => activeAdapter.listDecks(),
  upsertDeck: (deck) => activeAdapter.upsertDeck(deck),
  deleteDeck: (deckId) => activeAdapter.deleteDeck(deckId),
  getPhaseDecks: (phaseId = null) => activeAdapter.getPhaseDecks(phaseId),
  setPhaseDecks: (phaseId, orderedDeckIds) => activeAdapter.setPhaseDecks(phaseId, orderedDeckIds),

  // Pontuações e Aprovações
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
   * Utilitário de domínio: carrega um snapshot consolidado do estado atual
   * (guerra ativa, fase ativa, pontuações agregadas por jogador) para reduzir
   * código repetido nas páginas.
   */
  async getDashboardContext() {
    const [clan, players, wars, phases, decks, phaseDecks, scoreEntries, deckVotes] =
      await Promise.all([
        this.getClanSettings(),
        this.getPlayers(),
        this.getWars(),
        this.getPhases(),
        this.listDecks(),
        this.getPhaseDecks(),
        this.getScoreEntries(),
        this.getDeckVotes(),
      ]);

    const currentWar =
      wars.find((w) => w.status === "active") ||
      [...wars].sort((a, b) => new Date(b.start_at) - new Date(a.start_at))[0] ||
      null;

    const currentWarPhases = currentWar
      ? phases.filter((ph) => ph.war_id === currentWar.id).sort((a, b) => a.order - b.order)
      : [];

    const activePhase =
      currentWarPhases.find((ph) => getPhaseStatus(ph) === "active") ||
      currentWarPhases.find((ph) => getPhaseStatus(ph) === "upcoming") ||
      currentWarPhases[currentWarPhases.length - 1] ||
      null;

    const currentWarPhaseIds = new Set(currentWarPhases.map((p) => p.id));
    const approvedEntries = scoreEntries.filter((s) => s.status === "approved");
    const pendingEntries = scoreEntries.filter((s) => s.status === "pending");

    const minPointsGoal = currentWar?.min_points_goal ?? clan.default_min_points_goal ?? 2500;

    // Agregar métricas por jogador
    const playerStats = players.map((player) => {
      const playerApproved = approvedEntries.filter((s) => s.player_id === player.id);
      const currentWarPoints = playerApproved
        .filter((s) => currentWarPhaseIds.has(s.phase_id))
        .reduce((acc, s) => acc + Number(s.points || 0), 0);
      const totalPoints = playerApproved.reduce((acc, s) => acc + Number(s.points || 0), 0);

      const playerEntries = scoreEntries.filter((s) => s.player_id === player.id);
      const lastUpdate = playerEntries.length ? playerEntries[0].created_at : player.created_at;
      const pendingCount = pendingEntries.filter((s) => s.player_id === player.id).length;

      return {
        ...player,
        currentWarPoints,
        totalPoints,
        lastUpdate,
        pendingCount,
        belowGoal: player.active && currentWarPoints < minPointsGoal,
      };
    });

    return {
      clan,
      players,
      playerStats,
      wars,
      phases,
      decks,
      phaseDecks,
      scoreEntries,
      approvedEntries,
      pendingEntries,
      deckVotes,
      currentWar,
      currentWarPhases,
      activePhase,
      minPointsGoal,
    };
  },
};
