/**
 * Adaptador MOCK (JSON + localStorage) — Olímpia BR (Corrida do Clube).
 */

import { createSeedData } from "./seed.js";
import { generateId, parsePointsK, validateDeckCards } from "../utils/sanitize.js";

const STORAGE_KEY = "olimpiabr_pof_v7";
const SESSION_KEY = "olimpiabr_pof_session_v7";

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        Array.isArray(parsed.players) &&
        Array.isArray(parsed.weeks) &&
        Array.isArray(parsed.bosses) &&
        Array.isArray(parsed.card_catalog)
      ) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Falha ao ler armazenamento local, restaurando base inicial:", err);
  }
  const seeded = createSeedData();
  saveDb(seeded);
  return seeded;
}

function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export const mockAdapter = {
  // ---------------- SESSÃO (LOGIN SIMULADO) ----------------
  async getCurrentSessionPlayerId() {
    const db = loadDb();
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved && db.players.some((p) => p.id === saved)) return saved;
    return null; // null => exibe tela de login [Jogador | Admin]
  },

  async setCurrentSessionPlayerId(playerId) {
    if (!playerId) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    localStorage.setItem(SESSION_KEY, playerId);
    return playerId;
  },

  async logoutSession() {
    localStorage.removeItem(SESSION_KEY);
    return true;
  },

  async verifyAdminPassword(password) {
    const db = loadDb();
    const expected = db.club_settings?.admin_password_mock || "olimpiabr-admin";
    return String(password || "") === String(expected);
  },

  async updateAdminPassword(newPassword) {
    const cleaned = String(newPassword || "").trim();
    if (cleaned.length < 4) {
      throw new Error("A senha de admin precisa ter pelo menos 4 caracteres.");
    }
    const db = loadDb();
    db.club_settings.admin_password_mock = cleaned;
    saveDb(db);
    return true;
  },

  // ---------------- CONFIGURAÇÕES DO CLUBE ----------------
  async getClubSettings() {
    return deepClone(loadDb().club_settings);
  },

  async updateClubSettings(patch) {
    const db = loadDb();
    const merged = { ...db.club_settings, ...patch };
    const g1 = Number(merged.goal_1_k);
    const g2 = Number(merged.goal_2_k);
    const g3 = Number(merged.goal_3_k);
    if (
      !Number.isFinite(g1) ||
      !Number.isFinite(g2) ||
      !Number.isFinite(g3) ||
      g1 <= 0 ||
      !(g1 < g2 && g2 < g3)
    ) {
      throw new Error("As metas gerais devem ser crescentes (Meta 1 < Meta 2 < Meta 3).");
    }
    db.club_settings = {
      ...merged,
      goal_1_k: g1,
      goal_2_k: g2,
      goal_3_k: g3,
    };
    saveDb(db);
    return deepClone(db.club_settings);
  },

  // ---------------- CATÁLOGO DE CARTAS (CRUD ADMIN) ----------------
  async getCardCatalog() {
    return deepClone(loadDb().card_catalog);
  },

  async upsertCard(cardData) {
    const db = loadDb();
    const namePt = String(cardData.name_pt || "").trim();
    const nameOrig = String(cardData.name || namePt).trim();
    if (!namePt) throw new Error("O nome da carta em português é obrigatório.");
    const cost = Number(cardData.cost);
    if (![3, 5, 8].includes(cost)) throw new Error("O custo da carta deve ser 3, 5 ou 8.");
    const rarity = ["R", "E", "L"].includes(cardData.rarity) ? cardData.rarity : "R";
    const tags = Array.isArray(cardData.tags) && cardData.tags.length ? cardData.tags : ["dano"];
    const variant = ["I", "II", "III"].includes(cardData.variant) ? cardData.variant : null;

    const payload = {
      name: nameOrig,
      name_pt: namePt,
      cost,
      rarity,
      tags,
      ability_text: String(cardData.ability_text || "").trim(),
      base_card_id: variant ? cardData.base_card_id || null : null,
      variant,
      image_url: cardData.image_url || null,
    };

    if (cardData.id) {
      const idx = db.card_catalog.findIndex((c) => c.id === cardData.id);
      if (idx === -1) throw new Error("Carta não encontrada.");
      db.card_catalog[idx] = { ...db.card_catalog[idx], ...payload };
      saveDb(db);
      return deepClone(db.card_catalog[idx]);
    }

    const created = {
      id: generateId(`c${cost}`),
      ...payload,
    };
    db.card_catalog.unshift(created);
    saveDb(db);
    return deepClone(created);
  },

  async deleteCard(cardId) {
    const db = loadDb();
    const inUse = db.decks.some(
      (d) =>
        (d.cards_cost3 || []).includes(cardId) ||
        (d.cards_cost5 || []).includes(cardId) ||
        (d.cards_cost8 || []).includes(cardId)
    );
    if (inUse) {
      throw new Error(
        "Esta carta está em uso em um ou mais decks montados. Edite os decks antes de removê-la."
      );
    }
    db.card_catalog = db.card_catalog.filter((c) => c.id !== cardId);
    db.player_cards = (db.player_cards || []).filter((pc) => pc.card_id !== cardId);
    saveDb(db);
    return true;
  },

  // ---------------- CATÁLOGO DE CAPITÃES (CRUD ADMIN) ----------------
  async getCaptains() {
    return deepClone(loadDb().captains || []);
  },

  async upsertCaptain(captainData) {
    const db = loadDb();
    db.captains = db.captains || [];
    const namePt = String(captainData.name_pt || "").trim();
    const nameOrig = String(captainData.name || namePt).trim();
    if (!namePt) throw new Error("O nome do capitão é obrigatório.");
    const rarity = ["R", "E", "L"].includes(captainData.rarity) ? captainData.rarity : "L";

    const payload = {
      name: nameOrig,
      name_pt: namePt,
      rarity,
      ability_text: String(captainData.ability_text || "").trim(),
      image_url: captainData.image_url || null,
    };

    if (captainData.id) {
      const idx = db.captains.findIndex((c) => c.id === captainData.id);
      if (idx === -1) throw new Error("Capitão não encontrado.");
      db.captains[idx] = { ...db.captains[idx], ...payload };
      saveDb(db);
      return deepClone(db.captains[idx]);
    }

    const created = { id: generateId("cap"), ...payload };
    db.captains.unshift(created);
    saveDb(db);
    return deepClone(created);
  },

  async deleteCaptain(captainId) {
    const db = loadDb();
    db.captains = (db.captains || []).filter((c) => c.id !== captainId);
    saveDb(db);
    return true;
  },

  // ---------------- JOGADORES ----------------
  async getPlayers() {
    return deepClone(loadDb().players);
  },

  async getPlayerById(id) {
    const found = loadDb().players.find((p) => p.id === id);
    return found ? deepClone(found) : null;
  },

  async getPlayerCards(playerId = null) {
    const list = loadDb().player_cards || [];
    return deepClone(playerId ? list.filter((pc) => pc.player_id === playerId) : list);
  },

  async upsertPlayer(playerData) {
    const db = loadDb();
    const nickname = String(playerData.nickname || "").trim();
    if (!nickname) throw new Error("O apelido do jogador é obrigatório.");

    if (playerData.id) {
      const idx = db.players.findIndex((p) => p.id === playerData.id);
      if (idx === -1) throw new Error("Jogador não encontrado.");
      db.players[idx] = {
        ...db.players[idx],
        nickname,
        role: playerData.role || db.players[idx].role,
        trophies: Math.max(0, Number(playerData.trophies) || 0),
        account_power_pct: Math.max(100, Number(playerData.account_power_pct) || 100),
        active: typeof playerData.active === "boolean" ? playerData.active : db.players[idx].active,
      };
      saveDb(db);
      return deepClone(db.players[idx]);
    }

    const exists = db.players.find(
      (p) => p.nickname.toLowerCase() === nickname.toLowerCase()
    );
    if (exists) {
      throw new Error(`Já existe um jogador com o apelido "${nickname}".`);
    }

    const created = {
      id: generateId("pl"),
      nickname,
      role: playerData.role || "membro",
      trophies: Math.max(0, Number(playerData.trophies) || 550),
      account_power_pct: Math.max(100, Number(playerData.account_power_pct) || 200),
      active: playerData.active !== false,
      created_at: new Date().toISOString(),
    };
    db.players.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async togglePlayerActive(playerId, active) {
    const db = loadDb();
    const player = db.players.find((p) => p.id === playerId);
    if (!player) throw new Error("Jogador não encontrado.");
    player.active = Boolean(active);
    saveDb(db);
    return deepClone(player);
  },

  // ---------------- SEMANAS & CHEFES ----------------
  async getWeeks() {
    return deepClone(loadDb().weeks).sort(
      (a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime()
    );
  },

  async upsertWeek(weekData) {
    const db = loadDb();
    const label = String(weekData.label || "").trim();
    if (!label) throw new Error("O nome da semana é obrigatório.");

    if (weekData.id) {
      const idx = db.weeks.findIndex((w) => w.id === weekData.id);
      if (idx === -1) throw new Error("Semana não encontrada.");
      db.weeks[idx] = {
        ...db.weeks[idx],
        label,
        start_at: weekData.start_at,
        end_at: weekData.end_at,
        status: weekData.status || "upcoming",
        min_points_k: Math.max(0, Number(weekData.min_points_k) || 150),
      };
      saveDb(db);
      return deepClone(db.weeks[idx]);
    }

    const created = {
      id: generateId("wk"),
      label,
      start_at: weekData.start_at,
      end_at: weekData.end_at,
      status: weekData.status || "upcoming",
      min_points_k: Math.max(0, Number(weekData.min_points_k) || 150),
    };
    db.weeks.push(created);

    const defaultBosses = [
      { boss_key: "capn_beetlejuice", order: 1 },
      { boss_key: "queen_wasp", order: 2 },
      { boss_key: "golden_beetle", order: 3 },
    ];
    defaultBosses.forEach((b) => {
      db.bosses.push({
        id: generateId("bs"),
        week_id: created.id,
        boss_key: b.boss_key,
        modifier_name: "Modificador a definir",
        modifier_text: "Descreva a regra semanal deste chefe.",
        how_to_win: "Quebre o escudo do chefe e proteja a vida do Capitão.",
        order: b.order,
      });
    });

    saveDb(db);
    return deepClone(created);
  },

  async deleteWeek(weekId) {
    const db = loadDb();
    const removedBossIds = new Set(
      db.bosses.filter((b) => b.week_id === weekId).map((b) => b.id)
    );
    db.weeks = db.weeks.filter((w) => w.id !== weekId);
    db.bosses = db.bosses.filter((b) => b.week_id !== weekId);
    db.boss_decks = db.boss_decks.filter((bd) => !removedBossIds.has(bd.boss_id));
    db.score_entries = db.score_entries.filter((s) => !removedBossIds.has(s.boss_id));
    db.deck_votes = db.deck_votes.filter((v) => !removedBossIds.has(v.boss_id));
    saveDb(db);
    return true;
  },

  async getBosses(weekId = null) {
    const list = loadDb().bosses;
    const filtered = weekId ? list.filter((b) => b.week_id === weekId) : list;
    return deepClone(filtered).sort((a, b) => a.order - b.order);
  },

  async upsertBoss(bossData) {
    const db = loadDb();
    if (!bossData.id) throw new Error("Identificador do chefe é obrigatório.");
    const idx = db.bosses.findIndex((b) => b.id === bossData.id);
    if (idx === -1) throw new Error("Chefe não encontrado.");

    db.bosses[idx] = {
      ...db.bosses[idx],
      modifier_name: String(bossData.modifier_name || "").trim(),
      modifier_text: String(bossData.modifier_text || "").trim(),
      how_to_win: String(bossData.how_to_win || "").trim(),
    };
    saveDb(db);
    return deepClone(db.bosses[idx]);
  },

  // ---------------- DECKS & VÍNCULOS ----------------
  async listDecks() {
    return deepClone(loadDb().decks);
  },

  async upsertDeck(deckData) {
    const db = loadDb();
    const name = String(deckData.name || "").trim();
    if (!name) throw new Error("O nome do deck é obrigatório.");

    const validation = validateDeckCards(
      deckData.cards_cost3,
      deckData.cards_cost5,
      deckData.cards_cost8,
      db.card_catalog
    );
    if (!validation.valid) throw new Error(validation.error);

    const payload = {
      name,
      tier: deckData.tier || "intermediario",
      cards_cost3: [...deckData.cards_cost3],
      cards_cost5: [...deckData.cards_cost5],
      cards_cost8: [...deckData.cards_cost8],
      strategy: String(deckData.strategy || "").trim(),
      how_to_play: String(deckData.how_to_play || "").trim(),
      difficulty: deckData.difficulty || "medio",
      source_note: String(deckData.source_note || "").trim(),
      author: String(deckData.author || "").trim(),
    };

    if (deckData.id) {
      const idx = db.decks.findIndex((d) => d.id === deckData.id);
      if (idx === -1) throw new Error("Deck não encontrado.");
      db.decks[idx] = { ...db.decks[idx], ...payload };
      saveDb(db);
      return deepClone(db.decks[idx]);
    }

    const created = { id: generateId("dk"), ...payload };
    db.decks.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async deleteDeck(deckId) {
    const db = loadDb();
    db.decks = db.decks.filter((d) => d.id !== deckId);
    db.boss_decks = db.boss_decks.filter((bd) => bd.deck_id !== deckId);
    db.deck_votes = db.deck_votes.filter((v) => v.deck_id !== deckId);
    saveDb(db);
    return true;
  },

  async getBossDecks(bossId = null) {
    const list = loadDb().boss_decks;
    const filtered = bossId ? list.filter((bd) => bd.boss_id === bossId) : list;
    return deepClone(filtered).sort((a, b) => a.priority - b.priority);
  },

  async setBossDecks(bossId, orderedDeckIds) {
    const db = loadDb();
    db.boss_decks = db.boss_decks.filter((bd) => bd.boss_id !== bossId);
    orderedDeckIds.forEach((deckId, idx) => {
      db.boss_decks.push({
        id: generateId("bd"),
        boss_id: bossId,
        deck_id: deckId,
        priority: idx + 1,
      });
    });
    saveDb(db);
    return this.getBossDecks(bossId);
  },

  // ---------------- PONTUAÇÕES ----------------
  async getScoreEntries(filters = {}) {
    let list = loadDb().score_entries;
    if (filters.playerId) list = list.filter((s) => s.player_id === filters.playerId);
    if (filters.bossId) list = list.filter((s) => s.boss_id === filters.bossId);
    if (filters.status) list = list.filter((s) => s.status === filters.status);
    return deepClone(list).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  async upsertScore({
    id = null,
    player_id,
    boss_id,
    points_k,
    deck_id = null,
    hp_lost_note = "",
    note = "",
    screenshot_url = null,
  }) {
    const db = loadDb();
    const parsedK = parsePointsK(points_k);
    if (parsedK === null) {
      throw new Error('Pontuação inválida. Digite em K (ex.: "62" ou "62000").');
    }

    const now = new Date().toISOString();
    if (id) {
      const idx = db.score_entries.findIndex((s) => s.id === id && s.player_id === player_id);
      if (idx === -1) throw new Error("Lançamento não encontrado para edição.");
      db.score_entries[idx] = {
        ...db.score_entries[idx],
        boss_id,
        points_k: parsedK,
        deck_id: deck_id || null,
        hp_lost_note: String(hp_lost_note || "").trim(),
        note: String(note || "").trim(),
        screenshot_url: screenshot_url || null,
        status: "pending",
        reviewed_by: null,
        created_at: now,
      };
      saveDb(db);
      return deepClone(db.score_entries[idx]);
    }

    const created = {
      id: generateId("sc"),
      player_id,
      boss_id,
      points_k: parsedK,
      deck_id: deck_id || null,
      hp_lost_note: String(hp_lost_note || "").trim(),
      note: String(note || "").trim(),
      screenshot_url: screenshot_url || null,
      status: "pending",
      created_at: now,
      reviewed_by: null,
    };
    db.score_entries.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async reviewScore(entryId, { status, points_k, reviewed_by, note }) {
    const db = loadDb();
    const idx = db.score_entries.findIndex((s) => s.id === entryId);
    if (idx === -1) throw new Error("Lançamento não encontrado.");
    if (!["approved", "rejected"].includes(status)) {
      throw new Error("Situação de revisão inválida.");
    }

    const current = db.score_entries[idx];
    let finalK = current.points_k;
    if (points_k !== undefined && points_k !== null && points_k !== "") {
      const parsed = parsePointsK(points_k);
      if (parsed === null) throw new Error("Pontuação revisada inválida.");
      finalK = parsed;
    }

    db.score_entries[idx] = {
      ...current,
      points_k: finalK,
      note: note !== undefined ? String(note).trim() : current.note,
      status,
      reviewed_by,
    };
    saveDb(db);
    return deepClone(db.score_entries[idx]);
  },

  // ---------------- VOTOS ----------------
  async getDeckVotes(filters = {}) {
    let list = loadDb().deck_votes;
    if (filters.bossId) list = list.filter((v) => v.boss_id === filters.bossId);
    if (filters.playerId) list = list.filter((v) => v.player_id === filters.playerId);
    return deepClone(list);
  },

  async castVote({ player_id, boss_id, deck_id }) {
    const db = loadDb();
    const now = new Date().toISOString();
    const idx = db.deck_votes.findIndex(
      (v) => v.player_id === player_id && v.boss_id === boss_id
    );

    if (idx !== -1) {
      db.deck_votes[idx] = {
        ...db.deck_votes[idx],
        deck_id,
        created_at: now,
      };
      saveDb(db);
      return deepClone(db.deck_votes[idx]);
    }

    const created = {
      id: generateId("vt"),
      player_id,
      boss_id,
      deck_id,
      created_at: now,
    };
    db.deck_votes.push(created);
    saveDb(db);
    return deepClone(created);
  },

  // ---------------- BACKUP / RESTAURAÇÃO ----------------
  async exportAllData() {
    return deepClone(loadDb());
  },

  async importAllData(payload) {
    if (
      !payload ||
      !Array.isArray(payload.players) ||
      !Array.isArray(payload.weeks) ||
      !Array.isArray(payload.bosses) ||
      !Array.isArray(payload.decks)
    ) {
      throw new Error("Arquivo inválido. É esperado um backup JSON completo do clube.");
    }
    const base = createSeedData();
    const normalized = {
      version: 7,
      club_settings: { ...base.club_settings, ...(payload.club_settings || {}) },
      card_catalog:
        Array.isArray(payload.card_catalog) && payload.card_catalog.length
          ? payload.card_catalog
          : base.card_catalog,
      captains: Array.isArray(payload.captains) ? payload.captains : [],
      players: payload.players,
      player_cards: Array.isArray(payload.player_cards) ? payload.player_cards : [],
      weeks: payload.weeks,
      bosses: payload.bosses,
      decks: payload.decks,
      boss_decks: Array.isArray(payload.boss_decks) ? payload.boss_decks : [],
      score_entries: Array.isArray(payload.score_entries) ? payload.score_entries : [],
      deck_votes: Array.isArray(payload.deck_votes) ? payload.deck_votes : [],
    };
    saveDb(normalized);
    return deepClone(normalized);
  },

  async resetDemoData() {
    const fresh = createSeedData();
    saveDb(fresh);
    localStorage.removeItem(SESSION_KEY);
    return deepClone(fresh);
  },
};
