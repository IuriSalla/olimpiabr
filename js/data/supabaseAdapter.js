/**
 * ============================================================================
 * ADAPTADOR SUPABASE REAL (PostgreSQL + PostgREST + RPCs Seguros)
 * ============================================================================
 *
 * Usa exclusivamente a Publishable Key pública do Supabase (segura para GitHub Pages)
 * combinada com RLS nas tabelas e funções RPC `SECURITY DEFINER` protegidas por
 * token de sessão administrativo (`public.admin_sessions`).
 *
 * Nenhuma Secret Key ou senha de banco existe neste arquivo.
 */

import { parsePointsK, validateDeckCards } from "../utils/sanitize.js";

const SUPABASE_URL = "https://qbrjiuftxwskmfzahieg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_iOGJDZ5aW3MmHOxYqLlktA_mNbQuZga";

const SESSION_PLAYER_KEY = "olimpiabr_sb_session_player_id";
const ADMIN_TOKEN_KEY = "olimpiabr_sb_admin_token";
const USER_AUTH_KEY = "olimpiabr_sb_user_auth";
const GUEST_MODE_KEY = "olimpiabr_guest_player_mode";

// Evita chamar RPC admin_check_session em toda troca de página (valida 1x por carregamento)
let adminSessionVerifiedInMemory = false;

function getUserAuthSession() {
  try {
    const raw = getStorage()?.getItem(USER_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setUserAuthSession(session) {
  try {
    if (session && session.access_token) {
      getStorage()?.setItem(
        USER_AUTH_KEY,
        JSON.stringify({
          access_token: session.access_token,
          refresh_token: session.refresh_token || null,
          expires_at: session.expires_at || Math.floor(Date.now() / 1000) + 3500,
        })
      );
    } else {
      getStorage()?.removeItem(USER_AUTH_KEY);
    }
  } catch (_) {}
}

async function getValidUserAccessToken() {
  const sess = getUserAuthSession();
  if (!sess?.access_token) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (sess.expires_at && sess.expires_at - nowSec > 60) {
    return sess.access_token;
  }
  if (!sess.refresh_token) return sess.access_token;

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ refresh_token: sess.refresh_token }),
    });
    if (!res.ok) {
      setUserAuthSession(null);
      return null;
    }
    const refreshed = await res.json();
    setUserAuthSession(refreshed);
    return refreshed.access_token || null;
  } catch {
    return sess.access_token;
  }
}

function getStorage() {
  return typeof localStorage !== "undefined" ? localStorage : null;
}

function getAdminToken() {
  try {
    return (
      (typeof sessionStorage !== "undefined" && sessionStorage.getItem(ADMIN_TOKEN_KEY)) ||
      (typeof localStorage !== "undefined" && localStorage.getItem(ADMIN_TOKEN_KEY)) ||
      null
    );
  } catch {
    return null;
  }
}

