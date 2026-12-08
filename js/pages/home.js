/**
 * Página Início — Miniatura do clã, 3 Metas Gerais (Meta 1, Meta 2, Meta 3),
 * chefes da semana e Top 5 com selos das metas batidas.
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatCountdown,
  formatPointsK,
  formatShortDate,
  getWeekStatus,
  renderGoalBadgesHtml,
  weekStatusBadgeClass,
  weekStatusLabel,
} from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "../components/icons.js";

export async function renderHomePage(container, { currentUser }) {
  const ctx = await repository.getDashboardContext();
  const {
    clubSettings,
    generalGoals,
    playerStats,
    currentWeek,
    currentWeekBosses,
    pendingEntries,
    decks,
    bossDecks,
    deckVotes,
  } = ctx;

  const activePlayers = playerStats.filter((p) => p.active);
  const clubWeekTotalK =
    Math.round(activePlayers.reduce((sum, p) => sum + p.currentWeekTotalK, 0) * 10) / 10;

  const hit1Count = activePlayers.filter((p) => p.goalInfo.hit1).length;
  const hit2Count = activePlayers.filter((p) => p.goalInfo.hit2).length;
  const hit3Count = activePlayers.filter((p) => p.goalInfo.hit3).length;

  const top5 = [...activePlayers]
    .filter((p) => p.currentWeekTotalK > 0)
    .sort((a, b) => b.currentWeekTotalK - a.currentWeekTotalK)
    .slice(0, 5);

  const weekStatus = getWeekStatus(currentWeek);
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  function getTopDeckForBoss(bossId) {
    const votes = deckVotes.filter((v) => v.boss_id === bossId);
    if (votes.length > 0) {
      const counts = new Map();
      votes.forEach((v) => counts.set(v.deck_id, (counts.get(v.deck_id) || 0) + 1));
      const [bestDeckId, bestCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      const deck = deckMap.get(bestDeckId);
      return {
        name: deck ? deck.name : "Deck removido",
        pct: Math.round((bestCount / votes.length) * 100),
      };
    }
    const firstLink = bossDecks.find((bd) => bd.boss_id === bossId);
    const deck = firstLink ? deckMap.get(firstLink.deck_id) : null;
    return {
      name: deck ? deck.name : "Nenhum deck montado",
      pct: 0,
    };
  }

  const userIsAdmin = isAdmin(currentUser);

  container.innerHTML = `
    <section class="page-section">
      <!-- Resumo da Semana com miniatura do clã -->
      <div class="card card-hero">
        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1rem;">
          <div style="display:flex; align-items:center; gap:0.9rem;">
            <div class="clan-emblem-md">
              <img src="./assets/clan-emblem.jpg" alt="Escudo Olímpia BR" />
            </div>
            <div style="display:flex; flex-direction:column; gap:0.32rem;">
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem;">
                <span class="badge badge-green">${escapeHtml(clubSettings.club_name)}</span>
                ${
                  currentWeek
                    ? `<span class="badge ${weekStatusBadgeClass(weekStatus)}">${weekStatusLabel(
                        weekStatus
                      )}</span>`
                    : ""
                }
                ${
                  currentWeek
                    ? `<span class="card-muted mono" style="font-size:0.76rem;">${formatShortDate(
                        currentWeek.start_at
                      )} – ${formatShortDate(currentWeek.end_at)}</span>`
                    : ""
                }
              </div>
              <h1 class="page-title">Corrida do Clube · ${escapeHtml(
                currentWeek ? currentWeek.label : "Sem semana ativa"
              )}</h1>
              <div class="goal-badges" style="margin-top:0.15rem;">
                <span class="badge badge-goal-1 mono">Meta 1: ${formatPointsK(generalGoals.goal_1_k)}</span>
                <span class="badge badge-goal-2 mono">Meta 2: ${formatPointsK(generalGoals.goal_2_k)}</span>
                <span class="badge badge-goal-3 mono">Meta 3: ${formatPointsK(generalGoals.goal_3_k)}</span>
              </div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.6rem;">
            ${
              currentWeek && (weekStatus === "active" || weekStatus === "upcoming")
                ? `
              <div class="countdown-box" id="home-week-countdown" aria-live="off">
                ${icon("clock", 14)}
                <span>${formatCountdown(
                  weekStatus === "active" ? currentWeek.end_at : currentWeek.start_at
                )}</span>
              </div>
            `
                : ""
            }
            <div class="btn-group">
              ${
                userIsAdmin
                  ? `<a href="#/admin" class="btn btn-primary btn-sm">Painel Admin</a>
                     <a href="#/cards" class="btn btn-secondary btn-sm">Catálogo</a>`
                  : `<a href="#/player" class="btn btn-primary btn-sm">${icon("plus", 14)} Enviar pontuação</a>
                     <a href="#/race" class="btn btn-secondary btn-sm">Ver chefes</a>`
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Indicadores gerais -->
      <div class="grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Total do Clube</span>
          <span class="kpi-value accent-fire mono">${formatPointsK(clubWeekTotalK)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Meta 1 (${formatPointsK(generalGoals.goal_1_k)})</span>
          <span class="kpi-value accent-green mono">${hit1Count}/${activePlayers.length}</span>
          <span class="kpi-meta">M2: ${hit2Count} · M3: ${hit3Count}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Decks Cadastrados</span>
          <span class="kpi-value mono">${decks.length}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Pendentes</span>
          <span class="kpi-value mono">${pendingEntries.length}</span>
        </div>
      </div>

      <!-- 3 Chefes da Semana -->
      <div>
        <div class="card-header" style="margin-bottom:0.7rem;">
          <h2 class="card-title">Chefes da Semana</h2>
          ${
            userIsAdmin
              ? `<a href="#/admin" class="btn btn-ghost btn-sm">Gerenciar no Admin ${icon("arrowRight", 14)}</a>`
              : `<a href="#/race" class="btn btn-ghost btn-sm">Abrir Corrida ${icon("arrowRight", 14)}</a>`
          }
        </div>
        <div class="grid-3">
          ${currentWeekBosses
            .map((boss) => {
              const meta = bossMeta(boss.boss_key);
              const topDeck = getTopDeckForBoss(boss.id);
              return `
              <article class="boss-card">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                  <strong style="font-size:1rem;">${meta.emblem} ${escapeHtml(meta.name)}</strong>
                  <span class="badge badge-fire">${escapeHtml(boss.modifier_name)}</span>
                </div>

                <div class="modifier-box">
                  ${escapeHtml(boss.modifier_text)}
                </div>

                <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                  <div>
                    <div class="card-muted" style="font-size:0.74rem;">Deck principal</div>
                    <span style="font-weight:600; font-size:0.85rem;">${escapeHtml(
                      topDeck.name
                    )}${topDeck.pct ? ` (${topDeck.pct}%)` : ""}</span>
                  </div>
                  ${
                    userIsAdmin
                      ? `<a href="#/admin" class="btn btn-secondary btn-sm">Editar</a>`
                      : `<a href="#/race/${encodeURIComponent(
                          boss.boss_key
                        )}" class="btn btn-secondary btn-sm">Ver</a>`
                  }
                </div>
              </article>
            `;
            })
            .join("")}
        </div>
      </div>

      <!-- Top 5 da Semana -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${icon("trophy", 16)} Top 5 da Semana</h2>
          <a href="#/players" class="btn btn-ghost btn-sm">Ranking completo ${icon(
            "arrowRight",
            14
          )}</a>
        </div>
        ${
          top5.length === 0
            ? `<div class="empty-state">Nenhuma pontuação aprovada nesta semana ainda.</div>`
            : `
          <ol class="rank-list">
            ${top5
              .map(
                (p, idx) => `
              <li class="rank-item">
                <div style="display:flex; align-items:center; gap:0.7rem; min-width:0;">
                  <span class="rank-pos pos-${idx + 1}">${idx + 1}</span>
                  <div style="min-width:0;">
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.35rem;">
                      <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                        ${escapeHtml(p.nickname)}
                      </a>
                      ${renderGoalBadgesHtml(p.goalInfo)}
                    </div>
                    <div class="card-muted mono" style="font-size:0.74rem;">
                      Poder ${p.account_power_pct}% · ${escapeHtml(p.goalInfo.progressLabel)}
                    </div>
                  </div>
                </div>
                <strong class="mono" style="color:var(--brand-green-bright);">
                  ${formatPointsK(p.currentWeekTotalK)}
                </strong>
              </li>
            `
              )
              .join("")}
          </ol>
        `
        }
      </div>
    </section>
  `;

  let intervalId = null;
  if (currentWeek && (weekStatus === "active" || weekStatus === "upcoming")) {
    const targetIso = weekStatus === "active" ? currentWeek.end_at : currentWeek.start_at;
    intervalId = setInterval(() => {
      const span = document.querySelector("#home-week-countdown span");
      if (span) span.textContent = formatCountdown(targetIso);
    }, 1000);
  }

  return () => {
    if (intervalId) clearInterval(intervalId);
  };
}
