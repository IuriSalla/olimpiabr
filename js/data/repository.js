/**
 * CAMADA DE DADOS ABSTRATA (Repository Pattern) — Olímpia BR (Corrida do Clube).
 *
 * Inclui cache em memória com deduplicação de requisições e invalidação imediata
 * em qualquer escrita, garantindo navegação instantânea (0ms) entre páginas e abas
 * enquanto mantém sincronização real com o Supabase PostgreSQL.
 */

import { supabaseAdapter } from "./supabaseAdapter.js";
// import { mockAdapter } from "./mockAdapter.js";
import { evaluatePlayerGoals, getWeekStatus, setBossCatalogCache } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";

// Adaptador ativo: Supabase PostgreSQL real (troque por mockAdapter para testes offline)
const activeAdapter = supabaseAdapter;

// ============================================================================
// Cache em memória + deduplicação de requisições em voo
// ============================================================================
const CACHE_TTL_MS = {
  card_catalog: 120_000,
  captains: 120_000,
  default: 45_000,
};

const _cache = new Map(); // key -> { data, expiresAt }
const _inflight = new Map(); // key -> Promise
let _dashboardCtxCache = null;

function getCached(key, fetcher) {
  const now = Date.now();
  const hit = _cache.get(key);
  if (hit && hit.expiresAt > now) {
    return Promise.resolve(hit.data);
  }
  if (_inflight.has(key)) {
    return _inflight.get(key);
  }
  const ttl = CACHE_TTL_MS[key] || CACHE_TTL_MS.default;
  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      _cache.set(key, { data, expiresAt: Date.now() + ttl });
      _inflight.delete(key);
      return data;
    })
    .catch((err) => {
      _inflight.delete(key);
      throw err;
    });
  _inflight.set(key, promise);
  return promise;
}

function invalidate(...keys) {
  _dashboardCtxCache = null;
  if (keys.length === 0) {
    _cache.clear();
    return;
  }
  keys.forEach((k) => _cache.delete(k));
}

