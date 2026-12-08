/**
 * Página 1 — Início (Corrida de Pontos do Clube Olímpia BR).
 * Semana atual, contagem regressiva até virar a semana, 3 cartões de chefe
 * (modificador + melhor deck do clube), Top 5 da semana e total do clube.
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatCountdown,
  formatPointsK,
  formatShortDate,
  getWeekStatus,
  weekStatusBadgeClass,
  weekStatusLabel,
} from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "../components/icons.js";

export async function renderHomePage(container, { currentUser }) {
  const ctx = await repository.getDashboardContext();
  const {
    clubSettings,
    playerStats,
    currentWeek,
    currentWeekBosses,
    minWeekPointsK,
    pendingEntries,
    decks,
    bossDecks,
    deckVotes,
  } = ctx;

  const activePlayers = playerStats.filter((p) => p.active);
  const clubWeekTotalK =
    Math.round(activePlayers.reduce((sum, p) => sum + p.currentWeekTotalK, 0) * 10) / 10;
  const goalMetCount = activePlayers.filter((p) => !p.belowGoal).length;
  const belowGoalPlayers = activePlayers
    .filter((p) => p.belowGoal)
    .sort((a, b) => a.currentWeekTotalK - b.currentWeekTotalK);

  const top5 = [...activePlayers]
    .sort((a, b) => b.currentWeekTotalK - a.currentWeekTotalK || b.account_power_pct - a.account_power_pct)
    .slice(0, 5);

  const weekStatus = getWeekStatus(currentWeek);
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  // Melhor deck do clube por chefe na semana atual (por votos, fallback prioridade #1)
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
        votes: bestCount,
        totalVotes: votes.length,
      };
    }
    const firstLink = bossDecks.find((bd) => bd.boss_id === bossId);
    const deck = firstLink ? deckMap.get(firstLink.deck_id) : null;
    return {
      name: deck ? deck.name : "Sem deck vinculado",
      pct: 0,
      votes: 0,
      totalVotes: 0,
    };
  }

  container.innerHTML = `
    <section class="page-section">
      <!-- Hero da Semana Atual -->
      <div class="card card-hero">
        <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:1rem;">
          <div style="display:flex; flex-direction:column; gap:0.38rem;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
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
                  ? `<span class="card-muted mono" style="font-size:0.78rem;">${formatShortDate(
                      currentWeek.start_at
                    )} – ${formatShortDate(currentWeek.end_at)} · Meta ${formatPointsK(
                      minWeekPointsK
                    )}</span>`
                  : ""
              }
            </div>
            <h1 class="page-title">Corrida do Clube · ${escapeHtml(
              currentWeek ? currentWeek.label : "Sem semana ativa"
            )}</h1>
            <p class="page-subtitle">Ciclo semanal terça a terça · 3 chefes fixos com modificadores semanais.</p>
          </div>

          <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.65rem;">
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
              <a href="#/player" class="btn btn-primary btn-sm">${icon("plus", 14)} Enviar pontuação</a>
              <a href="#/race" class="btn btn-secondary btn-sm">Ver Corrida</a>
            </div>
          </div>
        </div>
      </div>

      <!-- KPIs -->
      <div class="grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Total do Clube</span>
          <span class="kpi-value accent-fire mono">${formatPointsK(clubWeekTotalK)}</span>
          <span class="kpi-meta">Soma dos 3 chefes</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Na Meta (${formatPointsK(minWeekPointsK)})</span>
          <span class="kpi-value accent-green mono">${goalMetCount}/${activePlayers.length}</span>
          <span class="kpi-meta">${belowGoalPlayers.length} abaixo da meta</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Membros Ativos</span>
          <span class="kpi-value mono">${activePlayers.length}/${clubSettings.member_limit}</span>
          <span class="kpi-meta">${clubSettings.attempts_per_boss} tentativas/chefe</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Pendentes</span>
          <span class="kpi-value mono">${pendingEntries.length}</span>
          <span class="kpi-meta">
            ${
              isAdmin(currentUser)
                ? `<a href="#/admin">Revisar no Admin</a>`
                : "Aguardando aprovação"
            }
          </span>
        </div>
      </div>

      <!-- 3 Cartões de Chefe da Semana -->
      <div>
        <div class="card-header" style="margin-bottom:0.7rem;">
          <h2 class="card-title">Chefes da Semana</h2>
          <a href="#/race" class="btn btn-ghost btn-sm">Ver guias e decks ${icon("arrowRight", 14)}</a>
        </div>
        <div class="grid-3">
          ${currentWeekBosses
            .map((boss) => {
              const meta = bossMeta(boss.boss_key);
              const topDeck = getTopDeckForBoss(boss.id);
              return `
              <article class="boss-card">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                  <strong style="font-size:1.02rem;">${meta.emblem} ${escapeHtml(meta.name)}</strong>
                  <span class="badge badge-fire">${escapeHtml(boss.modifier_name)}</span>
                </div>

                <div class="modifier-box">
                  ${escapeHtml(boss.modifier_text)}
                </div>

                <div style="margin-top:auto; display:flex; flex-direction:column; gap:0.45rem;">
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.79rem;">
                    <span class="card-muted">Melhor deck do clube</span>
                    <strong class="mono">${topDeck.totalVotes ? `${topDeck.pct}%` : "#1"}</strong>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                    <span style="font-weight:600; font-size:0.86rem;">${escapeHtml(topDeck.name)}</span>
                    <a href="#/race/${encodeURIComponent(
                      boss.boss_key
                    )}" class="btn btn-secondary btn-sm">Abrir</a>
                  </div>
                </div>
              </article>
            `;
            })
            .join("")}
        </div>
      </div>

      <!-- Top 5 da Semana + Abaixo da Meta -->
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("trophy", 16)} Top 5 da Semana</h2>
            <a href="#/players" class="btn btn-ghost btn-sm">Ver todos ${icon("arrowRight", 14)}</a>
          </div>
          <ol class="rank-list">
            ${top5
              .map(
                (p, idx) => `
              <li class="rank-item">
                <div style="display:flex; align-items:center; gap:0.72rem; min-width:0;">
                  <span class="rank-pos pos-${idx + 1}">${idx + 1}</span>
                  <div style="min-width:0;">
                    <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                      ${escapeHtml(p.nickname)}
                    </a>
                    <div class="card-muted mono" style="font-size:0.75rem;">
                      Power ${p.account_power_pct}% · ${p.trophies} troféus
                    </div>
                  </div>
                </div>
                <strong class="mono" style="color:var(--brand-green-bright); font-size:0.95rem;">
                  ${formatPointsK(p.currentWeekTotalK)}
                </strong>
              </li>
            `
              )
              .join("")}
          </ol>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("alert", 16)} Abaixo da Meta</h2>
            <span class="badge ${belowGoalPlayers.length ? "badge-danger" : "badge-green"}">${
    belowGoalPlayers.length
  } membros</span>
          </div>
          ${
            belowGoalPlayers.length === 0
              ? `<div class="empty-state">Todos os membros ativos atingiram ${formatPointsK(
                  minWeekPointsK
                )} nesta semana.</div>`
              : `
            <ul class="rank-list">
              ${belowGoalPlayers
                .slice(0, 5)
                .map((p) => {
                  const pct = Math.min(
                    100,
                    Math.round((p.currentWeekTotalK / Math.max(1, minWeekPointsK)) * 100)
                  );
                  return `
                  <li class="rank-item" style="flex-direction:column; align-items:stretch; gap:0.38rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                      <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                        ${escapeHtml(p.nickname)}
                      </a>
                      <span class="mono" style="font-size:0.8rem; color:var(--status-danger-text); font-weight:700;">
                        ${formatPointsK(p.currentWeekTotalK)} / ${formatPointsK(minWeekPointsK)}
                      </span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%;"></div>
                    </div>
                  </li>
                `;
                })
                .join("")}
            </ul>
          `
          }
        </div>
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
