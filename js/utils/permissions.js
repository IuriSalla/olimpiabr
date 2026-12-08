/**
 * Regras centralizadas de autorização (RBAC) do clã Olímpia BR.
 *
 * PONTO DE MIGRAÇÃO SUPABASE:
 * Hoje, `currentUser` vem da sessão simulada (seletor "Entrar como").
 * Quando o Supabase Auth for ativado:
 *  1) `currentUser` será carregado a partir de `supabase.auth.getUser()`
 *     cruzado com o registro correspondente na tabela `players` (via `auth_user_id`).
 *  2) As verificações abaixo continuam servindo para UX (esconder/desabilitar UI),
 *     enquanto a segurança real será garantida no banco pelas políticas RLS
 *     (veja `supabase/schema.sql`).
 */

import { getPhaseStatus } from "./sanitize.js";

export const ROLES = Object.freeze({
  LIDER: "lider",
  CO_LIDER: "co_lider",
  MEMBRO: "membro",
});

/**
 * Verifica se o jogador autenticado tem privilégios administrativos (Líder ou Co-líder).
 * @param {{ role?: string, active?: boolean } | null} user
 * @returns {boolean}
 */
export function isAdmin(user) {
  if (!user || !user.active) return false;
  return user.role === ROLES.LIDER || user.role === ROLES.CO_LIDER;
}

export function canManageWars(user) {
  return isAdmin(user);
}

export function canManageDecks(user) {
  return isAdmin(user);
}

export function canManagePlayers(user) {
  return isAdmin(user);
}

export function canReviewScores(user) {
  return isAdmin(user);
}

export function canManageBackups(user) {
  return isAdmin(user);
}

/**
 * O jogador só pode lançar/atualizar a própria pontuação.
 * @param {{ id?: string, active?: boolean } | null} user
 * @param {string} targetPlayerId
 * @returns {boolean}
 */
export function canSubmitOwnScore(user, targetPlayerId) {
  if (!user || !user.active) return false;
  return user.id === targetPlayerId;
}

/**
 * O jogador só pode votar ou alterar seu voto enquanto a fase estiver ATIVA.
 * @param {{ id?: string, active?: boolean } | null} user
 * @param {{ start_at: string, end_at: string } | null} phase
 * @returns {boolean}
 */
export function canVoteInPhase(user, phase) {
  if (!user || !user.active || !phase) return false;
  return getPhaseStatus(phase) === "active";
}