export const repository = {
  clearCache: () => invalidate(),

  // ---------------- SESSÃO / AUTENTICAÇÃO ----------------
  isGuestPlayerMode: () => activeAdapter.isGuestPlayerMode(),
  setGuestPlayerMode: (enabled) => activeAdapter.setGuestPlayerMode(enabled),
  getCurrentSessionPlayerId: () => activeAdapter.getCurrentSessionPlayerId(),
  setCurrentSessionPlayerId: (id) => activeAdapter.setCurrentSessionPlayerId(id),
  logoutSession: async () => {
    const res = await activeAdapter.logoutSession();
    invalidate();
    return res;
  },
  verifyAdminPassword: (password) => activeAdapter.verifyAdminPassword(password),
  updateAdminPassword: (newPassword) => activeAdapter.updateAdminPassword(newPassword),
  setPlayerFirstPassword: async (playerId, password) => {
    const ok = await activeAdapter.setPlayerFirstPassword(playerId, password);
    invalidate("players");
    return ok;
  },
  loginPlayerWithPassword: (playerId, password) =>
    activeAdapter.loginPlayerWithPassword(playerId, password),
  resetPlayerPassword: async (playerId) => {
    const saved = await activeAdapter.resetPlayerPassword(playerId);
    invalidate("players");
    return saved;
  },
  requestPlayerEmailOtp: (email) => activeAdapter.requestPlayerEmailOtp(email),
  verifyPlayerEmailOtp: async (payload) => {
    const player = await activeAdapter.verifyPlayerEmailOtp(payload);
    invalidate("players");
    return player;
  },

  // ---------------- CONFIGURAÇÕES DO CLUBE ----------------
  getClubSettings: () => getCached("club_settings", () => activeAdapter.getClubSettings()),
  updateClubSettings: async (patch) => {
    const updated = await activeAdapter.updateClubSettings(patch);
    invalidate("club_settings");
    _cache.set("club_settings", {
      data: updated,
      expiresAt: Date.now() + CACHE_TTL_MS.default,
    });
    return updated;
  },

  // ---------------- CATÁLOGO DE CARTAS & CAPITÃES ----------------
  getCardCatalog: () => getCached("card_catalog", () => activeAdapter.getCardCatalog()),
  upsertCard: async (card) => {
    const saved = await activeAdapter.upsertCard(card);
    invalidate("card_catalog");
    return saved;
  },
  deleteCard: async (cardId) => {
    const ok = await activeAdapter.deleteCard(cardId);
    invalidate("card_catalog", "player_cards");
    return ok;
  },
  getCaptains: () => getCached("captains", () => activeAdapter.getCaptains()),
  upsertCaptain: async (captain) => {
    const saved = await activeAdapter.upsertCaptain(captain);
    invalidate("captains");
    return saved;
  },
  deleteCaptain: async (captainId) => {
    const ok = await activeAdapter.deleteCaptain(captainId);
    invalidate("captains");
    return ok;
  },

  // ---------------- JOGADORES ----------------
  getPlayers: () => getCached("players", () => activeAdapter.getPlayers()),
  getPlayerById: async (id) => {
    const list = await repository.getPlayers();
    return list.find((p) => p.id === id) || null;
  },
  getPlayerCards: async (playerId = null) => {
    const list = await getCached("player_cards", () => activeAdapter.getPlayerCards());
    return playerId ? list.filter((pc) => pc.player_id === playerId) : list;
  },
  upsertPlayer: async (player) => {
    const saved = await activeAdapter.upsertPlayer(player);
    invalidate("players");
    return saved;
  },
  togglePlayerActive: async (playerId, active) => {
    const saved = await activeAdapter.togglePlayerActive(playerId, active);
    invalidate("players");
    return saved;
  },
  resetPlayerEmail: async (playerId) => {
    const saved = await activeAdapter.resetPlayerEmail(playerId);
    invalidate("players");
    return saved;
  },

  // ---------------- CATÁLOGO DE CHEFES, SEMANAS & CHEFES ----------------
  getBossCatalog: async () => {
    const list = await getCached("boss_catalog", () => activeAdapter.getBossCatalog());
    setBossCatalogCache(list);
    return list;
  },
  upsertBossCatalog: async (data) => {
    const saved = await activeAdapter.upsertBossCatalog(data);
    invalidate("boss_catalog");
    await repository.getBossCatalog();
    return saved;
  },
  deleteBossCatalog: async (bossKey) => {
    const ok = await activeAdapter.deleteBossCatalog(bossKey);
    invalidate("boss_catalog");
    await repository.getBossCatalog();
    return ok;
  },
  getWeeks: () => getCached("weeks", () => activeAdapter.getWeeks()),
  upsertWeek: async (week) => {
    const saved = await activeAdapter.upsertWeek(week);
    invalidate("weeks", "bosses");
    return saved;
  },
  deleteWeek: async (weekId) => {
    const ok = await activeAdapter.deleteWeek(weekId);
    invalidate("weeks", "bosses", "boss_decks", "deck_suggestions", "score_entries", "deck_votes");
    return ok;
  },
  getBosses: async (weekId = null) => {
    const list = await getCached("bosses", () => activeAdapter.getBosses());
    return weekId ? list.filter((b) => b.week_id === weekId) : list;
  },
  upsertBoss: async (boss) => {
    const saved = await activeAdapter.upsertBoss(boss);
    invalidate("bosses");
    return saved;
  },

  // ---------------- SUGESTÕES DE DECKS ----------------
  getDeckSuggestions: async (filters = {}) => {
    const all = await getCached("deck_suggestions", () => activeAdapter.getDeckSuggestions());
    let list = all;
    if (filters.bossId) list = list.filter((s) => s.boss_id === filters.bossId);
    if (filters.status) list = list.filter((s) => s.status === filters.status);
    return list;
  },
  submitDeckSuggestion: async (data) => {
    const saved = await activeAdapter.submitDeckSuggestion(data);
    invalidate("deck_suggestions");
    return saved;
  },
  reviewDeckSuggestion: async (suggestionId, status) => {
    const saved = await activeAdapter.reviewDeckSuggestion(suggestionId, status);
    invalidate("deck_suggestions", "decks", "boss_decks");
    return saved;
  },
  deleteDeckSuggestion: async (suggestionId) => {
    const ok = await activeAdapter.deleteDeckSuggestion(suggestionId);
    invalidate("deck_suggestions");
    return ok;
  },

  // ---------------- VÍDEOS DAS FASES ----------------
  getBossVideos: async (filters = {}) => {
    const all = await getCached("boss_videos", () => activeAdapter.getBossVideos());
    let list = all;
    if (filters.bossId) list = list.filter((v) => v.boss_id === filters.bossId);
    if (filters.status) list = list.filter((v) => v.status === filters.status);
    return list;
  },
  uploadBossVideoFile: (file, opts) => activeAdapter.uploadBossVideoFile(file, opts),
  uploadBossVideoToYoutube: (file, opts) => activeAdapter.uploadBossVideoToYoutube(file, opts),
  submitBossVideo: async (data) => {
    const saved = await activeAdapter.submitBossVideo(data);
    invalidate("boss_videos");
    return saved;
  },
  reviewBossVideo: async (videoId, status) => {
    const saved = await activeAdapter.reviewBossVideo(videoId, status);
    invalidate("boss_videos", "boss_video_links");
    return saved;
  },
  updateBossVideo: async (data) => {
    const saved = await activeAdapter.updateBossVideo(data);
    invalidate("boss_videos");
    return saved;
  },
  getBossVideoLinks: async (bossId = null) => {
    const list = await getCached("boss_video_links", () => activeAdapter.getBossVideoLinks());
    return bossId ? list.filter((l) => l.boss_id === bossId) : list;
  },
  setBossVideoLinks: async (bossId, orderedVideoIds) => {
    const saved = await activeAdapter.setBossVideoLinks(bossId, orderedVideoIds);
    invalidate("boss_video_links");
    return saved;
  },
  deleteBossVideo: async (videoId) => {
    const ok = await activeAdapter.deleteBossVideo(videoId);
    invalidate("boss_videos", "boss_video_links");
    return ok;
  },

  // ---------------- DECKS & VÍNCULOS ----------------
  listDecks: () => getCached("decks", () => activeAdapter.listDecks()),
  upsertDeck: async (deck) => {
    const saved = await activeAdapter.upsertDeck(deck);
    invalidate("decks");
    return saved;
  },
  deleteDeck: async (deckId) => {
    const ok = await activeAdapter.deleteDeck(deckId);
    invalidate("decks", "boss_decks", "deck_votes");
    return ok;
  },
  getBossDecks: async (bossId = null) => {
    const list = await getCached("boss_decks", () => activeAdapter.getBossDecks());
    return bossId ? list.filter((bd) => bd.boss_id === bossId) : list;
  },
  setBossDecks: async (bossId, orderedDeckIds) => {
    const saved = await activeAdapter.setBossDecks(bossId, orderedDeckIds);
    invalidate("boss_decks");
    return saved;
  },

  // ---------------- PONTUAÇÕES ----------------
  getScoreEntries: async (filters = {}) => {
    const all = await getCached("score_entries", () => activeAdapter.getScoreEntries());
    let list = all;
    if (filters.playerId) list = list.filter((s) => s.player_id === filters.playerId);
    if (filters.bossId) list = list.filter((s) => s.boss_id === filters.bossId);
    if (filters.status) list = list.filter((s) => s.status === filters.status);
    return list;
  },
  upsertScore: async (entry) => {
    const saved = await activeAdapter.upsertScore(entry);
    invalidate("score_entries");
    return saved;
  },
  reviewScore: async (entryId, review) => {
    const saved = await activeAdapter.reviewScore(entryId, review);
    invalidate("score_entries");
    return saved;
  },

  // ---------------- VOTOS ----------------
  getDeckVotes: async (filters = {}) => {
    const all = await getCached("deck_votes", () => activeAdapter.getDeckVotes());
    let list = all;
    if (filters.bossId) list = list.filter((v) => v.boss_id === filters.bossId);
    if (filters.playerId) list = list.filter((v) => v.player_id === filters.playerId);
    return list;
  },
  castVote: async (vote) => {
    const saved = await activeAdapter.castVote(vote);
    invalidate("deck_votes");
    return saved;
  },

  // ---------------- BACKUP ----------------
  exportAllData: () => activeAdapter.exportAllData(),
  importAllData: async (payload) => {
    const res = await activeAdapter.importAllData(payload);
    invalidate();
    return res;
  },
  resetDemoData: async () => {
    const res = await activeAdapter.resetDemoData();
    invalidate();
    return res;
  },

  /**
   * Snapshot consolidado para a Corrida de Pontos do Clube (com cache instantâneo).
   */
  async getDashboardContext() {
    const now = Date.now();
    if (_dashboardCtxCache && _dashboardCtxCache.expiresAt > now) {
      return _dashboardCtxCache.data;
    }

    const [
      clubSettings,
      cardCatalog,
      captains,
      bossCatalog,
      players,
      playerCards,
      weeks,
      bosses,
      decks,
      bossDecks,
      deckSuggestions,
      bossVideos,
      bossVideoLinks,
      scoreEntries,
      deckVotes,
    ] = await Promise.all([
      this.getClubSettings(),
      this.getCardCatalog(),
      this.getCaptains(),
      this.getBossCatalog(),
      this.getPlayers(),
      this.getPlayerCards(),
      this.getWeeks(),
      this.getBosses(),
      this.listDecks(),
      this.getBossDecks(),
      this.getDeckSuggestions(),
      this.getBossVideos(),
      this.getBossVideoLinks(),
      this.getScoreEntries(),
      this.getDeckVotes(),
    ]);

    setBossCatalogCache(bossCatalog);

    const enablePhaseVideosSupabase = Boolean(clubSettings.enable_phase_videos_supabase);
    const enablePhaseVideosYoutube = Boolean(clubSettings.enable_phase_videos_youtube);
    const featureFlags = {
      enablePlayerAuth: Boolean(clubSettings.enable_player_auth),
      enableRanking: Boolean(clubSettings.enable_ranking),
      enableScores: Boolean(clubSettings.enable_scores),
      enablePhaseVideosSupabase,
      enablePhaseVideosYoutube,
      enablePhaseVideos: enablePhaseVideosSupabase || enablePhaseVideosYoutube,
    };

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
    const pendingDeckSuggestions = deckSuggestions.filter((s) => s.status === "pending");
    const pendingBossVideos = bossVideos.filter((v) => v.status === "pending");

    const generalGoals = {
      goal_1_k: Number(clubSettings.goal_1_k) || 100,
      goal_2_k: Number(clubSettings.goal_2_k) || 180,
      goal_3_k: Number(clubSettings.goal_3_k) || 250,
    };
    const minWeekPointsK = generalGoals.goal_1_k;

    // Regra do clube: só conta a ÚLTIMA pontuação aprovada de cada chefe.
    const latestByPlayerBoss = new Map();
    approvedEntries.forEach((entry) => {
      const key = `${entry.player_id}::${entry.boss_id}`;
      if (!latestByPlayerBoss.has(key)) {
        latestByPlayerBoss.set(key, Number(entry.points_k) || 0);
      }
    });

    const bossByKeyCurrent = new Map(currentWeekBosses.map((b) => [b.boss_key, b]));
    const memberPlayers = players.filter((p) => !isAdmin(p));

    const playerStats = memberPlayers.map((player) => {
      const bossScores = {
        capn_beetlejuice: 0,
        queen_wasp: 0,
        golden_beetle: 0,
      };

      let currentWeekTotalK = 0;
      currentWeekBosses.forEach((bObj) => {
        const pts = latestByPlayerBoss.get(`${player.id}::${bObj.id}`) || 0;
        bossScores[bObj.boss_key] = pts;
        currentWeekTotalK += pts;
      });
      currentWeekTotalK = Math.round(currentWeekTotalK * 10) / 10;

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

    const ctx = {
      clubSettings,
      featureFlags,
      generalGoals,
      cardCatalog,
      captains,
      bossCatalog,
      players,
      memberPlayers,
      playerCards,
      playerStats,
      weeks,
      bosses,
      decks,
      bossDecks,
      deckSuggestions,
      pendingDeckSuggestions,
      bossVideos,
      bossVideoLinks,
      pendingBossVideos,
      scoreEntries,
      approvedEntries,
      pendingEntries,
      deckVotes,
      currentWeek,
      currentWeekBosses,
      minWeekPointsK,
      bestByPlayerBoss: latestByPlayerBoss,
    };

    _dashboardCtxCache = { data: ctx, expiresAt: Date.now() + CACHE_TTL_MS.default };
    return ctx;
  },
};
