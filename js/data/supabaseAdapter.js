/**
 * ============================================================================
 * ESQUELETO DO ADAPTADOR SUPABASE (Postgres + Auth + RLS)
 * ============================================================================
 *
 * COMO ATIVAR QUANDO ESTIVER PRONTO:
 * 1. Rode o SQL em `supabase/schema.sql` no SQL Editor do seu projeto Supabase.
 * 2. Preencha `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` abaixo.
 *    ⚠️ SEGURANÇA: NUNCA coloque a `sb_secret_...` (Service Role / Secret Key)
 *    nem a senha do banco neste arquivo! Este site é público no GitHub Pages.
 *    Use APENAS a chave pública (`publishable` / `anon`) combinada com RLS.
 * 3. Carregue o SDK ESM do Supabase via CDN:
 *    import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
 * 4. Em `js/data/repository.js`, troque `mockAdapter` por `supabaseAdapter`.
 */

// import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "SUA_CHAVE_PUBLISHABLE_AQUI";

// const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

function notConfigured(methodName) {
  throw new Error(
    `supabaseAdapter.${methodName}() ainda não está ativo. Configure SUPABASE_URL e ative em js/data/repository.js.`
  );
}

export const supabaseAdapter = {
  // ---------------- AUTENTICAÇÃO REAL (Supabase Auth) ----------------
  async getCurrentSessionPlayerId() {
    /*
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase
      .from("players")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();
    if (error) return null;
    return data.id;
    */
    return notConfigured("getCurrentSessionPlayerId");
  },

  async setCurrentSessionPlayerId(_playerId) {
    // Em produção com Supabase Auth, substitua o seletor mock por:
    // - supabase.auth.signInWithOtp({ email }) ou signInWithPassword({ email, password })
    // - supabase.auth.signOut()
    return notConfigured("setCurrentSessionPlayerId");
  },

  // ---------------- CONFIGURAÇÕES DO CLÃ ----------------
  async getClanSettings() {
    /*
    const { data, error } = await supabase.from("clan_settings").select("*").single();
    if (error) throw error;
    return data;
    */
    return notConfigured("getClanSettings");
  },

  async updateClanSettings(_patch) {
    /*
    const { data, error } = await supabase
      .from("clan_settings")
      .update(patch)
      .eq("id", 1)
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("updateClanSettings");
  },

  // ---------------- PLAYERS ----------------
  async getPlayers() {
    /*
    const { data, error } = await supabase
      .from("players")
      .select("*")
      .order("trophies", { ascending: false });
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayers");
  },

  async getPlayerById(_id) {
    /*
    const { data, error } = await supabase
      .from("players")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayerById");
  },

  async upsertPlayer(_playerData) {
    /*
    const { data, error } = await supabase
      .from("players")
      .upsert(playerData)
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertPlayer");
  },

  async togglePlayerActive(_playerId, _active) {
    /*
    const { data, error } = await supabase
      .from("players")
      .update({ active })
      .eq("id", playerId)
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("togglePlayerActive");
  },

  async getPlayerTrophyHistory(_playerId) {
    /*
    const { data, error } = await supabase
      .from("player_trophy_history")
      .select("*")
      .eq("player_id", playerId)
      .order("recorded_at", { ascending: true });
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayerTrophyHistory");
  },

  // ---------------- WARS ----------------
  async getWars() {
    /*
    const { data, error } = await supabase
      .from("wars")
      .select("*")
      .order("start_at", { ascending: false });
    if (error) throw error;
    return data;
    */
    return notConfigured("getWars");
  },

  async upsertWar(_warData) {
    /*
    const { data, error } = await supabase.from("wars").upsert(warData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertWar");
  },

  async deleteWar(_warId) {
    /*
    const { error } = await supabase.from("wars").delete().eq("id", warId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deleteWar");
  },

  // ---------------- PHASES ----------------
  async getPhases() {
    /*
    const { data, error } = await supabase
      .from("phases")
      .select("*")
      .order("order", { ascending: true });
    if (error) throw error;
    return data;
    */
    return notConfigured("getPhases");
  },

  async getPhasesByWar(_warId) {
    /*
    const { data, error } = await supabase
      .from("phases")
      .select("*")
      .eq("war_id", warId)
      .order("order", { ascending: true });
    if (error) throw error;
    return data;
    */
    return notConfigured("getPhasesByWar");
  },

  async upsertPhase(_phaseData) {
    /*
    const { data, error } = await supabase.from("phases").upsert(phaseData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertPhase");
  },

  async deletePhase(_phaseId) {
    /*
    const { error } = await supabase.from("phases").delete().eq("id", phaseId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deletePhase");
  },

  // ---------------- DECKS & PHASE_DECKS ----------------
  async listDecks() {
    /*
    const { data, error } = await supabase.from("decks").select("*").order("name");
    if (error) throw error;
    return data;
    */
    return notConfigured("listDecks");
  },

  async upsertDeck(_deckData) {
    /*
    const { data, error } = await supabase.from("decks").upsert(deckData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertDeck");
  },

  async deleteDeck(_deckId) {
    /*
    const { error } = await supabase.from("decks").delete().eq("id", deckId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deleteDeck");
  },

  async getPhaseDecks(_phaseId = null) {
    /*
    let query = supabase.from("phase_decks").select("*").order("priority", { ascending: true });
    if (phaseId) query = query.eq("phase_id", phaseId);
    const { data, error } = await query;
    if (error) throw error;
    return data;
    */
    return notConfigured("getPhaseDecks");
  },

  async setPhaseDecks(_phaseId, _orderedDeckIds) {
    /*
    // Idealmente encapsulado em uma função RPC Postgres (transação atômica)
    await supabase.from("phase_decks").delete().eq("phase_id", phaseId);
    const rows = orderedDeckIds.map((deck_id, idx) => ({
      phase_id: phaseId,
      deck_id,
      priority: idx + 1,
    }));
    if (rows.length > 0) {
      const { error } = await supabase.from("phase_decks").insert(rows);
      if (error) throw error;
    }
    return this.getPhaseDecks(phaseId);
    */
    return notConfigured("setPhaseDecks");
  },

  // ---------------- SCORE ENTRIES ----------------
  async getScoreEntries(_filters = {}) {
    /*
    let query = supabase
      .from("score_entries")
      .select("*")
      .order("created_at", { ascending: false });
    if (filters.playerId) query = query.eq("player_id", filters.playerId);
    if (filters.phaseId) query = query.eq("phase_id", filters.phaseId);
    if (filters.status) query = query.eq("status", filters.status);
    const { data, error } = await query;
    if (error) throw error;
    return data;
    */
    return notConfigured("getScoreEntries");
  },

  async upsertScore(_payload) {
    /*
    // RLS garante que `player_id` pertença ao `auth.uid()` autenticado e status = 'pending'
    const { data, error } = await supabase
      .from("score_entries")
      .insert({
        player_id: payload.player_id,
        phase_id: payload.phase_id,
        points: payload.points,
        note: payload.note,
        proof_url: payload.proof_url,
        status: "pending",
      })
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertScore");
  },

  async reviewScore(_entryId, _review) {
    /*
    // RLS permite UPDATE em score_entries apenas para players com role IN ('lider', 'co_lider')
    // Sugestão: criar RPC `approve_score_entry(entry_id, new_points)` para substituir
    // atomicamente eventual score aprovado anterior na mesma fase.
    const { data, error } = await supabase
      .from("score_entries")
      .update({
        status: review.status,
        points: review.points,
        note: review.note,
        reviewed_by: review.reviewed_by,
      })
      .eq("id", entryId)
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("reviewScore");
  },

  // ---------------- DECK VOTES ----------------
  async getDeckVotes(_filters = {}) {
    /*
    let query = supabase.from("deck_votes").select("*");
    if (filters.phaseId) query = query.eq("phase_id", filters.phaseId);
    if (filters.playerId) query = query.eq("player_id", filters.playerId);
    const { data, error } = await query;
    if (error) throw error;
    return data;
    */
    return notConfigured("getDeckVotes");
  },

  async castVote(_payload) {
    /*
    // Constraint UNIQUE(player_id, phase_id) + RLS garantindo fase ativa e dono do voto
    const { data, error } = await supabase
      .from("deck_votes")
      .upsert(
        {
          player_id: payload.player_id,
          phase_id: payload.phase_id,
          deck_id: payload.deck_id,
        },
        { onConflict: "player_id,phase_id" }
      )
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("castVote");
  },

  // ---------------- BACKUP ----------------
  async exportAllData() {
    return notConfigured("exportAllData");
  },

  async importAllData(_payload) {
    return notConfigured("importAllData");
  },

  async resetDemoData() {
    return notConfigured("resetDemoData");
  },
};