function setAdminToken(token) {
  try {
    if (typeof sessionStorage !== "undefined") {
      if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
      else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
    if (typeof localStorage !== "undefined") {
      if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
      else localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch (_) {}
}

function headers(extra = {}) {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function sbGet(table, query = "") {
  const url = `${SUPABASE_URL}/rest/v1/${table}${query ? `?${query}` : ""}`;
  const res = await fetch(url, { method: "GET", headers: headers() });
  const text = await res.text();
  if (!res.ok) {
    let msg = `Erro ao consultar ${table} (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.message) msg = parsed.message;
    } catch (_) {}
    throw new Error(msg);
  }
  return text ? JSON.parse(text) : [];
}

async function sbRpc(fnName, params = {}, bearerToken = null) {
  const url = `${SUPABASE_URL}/rest/v1/rpc/${fnName}`;
  const reqHeaders = bearerToken
    ? headers({ Authorization: `Bearer ${bearerToken}` })
    : headers();
  const res = await fetch(url, {
    method: "POST",
    headers: reqHeaders,
    body: JSON.stringify(params),
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = `Erro ao executar ${fnName} (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.message) msg = parsed.message;
    } catch (_) {}
    throw new Error(msg);
  }
  return text ? JSON.parse(text) : null;
}

function requireAdminToken() {
  const token = getAdminToken();
  if (!token) {
    throw new Error("Sessão de administrador expirada. Saia e entre novamente como Admin.");
  }
  return token;
}

function normalizeNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeSettings(row) {
  if (!row) {
    return {
      club_name: "Olímpia BR",
      member_limit: 50,
      attempts_per_boss: 3,
      goal_1_k: 100,
      goal_2_k: 180,
      goal_3_k: 250,
      ranking_rule_note: "",
      enable_player_auth: false,
      enable_ranking: false,
      enable_scores: false,
      enable_phase_videos: false,
      enable_phase_videos_supabase: false,
      enable_phase_videos_youtube: false,
    };
  }
  const supVid = Boolean(row.enable_phase_videos_supabase);
  const ytVid = Boolean(row.enable_phase_videos_youtube);
  return {
    ...row,
    member_limit: normalizeNumber(row.member_limit, 50),
    attempts_per_boss: normalizeNumber(row.attempts_per_boss, 3),
    goal_1_k: normalizeNumber(row.goal_1_k, 100),
    goal_2_k: normalizeNumber(row.goal_2_k, 180),
    goal_3_k: normalizeNumber(row.goal_3_k, 250),
    enable_player_auth: Boolean(row.enable_player_auth),
    enable_ranking: Boolean(row.enable_ranking),
    enable_scores: Boolean(row.enable_scores),
    enable_phase_videos_supabase: supVid,
    enable_phase_videos_youtube: ytVid,
    enable_phase_videos: supVid || ytVid,
  };
}

function normalizeScore(row) {
  if (!row) return row;
  return {
    ...row,
    points_k: normalizeNumber(row.points_k, 0),
  };
}

export const supabaseAdapter = {
  // ---------------- SESSÃO & AUTENTICAÇÃO ADMIN ----------------
  async getCurrentSessionPlayerId() {
    const storage = getStorage();
    const saved = storage?.getItem(SESSION_PLAYER_KEY) || null;
    if (!saved) return null;

    // Valida o token admin no servidor apenas 1 vez por carregamento da página
    const token = getAdminToken();
    if (token && !adminSessionVerifiedInMemory) {
      const valid = await sbRpc("admin_check_session", { p_token: token }).catch(() => false);
      if (!valid) {
        setAdminToken(null);
        storage?.removeItem(SESSION_PLAYER_KEY);
        return null;
      }
      adminSessionVerifiedInMemory = true;
    }
    return saved;
  },

  async setCurrentSessionPlayerId(playerId) {
    const storage = getStorage();
    if (!playerId) {
      storage?.removeItem(SESSION_PLAYER_KEY);
      return null;
    }
    storage?.setItem(SESSION_PLAYER_KEY, playerId);
    return playerId;
  },

  isGuestPlayerMode() {
    try {
      return getStorage()?.getItem(GUEST_MODE_KEY) === "1";
    } catch {
      return false;
    }
  },

  setGuestPlayerMode(enabled) {
    try {
      if (enabled) getStorage()?.setItem(GUEST_MODE_KEY, "1");
      else getStorage()?.removeItem(GUEST_MODE_KEY);
    } catch (_) {}
    return Boolean(enabled);
  },

  async logoutSession() {
    const token = getAdminToken();
    adminSessionVerifiedInMemory = false;
    if (token) {
      await sbRpc("admin_logout", { p_token: token }).catch(() => {});
    }
    const userSess = getUserAuthSession();
    if (userSess?.access_token) {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: "POST",
        headers: headers({ Authorization: `Bearer ${userSess.access_token}` }),
      }).catch(() => {});
    }
    setAdminToken(null);
    setUserAuthSession(null);
    getStorage()?.removeItem(SESSION_PLAYER_KEY);
    getStorage()?.removeItem(GUEST_MODE_KEY);
    return true;
  },

  async setPlayerFirstPassword(playerId, password) {
    const res = await sbRpc("player_set_first_password", {
      p_player_id: playerId,
      p_password: String(password || ""),
    });
    if (res && res.ok) {
      getStorage()?.removeItem(GUEST_MODE_KEY);
      getStorage()?.setItem(SESSION_PLAYER_KEY, playerId);
      return true;
    }
    return false;
  },

  async loginPlayerWithPassword(playerId, password) {
    const res = await sbRpc("player_login_password", {
      p_player_id: playerId,
      p_password: String(password || ""),
    });
    if (res && res.ok) {
      getStorage()?.removeItem(GUEST_MODE_KEY);
      getStorage()?.setItem(SESSION_PLAYER_KEY, playerId);
      return true;
    }
    return false;
  },

  async resetPlayerPassword(playerId) {
    const token = requireAdminToken();
    return sbRpc("admin_reset_player_password", {
      p_token: token,
      p_id: playerId,
    });
  },

  /**
   * Envia o código OTP de verificação para o e-mail informado via Supabase Auth.
   */
  async requestPlayerEmailOtp(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ email: cleanEmail, create_user: true }),
    });
    const text = await res.text();
    if (!res.ok) {
      let msg = "Não foi possível enviar o código para este e-mail.";
      try {
        const parsed = JSON.parse(text);
        if (parsed?.msg || parsed?.error_description || parsed?.message) {
          const raw = parsed.msg || parsed.error_description || parsed.message;
          if (/rate limit|security purposes|only request/i.test(raw)) {
            msg = "Aguarde alguns segundos antes de solicitar outro código.";
          } else {
            msg = raw;
          }
        }
      } catch (_) {}
      throw new Error(msg);
    }
    return true;
  },

  /**
   * Valida o código OTP recebido por e-mail no Supabase Auth e vincula o e-mail
   * ao perfil do jogador via RPC `claim_player_email`.
   */
  async verifyPlayerEmailOtp({ playerId, email, code }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim().replace(/\s+/g, "");
    if (!cleanCode || cleanCode.length < 6) {
      throw new Error("Digite o código completo enviado ao seu e-mail.");
    }

    const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        email: cleanEmail,
        token: cleanCode,
        type: "email",
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      let msg = "Código inválido ou expirado. Verifique e tente novamente.";
      try {
        const parsed = JSON.parse(text);
        if (parsed?.msg && !/expired|invalid/i.test(parsed.msg)) {
          msg = parsed.msg;
        }
      } catch (_) {}
      throw new Error(msg);
    }

    const authData = JSON.parse(text);
    const accessToken = authData?.access_token;
    if (!accessToken) {
      throw new Error("Não foi possível validar a sessão de e-mail.");
    }

    try {
      const claimedPlayer = await sbRpc(
        "claim_player_email",
        { p_player_id: playerId },
        accessToken
      );
      setUserAuthSession(authData);
      getStorage()?.setItem(SESSION_PLAYER_KEY, playerId);
      return claimedPlayer;
    } catch (err) {
      setUserAuthSession(null);
      throw err;
    }
  },

  async verifyAdminPassword(password) {
    const res = await sbRpc("admin_login", { input_password: String(password || "") });
    if (res && res.ok && res.token) {
      setAdminToken(res.token);
      adminSessionVerifiedInMemory = true;
      return true;
    }
    return false;
  },

  async updateAdminPassword(newPassword) {
    const token = requireAdminToken();
    await sbRpc("admin_set_password", {
      p_token: token,
      new_password: String(newPassword || "").trim(),
    });
    return true;
  },

  // ---------------- CONFIGURAÇÕES DO CLUBE ----------------
  async getClubSettings() {
    const rows = await sbGet("club_settings", "id=eq.1&select=*");
    return normalizeSettings(rows[0]);
  },

  async updateClubSettings(patch) {
    const token = requireAdminToken();
    const current = await this.getClubSettings();
    const merged = { ...current, ...patch };
    const updated = await sbRpc("admin_update_club_settings", {
      p_token: token,
      p_member_limit: normalizeNumber(merged.member_limit, 50),
      p_attempts_per_boss: normalizeNumber(merged.attempts_per_boss, 3),
      p_goal_1_k: normalizeNumber(merged.goal_1_k, 100),
      p_goal_2_k: normalizeNumber(merged.goal_2_k, 180),
      p_goal_3_k: normalizeNumber(merged.goal_3_k, 250),
      p_ranking_rule_note: String(merged.ranking_rule_note || ""),
      p_enable_player_auth: Boolean(merged.enable_player_auth),
      p_enable_ranking: Boolean(merged.enable_ranking),
      p_enable_scores: Boolean(merged.enable_scores),
      p_enable_phase_videos:
        Boolean(merged.enable_phase_videos_supabase) || Boolean(merged.enable_phase_videos_youtube),
      p_enable_phase_videos_supabase: Boolean(merged.enable_phase_videos_supabase),
      p_enable_phase_videos_youtube: Boolean(merged.enable_phase_videos_youtube),
    });
    return normalizeSettings(updated);
  },

  // ---------------- CATÁLOGO DE CARTAS ----------------
  async getCardCatalog() {
    return sbGet("card_catalog", "select=*&order=cost.asc,name_pt.asc");
  },

  async upsertCard(cardData) {
    const token = requireAdminToken();
    return sbRpc("admin_upsert_card", {
      p_token: token,
      p_id: cardData.id || null,
      p_name: cardData.name || cardData.name_pt || "",
      p_name_pt: cardData.name_pt || "",
      p_cost: Number(cardData.cost),
      p_rarity: cardData.rarity || "E",
      p_tags: Array.isArray(cardData.tags) && cardData.tags.length ? cardData.tags : ["dano"],
      p_ability_text: cardData.ability_text || "",
      p_base_card_id: cardData.base_card_id || null,
      p_variant: cardData.variant || null,
      p_image_url: cardData.image_url || null,
    });
  },

  async deleteCard(cardId) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_card", { p_token: token, p_id: cardId });
  },

  // ---------------- CAPITÃES ----------------
  async getCaptains() {
    const rows = await sbGet("captains", "select=*&order=name_pt.asc");
    return rows.map((c) => ({
      ...c,
      emblems: Array.isArray(c.emblems) ? c.emblems : [],
    }));
  },

  async upsertCaptain(captainData) {
    const token = requireAdminToken();
    const emblems = Array.isArray(captainData.emblems)
      ? captainData.emblems
          .map((e) => {
            if (typeof e === "string") {
              const name = e.trim();
              return name ? { id: name, name } : null;
            }
            const name = String(e?.name || "").trim();
            if (!name) return null;
            return {
              id: String(e.id || name).trim() || name,
              name,
              image_url: e.image_url || null,
            };
          })
          .filter(Boolean)
      : [];
    return sbRpc("admin_upsert_captain", {
      p_token: token,
      p_id: captainData.id || null,
      p_name: captainData.name || captainData.name_pt || "",
      p_name_pt: captainData.name_pt || "",
      p_rarity: captainData.rarity || "L",
      p_ability_text: captainData.ability_text || "",
      p_image_url: captainData.image_url || null,
      p_emblems: emblems,
    });
  },

  async deleteCaptain(captainId) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_captain", { p_token: token, p_id: captainId });
  },

  // ---------------- JOGADORES ----------------
  async getPlayers() {
    return sbGet("players", "select=*&order=nickname.asc");
  },

  async getPlayerById(id) {
    const rows = await sbGet("players", `id=eq.${encodeURIComponent(id)}&select=*`);
    return rows[0] || null;
  },

  async getPlayerCards(playerId = null) {
    const q = playerId
      ? `player_id=eq.${encodeURIComponent(playerId)}&select=*`
      : "select=*";
    return sbGet("player_cards", q);
  },

  async upsertPlayer(playerData) {
    const token = requireAdminToken();
    return sbRpc("admin_upsert_player", {
      p_token: token,
      p_id: playerData.id || null,
      p_nickname: playerData.nickname || "",
      p_role: playerData.role || "membro",
      p_trophies: normalizeNumber(playerData.trophies, 0),
      p_account_power_pct: normalizeNumber(playerData.account_power_pct, 200),
      p_active: playerData.active !== false,
      p_email: playerData.email ? String(playerData.email).trim().toLowerCase() : null,
    });
  },

  async resetPlayerEmail(playerId) {
    const token = requireAdminToken();
    return sbRpc("admin_reset_player_email", {
      p_token: token,
      p_id: playerId,
    });
  },

  async togglePlayerActive(playerId, active) {
    const token = requireAdminToken();
    return sbRpc("admin_toggle_player_active", {
      p_token: token,
      p_id: playerId,
      p_active: Boolean(active),
    });
  },

  // ---------------- CATÁLOGO DE CHEFES, SEMANAS & CHEFES ----------------
  async getBossCatalog() {
    return sbGet("boss_catalog", "select=*&order=name.asc");
  },

  async upsertBossCatalog(data) {
    const token = requireAdminToken();
    return sbRpc("admin_upsert_boss_catalog", {
      p_token: token,
      p_boss_key: data.boss_key || null,
      p_name: data.name || "",
      p_emblem: data.emblem || "👹",
      p_default_how_to_win: data.default_how_to_win || "",
    });
  },

  async deleteBossCatalog(bossKey) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_boss_catalog", {
      p_token: token,
      p_boss_key: bossKey,
    });
  },

  async getWeeks() {
    const rows = await sbGet("weeks", "select=*&order=start_at.desc");
    return rows.map((w) => ({ ...w, min_points_k: normalizeNumber(w.min_points_k, 100) }));
  },

  async upsertWeek(weekData) {
    const token = requireAdminToken();
    return sbRpc("admin_upsert_week", {
      p_token: token,
      p_id: weekData.id || null,
      p_label: weekData.label || "",
      p_start_at: weekData.start_at,
      p_end_at: weekData.end_at,
      p_status: weekData.status || "upcoming",
      p_min_points_k: normalizeNumber(weekData.min_points_k, 100),
      p_boss_keys: Array.isArray(weekData.boss_keys) && weekData.boss_keys.length >= 3 ? weekData.boss_keys : null,
    });
  },

  async deleteWeek(weekId) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_week", { p_token: token, p_id: weekId });
  },

  async getBosses(weekId = null) {
    const q = weekId
      ? `week_id=eq.${encodeURIComponent(weekId)}&select=*&order=order.asc`
      : "select=*&order=order.asc";
    return sbGet("bosses", q);
  },

  async upsertBoss(bossData) {
    const token = requireAdminToken();
    return sbRpc("admin_upsert_boss", {
      p_token: token,
      p_id: bossData.id,
      p_modifier_name: bossData.modifier_name || "",
      p_modifier_text: bossData.modifier_text || "",
      p_how_to_win: bossData.how_to_win || "",
      p_boss_key: bossData.boss_key || null,
    });
  },

  // ---------------- SUGESTÕES DE DECKS (JOGADORES -> ADMIN) ----------------
  async getDeckSuggestions(filters = {}) {
    const parts = ["select=*", "order=created_at.desc"];
    if (filters.bossId) parts.push(`boss_id=eq.${encodeURIComponent(filters.bossId)}`);
    if (filters.status) parts.push(`status=eq.${encodeURIComponent(filters.status)}`);
    return sbGet("deck_suggestions", parts.join("&"));
  },

  async submitDeckSuggestion(data) {
    const catalog = await this.getCardCatalog();
    const check = validateDeckCards(
      data.cards_cost3,
      data.cards_cost5,
      data.cards_cost8,
      catalog
    );
    if (!check.valid) throw new Error(check.error);

    return sbRpc("player_submit_deck_suggestion", {
      p_boss_id: data.boss_id,
      p_name: data.name || "",
      p_tier: data.tier || "intermediario",
      p_difficulty: data.difficulty || "medio",
      p_cards_cost3: data.cards_cost3,
      p_cards_cost5: data.cards_cost5,
      p_cards_cost8: data.cards_cost8,
      p_strategy: data.strategy || "",
      p_how_to_play: data.how_to_play || "",
      p_author: data.author || "Jogador",
      p_source_note: data.source_note || "",
      p_captain_id: data.captain_id || null,
      p_emblem_1: data.emblem_1 || null,
      p_emblem_2: data.emblem_2 || null,
      p_loan_card_id: data.loan_card_id || null,
    });
  },

  async reviewDeckSuggestion(suggestionId, status) {
    const token = requireAdminToken();
    return sbRpc("admin_review_deck_suggestion", {
      p_token: token,
      p_suggestion_id: suggestionId,
      p_status: status,
    });
  },

  async deleteDeckSuggestion(suggestionId) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_deck_suggestion", {
      p_token: token,
      p_suggestion_id: suggestionId,
    });
  },

  // ---------------- VÍDEOS DAS FASES (STORAGE + YOUTUBE) ----------------
  async getBossVideos(filters = {}) {
    const parts = ["select=*", "order=created_at.desc"];
    if (filters.bossId) parts.push(`boss_id=eq.${encodeURIComponent(filters.bossId)}`);
    if (filters.status) parts.push(`status=eq.${encodeURIComponent(filters.status)}`);
    return sbGet("boss_videos", parts.join("&"));
  },

  /**
   * Faz upload do arquivo de vídeo (.mp4/.webm/.mov, até 25 MB) para o bucket `phase-videos`
   * do Supabase Storage com acompanhamento real de progresso (%).
   */
  uploadBossVideoFile(file, { bossId, onProgress } = {}) {
    const MAX_BYTES = 25 * 1024 * 1024;
    const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];

    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("Selecione um arquivo de vídeo."));
        return;
      }
      if (file.size > MAX_BYTES) {
        reject(new Error("O vídeo ultrapassa o limite de 25 MB. Comprima o vídeo ou envie pelo YouTube (Não listado)."));
        return;
      }
      const mime = file.type || "video/mp4";
      if (!ALLOWED_TYPES.includes(mime) && !/\.(mp4|webm|mov|m4v)$/i.test(file.name || "")) {
        reject(new Error("Formato não suportado. Use MP4, WebM ou MOV."));
        return;
      }

      const ext = (file.name?.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      const safeBoss = String(bossId || "geral").replace(/[^a-z0-9_-]/gi, "");
      const storagePath = `${safeBoss}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const uploadUrl = `${SUPABASE_URL}/storage/v1/object/phase-videos/${storagePath}`;
      const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/phase-videos/${storagePath}`;

      const xhr = new XMLHttpRequest();
      xhr.open("POST", uploadUrl, true);
      xhr.setRequestHeader("apikey", SUPABASE_PUBLISHABLE_KEY);
      xhr.setRequestHeader("Authorization", `Bearer ${SUPABASE_PUBLISHABLE_KEY}`);
      xhr.setRequestHeader("Content-Type", mime);
      xhr.setRequestHeader("x-upsert", "false");

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && typeof onProgress === "function") {
          onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({
            storage_path: storagePath,
            video_url: publicUrl,
            file_size_bytes: file.size,
          });
        } else {
          let msg = `Falha no upload do vídeo (${xhr.status}).`;
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (parsed?.message || parsed?.error) msg = parsed.message || parsed.error;
          } catch (_) {}
          reject(new Error(msg));
        }
      };

      xhr.onerror = () => reject(new Error("Erro de rede ao enviar o vídeo. Tente novamente."));
      xhr.send(file);
    });
  },

  /**
   * Inicia sessão Resumable Upload via Edge Function segura (`youtube-upload-init`)
   * e envia o arquivo de vídeo direto para o YouTube com barra de progresso real.
   */
  async uploadBossVideoToYoutube(file, { title, description = "", onProgress } = {}) {
    if (!file) throw new Error("Selecione um arquivo de vídeo.");
    const mime = file.type || "video/mp4";

    // 1. Pede a URL temporária de upload resumable para a Edge Function (secrets ficam no servidor)
    const initRes = await fetch(`${SUPABASE_URL}/functions/v1/youtube-upload-init`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        title: String(title || "Jogada Olímpia BR").trim(),
        description: String(description || "").trim(),
        mimeType: mime,
        fileSize: file.size,
      }),
    });

    const initText = await initRes.text();
    let initData = null;
    try {
      initData = initText ? JSON.parse(initText) : null;
    } catch (_) {}

    if (!initRes.ok || !initData?.uploadUrl) {
      throw new Error(
        initData?.error ||
          `Não foi possível iniciar o upload no YouTube (${initRes.status}). Verifique se a Edge Function youtube-upload-init está publicada e configurada.`
      );
    }

    // 2. Faz PUT do vídeo direto para o Google/YouTube com acompanhamento de progresso
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", initData.uploadUrl, true);
      xhr.setRequestHeader("Content-Type", mime);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && typeof onProgress === "function") {
          onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const ytJson = JSON.parse(xhr.responseText || "{}");
            const videoId = ytJson?.id;
            if (!videoId) {
              reject(new Error("YouTube finalizou o envio mas não retornou o ID do vídeo."));
              return;
            }
            resolve({
              video_id: videoId,
              video_url: `https://youtu.be/${videoId}`,
              file_size_bytes: file.size,
            });
          } catch {
            reject(new Error("Resposta inesperada do YouTube após upload."));
          }
        } else {
          reject(new Error(`Falha ao enviar vídeo para o YouTube (${xhr.status}).`));
        }
      };

      xhr.onerror = () =>
        reject(new Error("Erro de rede ao enviar vídeo para o YouTube. Tente novamente."));
      xhr.send(file);
    });
  },

  async submitBossVideo(data) {
    return sbRpc("player_submit_boss_video", {
      p_boss_id: data.boss_id,
      p_title: data.title || "",
      p_source_type: data.source_type,
      p_video_url: data.video_url || "",
      p_deck_id: data.deck_id || null,
      p_author: data.author || "Jogador",
      p_points_k: data.points_k !== null && data.points_k !== undefined && data.points_k !== "" ? Number(data.points_k) : null,
      p_notes: data.notes || "",
      p_storage_path: data.storage_path || null,
      p_file_size_bytes: data.file_size_bytes || null,
    });
  },

  async reviewBossVideo(videoId, status) {
    const token = requireAdminToken();
    return sbRpc("admin_review_boss_video", {
      p_token: token,
      p_video_id: videoId,
      p_status: status,
    });
  },

  async updateBossVideo(data) {
    const token = requireAdminToken();
    return sbRpc("admin_update_boss_video", {
      p_token: token,
      p_video_id: data.id,
      p_title: data.title || "",
      p_deck_id: data.deck_id || null,
      p_author: data.author || "Jogador",
      p_points_k:
        data.points_k !== null && data.points_k !== undefined && data.points_k !== ""
          ? Number(data.points_k)
          : null,
      p_notes: data.notes || "",
    });
  },

  async getBossVideoLinks(bossId = null) {
    const q = bossId
      ? `boss_id=eq.${encodeURIComponent(bossId)}&select=*&order=priority.asc`
      : "select=*&order=priority.asc";
    return sbGet("boss_video_links", q);
  },

  async setBossVideoLinks(bossId, orderedVideoIds) {
    const token = requireAdminToken();
    return sbRpc("admin_set_boss_video_links", {
      p_token: token,
      p_boss_id: bossId,
      p_video_ids: orderedVideoIds || [],
    });
  },

  async deleteBossVideo(videoId) {
    const token = requireAdminToken();
    const storagePath = await sbRpc("admin_delete_boss_video", {
      p_token: token,
      p_video_id: videoId,
    });
    if (storagePath) {
      await fetch(`${SUPABASE_URL}/storage/v1/object/phase-videos`, {
        method: "DELETE",
        headers: headers(),
        body: JSON.stringify({ prefixes: [storagePath] }),
      }).catch(() => {});
    }
    return true;
  },

  // ---------------- DECKS & VÍNCULOS ----------------
  async listDecks() {
    return sbGet("decks", "select=*&order=created_at.desc");
  },

  async upsertDeck(deckData) {
    const token = requireAdminToken();
    const catalog = await this.getCardCatalog();
    const check = validateDeckCards(
      deckData.cards_cost3,
      deckData.cards_cost5,
      deckData.cards_cost8,
      catalog
    );
    if (!check.valid) throw new Error(check.error);

    return sbRpc("admin_upsert_deck", {
      p_token: token,
      p_id: deckData.id || null,
      p_name: deckData.name || "",
      p_tier: deckData.tier || "intermediario",
      p_cards_cost3: deckData.cards_cost3,
      p_cards_cost5: deckData.cards_cost5,
      p_cards_cost8: deckData.cards_cost8,
      p_strategy: deckData.strategy || "",
      p_how_to_play: deckData.how_to_play || "",
      p_difficulty: deckData.difficulty || "medio",
      p_source_note: deckData.source_note || "",
      p_author: deckData.author || "",
      p_captain_id: deckData.captain_id || null,
      p_emblem_1: deckData.emblem_1 || null,
      p_emblem_2: deckData.emblem_2 || null,
      p_loan_card_id: deckData.loan_card_id || null,
    });
  },

  async deleteDeck(deckId) {
    const token = requireAdminToken();
    return sbRpc("admin_delete_deck", { p_token: token, p_id: deckId });
  },

  async getBossDecks(bossId = null) {
    const q = bossId
      ? `boss_id=eq.${encodeURIComponent(bossId)}&select=*&order=priority.asc`
      : "select=*&order=priority.asc";
    return sbGet("boss_decks", q);
  },

  async setBossDecks(bossId, orderedDeckIds) {
    const token = requireAdminToken();
    return sbRpc("admin_set_boss_decks", {
      p_token: token,
      p_boss_id: bossId,
      p_deck_ids: orderedDeckIds || [],
    });
  },

  // ---------------- PONTUAÇÕES (EM K) ----------------
  async getScoreEntries(filters = {}) {
    const parts = ["select=*", "order=created_at.desc"];
    if (filters.playerId) parts.push(`player_id=eq.${encodeURIComponent(filters.playerId)}`);
    if (filters.bossId) parts.push(`boss_id=eq.${encodeURIComponent(filters.bossId)}`);
    if (filters.status) parts.push(`status=eq.${encodeURIComponent(filters.status)}`);
    const rows = await sbGet("score_entries", parts.join("&"));
    return rows.map(normalizeScore);
  },

  /**
   * Se `id` for informado, edita o lançamento existente sem duplicar;
   * caso contrário cria um novo envio mantendo o histórico semanal.
   */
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
    const parsedK = parsePointsK(points_k);
    if (parsedK === null) {
      throw new Error('Pontuação inválida. Digite em K (ex.: "62" ou "62000").');
    }

    const userToken = await getValidUserAccessToken();
    const row = await sbRpc(
      "player_upsert_score",
      {
        p_entry_id: id || null,
        p_player_id: player_id,
        p_boss_id: boss_id,
        p_points_k: parsedK,
        p_deck_id: deck_id || null,
        p_hp_lost_note: hp_lost_note || "",
        p_note: note || "",
        p_screenshot_url: screenshot_url || null,
      },
      userToken
    );
    return normalizeScore(row);
  },

  async reviewScore(entryId, { status, points_k, reviewed_by, note }) {
    const token = requireAdminToken();
    const parsedK =
      points_k !== undefined && points_k !== null && points_k !== ""
        ? parsePointsK(points_k)
        : null;
    if (points_k !== undefined && points_k !== null && points_k !== "" && parsedK === null) {
      throw new Error("Pontuação revisada inválida.");
    }
    const row = await sbRpc("admin_review_score", {
      p_token: token,
      p_entry_id: entryId,
      p_status: status,
      p_points_k: parsedK,
      p_reviewed_by: reviewed_by || null,
      p_note: note !== undefined ? note : null,
    });
    return normalizeScore(row);
  },

  // ---------------- VOTOS DE DECK ----------------
  async getDeckVotes(filters = {}) {
    const parts = ["select=*"];
    if (filters.bossId) parts.push(`boss_id=eq.${encodeURIComponent(filters.bossId)}`);
    if (filters.playerId) parts.push(`player_id=eq.${encodeURIComponent(filters.playerId)}`);
    return sbGet("deck_votes", parts.join("&"));
  },

  async castVote({ player_id, boss_id, deck_id }) {
    const userToken = await getValidUserAccessToken();
    return sbRpc(
      "player_cast_vote",
      {
        p_player_id: player_id,
        p_boss_id: boss_id,
        p_deck_id: deck_id,
      },
      userToken
    );
  },

  // ---------------- BACKUP JSON ----------------
  async exportAllData() {
    const [
      club_settings,
      card_catalog,
      captains,
      players,
      weeks,
      bosses,
      decks,
      boss_decks,
      score_entries,
      deck_votes,
    ] = await Promise.all([
      this.getClubSettings(),
      this.getCardCatalog(),
      this.getCaptains(),
      this.getPlayers(),
      this.getWeeks(),
      this.getBosses(),
      this.listDecks(),
      this.getBossDecks(),
      this.getScoreEntries(),
      this.getDeckVotes(),
    ]);
    return {
      exported_at: new Date().toISOString(),
      source: "supabase",
      club_settings,
      card_catalog,
      captains,
      players,
      weeks,
      bosses,
      decks,
      boss_decks,
      score_entries,
      deck_votes,
    };
  },

  async importAllData(_payload) {
    throw new Error(
      "Importação em massa no Supabase deve ser executada via SQL Editor para manter integridade referencial."
    );
  },

  async resetDemoData() {
    throw new Error(
      "O painel está conectado ao banco real Supabase. Para zerar dados, use o SQL Editor do Supabase."
    );
  },
};
