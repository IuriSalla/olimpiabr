/**
 * ============================================================================
 * ESQUELETO DO ADAPTADOR SUPABASE (Postgres + Auth + RLS) — Corrida do Clube
 * ============================================================================
 *
 * COMO ATIVAR:
 * 1. Execute `supabase/schema.sql` e `supabase/seed_admins.sql` no SQL Editor.
 * 2. Preencha SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY abaixo (NUNCA use Secret Key).
 * 3. Descomente o import do SDK via CDN e as consultas abaixo.
 * 4. Em `js/data/repository.js`, troque `mockAdapter` por `supabaseAdapter`.
 */

// import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "SUA_CHAVE_PUBLISHABLE_AQUI";

// const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

function notConfigured(methodName) {
  throw new Error(
    `supabaseAdapter.${methodName}() não está ativo. Configure e ative em js/data/repository.js.`
  );
}

export const supabaseAdapter = {
  // ---------------- AUTH ----------------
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
    // Em produção, usar supabase.auth.signInWithOtp / signInWithOAuth
    return notConfigured("setCurrentSessionPlayerId");
  },

  async logoutSession() {
    // Em produção: await supabase.auth.signOut();
    return notConfigured("logoutSession");
  },

  async verifyAdminPassword(_password) {
    /*
    // Valida a senha diretamente no Postgres via RPC SECURITY DEFINER (sem expor o hash):
    const { data, error } = await supabase.rpc("verify_admin_password", {
      input_password: password,
    });
    if (error) throw error;
    return Boolean(data);
    */
    return notConfigured("verifyAdminPassword");
  },

  async updateAdminPassword(_newPassword) {
    /*
    const { error } = await supabase.rpc("set_admin_password", {
      new_password: newPassword,
    });
    if (error) throw error;
    return true;
    */
    return notConfigured("updateAdminPassword");
  },

  // ---------------- CLUB SETTINGS ----------------
  async getClubSettings() {
    /*
    const { data, error } = await supabase.from("club_settings").select("*").single();
    if (error) throw error;
    return data;
    */
    return notConfigured("getClubSettings");
  },

  async updateClubSettings(_patch) {
    /*
    const { data, error } = await supabase
      .from("club_settings").update(patch).eq("id", 1).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("updateClubSettings");
  },

  // ---------------- CARD CATALOG & CAPTAINS ----------------
  async getCardCatalog() {
    /*
    const { data, error } = await supabase
      .from("card_catalog").select("*").order("cost").order("name_pt");
    if (error) throw error;
    return data;
    */
    return notConfigured("getCardCatalog");
  },

  async upsertCard(_cardData) {
    /*
    const { data, error } = await supabase.from("card_catalog").upsert(cardData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertCard");
  },

  async deleteCard(_cardId) {
    /*
    const { error } = await supabase.from("card_catalog").delete().eq("id", cardId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deleteCard");
  },

  async getCaptains() {
    /*
    const { data, error } = await supabase.from("captains").select("*").order("name_pt");
    if (error) throw error;
    return data;
    */
    return notConfigured("getCaptains");
  },

  async upsertCaptain(_captainData) {
    /*
    const { data, error } = await supabase.from("captains").upsert(captainData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertCaptain");
  },

  async deleteCaptain(_captainId) {
    /*
    const { error } = await supabase.from("captains").delete().eq("id", captainId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deleteCaptain");
  },

  // ---------------- PLAYERS & PLAYER_CARDS ----------------
  async getPlayers() {
    /*
    const { data, error } = await supabase
      .from("players").select("*").order("account_power_pct", { ascending: false });
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayers");
  },

  async getPlayerById(_id) {
    /*
    const { data, error } = await supabase.from("players").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayerById");
  },

  async getPlayerCards(_playerId = null) {
    /*
    let q = supabase.from("player_cards").select("*");
    if (playerId) q = q.eq("player_id", playerId);
    const { data, error } = await q;
    if (error) throw error;
    return data;
    */
    return notConfigured("getPlayerCards");
  },

  async upsertPlayer(_playerData) {
    /*
    const { data, error } = await supabase.from("players").upsert(playerData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertPlayer");
  },

  async togglePlayerActive(_playerId, _active) {
    /*
    const { data, error } = await supabase
      .from("players").update({ active }).eq("id", playerId).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("togglePlayerActive");
  },

  // ---------------- WEEKS & BOSSES ----------------
  async getWeeks() {
    /*
    const { data, error } = await supabase
      .from("weeks").select("*").order("start_at", { ascending: false });
    if (error) throw error;
    return data;
    */
    return notConfigured("getWeeks");
  },

  async upsertWeek(_weekData) {
    /*
    const { data, error } = await supabase.from("weeks").upsert(weekData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertWeek");
  },

  async deleteWeek(_weekId) {
    /*
    const { error } = await supabase.from("weeks").delete().eq("id", weekId);
    if (error) throw error;
    return true;
    */
    return notConfigured("deleteWeek");
  },

  async getBosses(_weekId = null) {
    /*
    let q = supabase.from("bosses").select("*").order("order", { ascending: true });
    if (weekId) q = q.eq("week_id", weekId);
    const { data, error } = await q;
    if (error) throw error;
    return data;
    */
    return notConfigured("getBosses");
  },

  async upsertBoss(_bossData) {
    /*
    const { data, error } = await supabase.from("bosses").upsert(bossData).select().single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertBoss");
  },

  // ---------------- DECKS & BOSS_DECKS ----------------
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
    // A validação de 3+3+3 e anti-variante duplicada também pode ser reforçada por trigger SQL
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

  async getBossDecks(_bossId = null) {
    /*
    let q = supabase.from("boss_decks").select("*").order("priority", { ascending: true });
    if (bossId) q = q.eq("boss_id", bossId);
    const { data, error } = await q;
    if (error) throw error;
    return data;
    */
    return notConfigured("getBossDecks");
  },

  async setBossDecks(_bossId, _orderedDeckIds) {
    /*
    await supabase.from("boss_decks").delete().eq("boss_id", bossId);
    const rows = orderedDeckIds.map((deck_id, idx) => ({
      boss_id: bossId,
      deck_id,
      priority: idx + 1,
    }));
    if (rows.length) {
      const { error } = await supabase.from("boss_decks").insert(rows);
      if (error) throw error;
    }
    return this.getBossDecks(bossId);
    */
    return notConfigured("setBossDecks");
  },

  // ---------------- SCORE ENTRIES (EM K) ----------------
  async getScoreEntries(_filters = {}) {
    /*
    let q = supabase.from("score_entries").select("*").order("created_at", { ascending: false });
    if (filters.playerId) q = q.eq("player_id", filters.playerId);
    if (filters.bossId) q = q.eq("boss_id", filters.bossId);
    if (filters.status) q = q.eq("status", filters.status);
    const { data, error } = await q;
    if (error) throw error;
    return data;
    */
    return notConfigured("getScoreEntries");
  },

  async upsertScore(_payload) {
    /*
    const { data, error } = await supabase
      .from("score_entries")
      .insert({ ...payload, status: "pending" })
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("upsertScore");
  },

  async reviewScore(_entryId, _review) {
    /*
    const { data, error } = await supabase
      .from("score_entries")
      .update({
        status: review.status,
        points_k: review.points_k,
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
    let q = supabase.from("deck_votes").select("*");
    if (filters.bossId) q = q.eq("boss_id", filters.bossId);
    if (filters.playerId) q = q.eq("player_id", filters.playerId);
    const { data, error } = await q;
    if (error) throw error;
    return data;
    */
    return notConfigured("getDeckVotes");
  },

  async castVote(_payload) {
    /*
    const { data, error } = await supabase
      .from("deck_votes")
      .upsert(payload, { onConflict: "player_id,boss_id" })
      .select()
      .single();
    if (error) throw error;
    return data;
    */
    return notConfigured("castVote");
  },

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
