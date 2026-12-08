/**
 * Adaptador MOCK (JSON em memória + persistência em localStorage).
 *
 * Implementa a mesma interface assíncrona que o `supabaseAdapter.js` implementará.
 * Assim, toda a UI consome apenas `repository.js` sem saber de onde vêm os dados.
 */

import { createSeedData } from "./seed.js";
import { generateId } from "../utils/sanitize.js";

const STORAGE_KEY = "olimpiabr_pof_mock_db_v2";
const SESSION_KEY = "olimpiabr_pof_mock_session_player_id_v2";

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.players) && Array.isArray(parsed.wars)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Falha ao ler localStorage, restaurando dados iniciais:", err);
  }
  const seeded = createSeedData();
  saveDb(seeded);
  return seeded;
}

function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export const mockAdapter = {
  // ---------------- SESSÃO (MOCK) ----------------
  async getCurrentSessionPlayerId() {
    const db = loadDb();
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved && db.players.some((p) => p.id === saved)) {
      return saved;
    }
    const defaultId = db.players[0]?.id ?? null;
    if (defaultId) localStorage.setItem(SESSION_KEY, defaultId);
    return defaultId;
  },

  async setCurrentSessionPlayerId(playerId) {
    localStorage.setItem(SESSION_KEY, playerId);
    return playerId;
  },

  // ---------------- CONFIGURAÇÕES DO CLÃ ----------------
  async getClanSettings() {
    const db = loadDb();
    return deepClone(db.clan);
  },

  async updateClanSettings(patch) {
    const db = loadDb();
    db.clan = { ...db.clan, ...patch };
    saveDb(db);
    return deepClone(db.clan);
  },

  // ---------------- PLAYERS ----------------
  async getPlayers() {
    const db = loadDb();
    return deepClone(db.players);
  },

  async getPlayerById(id) {
    const db = loadDb();
    const found = db.players.find((p) => p.id === id);
    return found ? deepClone(found) : null;
  },

  async upsertPlayer(playerData) {
    const db = loadDb();
    const now = new Date().toISOString();
    const nickname = String(playerData.nickname || "").trim();
    if (!nickname) throw new Error("O apelido do jogador é obrigatório.");

    if (playerData.id) {
      const idx = db.players.findIndex((p) => p.id === playerData.id);
      if (idx === -1) throw new Error("Jogador não encontrado.");
      const updated = {
        ...db.players[idx],
        nickname,
        role: playerData.role || db.players[idx].role,
        level: Number(playerData.level) || 1,
        trophies: Math.max(0, Number(playerData.trophies) || 0),
        active: typeof playerData.active === "boolean" ? playerData.active : db.players[idx].active,
      };
      db.players[idx] = updated;

      // Atualiza ponto atual no histórico de troféus
      if (db.trophy_history?.[updated.id]?.length) {
        const hist = db.trophy_history[updated.id];
        hist[hist.length - 1] = {
          ...hist[hist.length - 1],
          date: now,
          trophies: updated.trophies,
        };
      }

      saveDb(db);
      return deepClone(updated);
    }

    const created = {
      id: generateId("pl"),
      nickname,
      role: playerData.role || "membro",
      level: Math.max(1, Number(playerData.level) || 1),
      trophies: Math.max(0, Number(playerData.trophies) || 0),
      active: playerData.active !== false,
      created_at: now,
    };
    db.players.push(created);
    db.trophy_history = db.trophy_history || {};
    db.trophy_history[created.id] = [
      { label: "Entrada", date: now, trophies: created.trophies },
    ];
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

  async getPlayerTrophyHistory(playerId) {
    const db = loadDb();
    return deepClone(db.trophy_history?.[playerId] || []);
  },

  // ---------------- WARS ----------------
  async getWars() {
    const db = loadDb();
    return deepClone(db.wars);
  },

  async upsertWar(warData) {
    const db = loadDb();
    const name = String(warData.name || "").trim();
    if (!name) throw new Error("Nome da guerra é obrigatório.");

    if (warData.id) {
      const idx = db.wars.findIndex((w) => w.id === warData.id);
      if (idx === -1) throw new Error("Guerra não encontrada.");
      const updated = {
        ...db.wars[idx],
        name,
        start_at: warData.start_at,
        end_at: warData.end_at,
        status: warData.status || "upcoming",
        min_points_goal: Math.max(0, Number(warData.min_points_goal) || 2500),
      };
      db.wars[idx] = updated;
      saveDb(db);
      return deepClone(updated);
    }

    const created = {
      id: generateId("war"),
      name,
      start_at: warData.start_at,
      end_at: warData.end_at,
      status: warData.status || "upcoming",
      min_points_goal: Math.max(0, Number(warData.min_points_goal) || 2500),
    };
    db.wars.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async deleteWar(warId) {
    const db = loadDb();
    const removedPhaseIds = new Set(
      db.phases.filter((ph) => ph.war_id === warId).map((ph) => ph.id)
    );
    db.wars = db.wars.filter((w) => w.id !== warId);
    db.phases = db.phases.filter((ph) => ph.war_id !== warId);
    db.phase_decks = db.phase_decks.filter((pd) => !removedPhaseIds.has(pd.phase_id));
    db.score_entries = db.score_entries.filter((sc) => !removedPhaseIds.has(sc.phase_id));
    db.deck_votes = db.deck_votes.filter((v) => !removedPhaseIds.has(v.phase_id));
    saveDb(db);
    return true;
  },

  // ---------------- PHASES ----------------
  async getPhases() {
    const db = loadDb();
    return deepClone(db.phases).sort((a, b) => a.order - b.order);
  },

  async getPhasesByWar(warId) {
    const db = loadDb();
    return deepClone(db.phases.filter((ph) => ph.war_id === warId)).sort(
      (a, b) => a.order - b.order
    );
  },

  async upsertPhase(phaseData) {
    const db = loadDb();
    const name = String(phaseData.name || "").trim();
    if (!name) throw new Error("Nome da fase é obrigatório.");
    if (!phaseData.war_id) throw new Error("Selecione uma guerra.");

    if (phaseData.id) {
      const idx = db.phases.findIndex((ph) => ph.id === phaseData.id);
      if (idx === -1) throw new Error("Fase não encontrada.");
      const updated = {
        ...db.phases[idx],
        war_id: phaseData.war_id,
        name,
        order: Math.max(1, Number(phaseData.order) || 1),
        start_at: phaseData.start_at,
        end_at: phaseData.end_at,
        objective: String(phaseData.objective || "").trim(),
      };
      db.phases[idx] = updated;
      saveDb(db);
      return deepClone(updated);
    }

    const existingInWar = db.phases.filter((ph) => ph.war_id === phaseData.war_id);
    const nextOrder = existingInWar.length
      ? Math.max(...existingInWar.map((p) => p.order)) + 1
      : 1;

    const created = {
      id: generateId("ph"),
      war_id: phaseData.war_id,
      name,
      order: Math.max(1, Number(phaseData.order) || nextOrder),
      start_at: phaseData.start_at,
      end_at: phaseData.end_at,
      objective: String(phaseData.objective || "").trim(),
    };
    db.phases.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async deletePhase(phaseId) {
    const db = loadDb();
    db.phases = db.phases.filter((ph) => ph.id !== phaseId);
    db.phase_decks = db.phase_decks.filter((pd) => pd.phase_id !== phaseId);
    db.score_entries = db.score_entries.filter((sc) => sc.phase_id !== phaseId);
    db.deck_votes = db.deck_votes.filter((v) => v.phase_id !== phaseId);
    saveDb(db);
    return true;
  },

  // ---------------- DECKS & PHASE_DECKS ----------------
  async listDecks() {
    const db = loadDb();
    return deepClone(db.decks);
  },

  async upsertDeck(deckData) {
    const db = loadDb();
    const name = String(deckData.name || "").trim();
    if (!name) throw new Error("Nome do deck é obrigatório.");
    const cards = Array.isArray(deckData.cards)
      ? deckData.cards.map((c) => String(c).trim()).filter(Boolean)
      : [];
    if (cards.length === 0) throw new Error("Informe pelo menos uma planta/carta.");

    if (deckData.id) {
      const idx = db.decks.findIndex((d) => d.id === deckData.id);
      if (idx === -1) throw new Error("Deck não encontrado.");
      const updated = {
        ...db.decks[idx],
        name,
        cards,
        strategy: String(deckData.strategy || "").trim(),
        notes: String(deckData.notes || "").trim(),
        difficulty: deckData.difficulty || "medio",
      };
      db.decks[idx] = updated;
      saveDb(db);
      return deepClone(updated);
    }

    const created = {
      id: generateId("dk"),
      name,
      cards,
      strategy: String(deckData.strategy || "").trim(),
      notes: String(deckData.notes || "").trim(),
      difficulty: deckData.difficulty || "medio",
    };
    db.decks.push(created);
    saveDb(db);
    return deepClone(created);
  },

  async deleteDeck(deckId) {
    const db = loadDb();
    db.decks = db.decks.filter((d) => d.id !== deckId);
    db.phase_decks = db.phase_decks.filter((pd) => pd.deck_id !== deckId);
    db.deck_votes = db.deck_votes.filter((v) => v.deck_id !== deckId);
    saveDb(db);
    return true;
  },

  async getPhaseDecks(phaseId = null) {
    const db = loadDb();
    const list = phaseId
      ? db.phase_decks.filter((pd) => pd.phase_id === phaseId)
      : db.phase_decks;
    return deepClone(list).sort((a, b) => a.priority - b.priority);
  },

  /**
   * Substitui a lista ordenada de decks recomendados de uma fase.
   * @param {string} phaseId
   * @param {string[]} orderedDeckIds
   */
  async setPhaseDecks(phaseId, orderedDeckIds) {
    const db = loadDb();
    db.phase_decks = db.phase_decks.filter((pd) => pd.phase_id !== phaseId);
    orderedDeckIds.forEach((deckId, idx) => {
      db.phase_decks.push({
        id: generateId("pd"),
        phase_id: phaseId,
        deck_id: deckId,
        priority: idx + 1,
      });
    });
    saveDb(db);
    return this.getPhaseDecks(phaseId);
  },

  // ---------------- SCORE ENTRIES ----------------
  async getScoreEntries(filters = {}) {
    const db = loadDb();
    let list = db.score_entries;
    if (filters.playerId) list = list.filter((s) => s.player_id === filters.playerId);
    if (filters.phaseId) list = list.filter((s) => s.phase_id === filters.phaseId);
    if (filters.status) list = list.filter((s) => s.status === filters.status);
    return deepClone(list).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  /**
   * Envia ou atualiza uma pontuação pendente do jogador em uma fase.
   * Se já existir um lançamento pendente daquele jogador naquela fase, atualiza-o;
   * caso contrário cria um novo registro com status 'pending'.
   */
  async upsertScore({ player_id, phase_id, points, note = "", proof_url = null }) {
    const db = loadDb();
    const parsedPoints = Number(points);
    if (!Number.isFinite(parsedPoints) || parsedPoints < 0) {
      throw new Error("Informe uma pontuação válida (número maior ou igual a zero).");
    }

    const now = new Date().toISOString();
    const existingPendingIdx = db.score_entries.findIndex(
      (s) => s.player_id === player_id && s.phase_id === phase_id && s.status === "pending"
    );

    if (existingPendingIdx !== -1) {
      const updated = {
        ...db.score_entries[existingPendingIdx],
        points: Math.round(parsedPoints),
        note: String(note || "").trim(),
        proof_url: proof_url || null,
        created_at: now,
      };
      db.score_entries[existingPendingIdx] = updated;
      saveDb(db);
      return deepClone(updated);
    }

    const created = {
      id: generateId("sc"),
      player_id,
      phase_id,
      points: Math.round(parsedPoints),
      note: String(note || "").trim(),
      proof_url: proof_url || null,
      status: "pending",
      created_at: now,
      reviewed_by: null,
    };
    db.score_entries.push(created);
    saveDb(db);
    return deepClone(created);
  },

  /**
   * Aprova ou rejeita uma pontuação pendente (com edição opcional de valor).
   */
  async reviewScore(entryId, { status, points, reviewed_by, note }) {
    const db = loadDb();
    const idx = db.score_entries.findIndex((s) => s.id === entryId);
    if (idx === -1) throw new Error("Lançamento de pontuação não encontrado.");
    if (!["approved", "rejected"].includes(status)) {
      throw new Error("Status de revisão inválido.");
    }

    const current = db.score_entries[idx];
    const finalPoints =
      points !== undefined && points !== null && points !== ""
        ? Math.max(0, Math.round(Number(points)))
        : current.points;

    // Se aprovado, substitui eventual pontuação aprovada anterior do mesmo jogador na mesma fase
    // para que a pontuação da fase reflita o valor atualizado pelo jogador.
    if (status === "approved") {
      db.score_entries = db.score_entries.filter(
        (s) =>
          s.id === entryId ||
          !(
            s.player_id === current.player_id &&
            s.phase_id === current.phase_id &&
            s.status === "approved"
          )
      );
    }

    const targetIdx = db.score_entries.findIndex((s) => s.id === entryId);
    db.score_entries[targetIdx] = {
      ...current,
      points: finalPoints,
      note: note !== undefined ? String(note).trim() : current.note,
      status,
      reviewed_by,
    };

    saveDb(db);
    return deepClone(db.score_entries[targetIdx]);
  },

  // ---------------- DECK VOTES ----------------
  async getDeckVotes(filters = {}) {
    const db = loadDb();
    let list = db.deck_votes;
    if (filters.phaseId) list = list.filter((v) => v.phase_id === filters.phaseId);
    if (filters.playerId) list = list.filter((v) => v.player_id === filters.playerId);
    return deepClone(list);
  },

  /**
   * Registra ou altera o voto de deck de um jogador em uma fase (unique player_id + phase_id).
   */
  async castVote({ player_id, phase_id, deck_id }) {
    const db = loadDb();
    const now = new Date().toISOString();
    const idx = db.deck_votes.findIndex(
      (v) => v.player_id === player_id && v.phase_id === phase_id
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
      phase_id,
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
      !Array.isArray(payload.wars) ||
      !Array.isArray(payload.phases) ||
      !Array.isArray(payload.decks)
    ) {
      throw new Error(
        "Arquivo JSON inválido. Esperado backup completo com players, wars, phases e decks."
      );
    }
    const normalized = {
      version: 1,
      clan: payload.clan || createSeedData().clan,
      players: payload.players,
      wars: payload.wars,
      phases: payload.phases,
      decks: payload.decks,
      phase_decks: Array.isArray(payload.phase_decks) ? payload.phase_decks : [],
      score_entries: Array.isArray(payload.score_entries) ? payload.score_entries : [],
      deck_votes: Array.isArray(payload.deck_votes) ? payload.deck_votes : [],
      trophy_history: payload.trophy_history || {},
    };
    saveDb(normalized);
    return deepClone(normalized);
  },

  async resetDemoData() {
    const fresh = createSeedData();
    saveDb(fresh);
    localStorage.setItem(SESSION_KEY, fresh.players[0].id);
    return deepClone(fresh);
  },
};
