/**
 * Regras centralizadas de autorização (RBAC) do clube Olímpia BR.
 *
 * PONTO DE MIGRAÇÃO SUPABASE:
 * Em produção, `currentUser` vem de `supabase.auth.getUser()` cruzado com
 * `players.auth_user_id`, e as mesmas regras são garantidas no banco via RLS
 * (veja `supabase/schema.sql`).
 */

import { getWeekStatus } from "./sanitize.js";

export const ROLES = Object.freeze({
  LIDER: "lider",
  CO_LIDER: "co_lider",
  MEMBRO: "membro",
});

export function isAdmin(user) {
  if (!user || !user.active) return false;
  return user.role === ROLES.LIDER || user.role === ROLES.CO_LIDER;
}

export function canManageWeeks(user) {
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

export function canSubmitOwnScore(user, targetPlayerId) {
  if (!user || !user.active) return false;
  return user.id === targetPlayerId;
}

/**
 * O membro pode votar ou alterar o voto em um chefe enquanto a semana estiver ATIVA.
 */
export function canVoteInWeek(user, week) {
  if (!user || !user.active || !week) return false;
  return getWeekStatus(week) === "active";
}
