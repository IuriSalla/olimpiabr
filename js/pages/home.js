/**
 * Página 1 — Início / Placar do Clã (layout limpo e focado).
 */

import { repository } from "../data/repository.js";
import {
  escapeHtml,
  formatCountdown,
  formatNumber,
  formatShortDate,
  getPhaseStatus,
  warStatusBadgeClass,
  warStatusLabel,
} from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "../components/icons.js";

export async function renderHomePage(container, { currentUser }) {
  const ctx = await repository.getDashboardContext();
  const {
    playerStats,
    currentWar,
    currentWarPhases,
    activePhase,
    minPointsGoal,
    pendingEntries,
    decks,
    deckVotes,
  } = ctx;

  const activePlayers = playerStats.filter((p) => p.active);
  const clanWarPoints = activePlayers.reduce((sum, p) => sum + p.currentWarPoints, 0);
  const goalMetCount = activePlayers.filter((p) => !p.belowGoal).length;
  const belowGoalPlayers = activePlayers
    .filter((p) => p.belowGoal)
    .sort((a, b) => a.currentWarPoints - b.currentWarPoints);

  const top5 = [...activePlayers]
    .sort((a, b) => b.currentWarPoints - a.currentWarPoints || b.trophies - a.trophies)
    .slice(0, 5);

  const phaseStatus = activePhase ? getPhaseStatus(activePhase) : null;

  let topDeckInfo = { name: "Sem votos", pct: 0, count: 0 };
  if (activePhase) {
    const votes = deckVotes.filter((v) => v.phase_id === activePhase.id);
    if (votes.length > 0) {
      const counts = new Map();
      votes.forEach((v) => counts.set(v.deck_id, (counts.get(v.deck_id) || 0) + 1));
      const [bestDeckId, bestCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      const deckObj = decks.find((d) => d.id === bestDeckId);
      topDeckInfo = {
        name: deckObj ? deckObj.name : "Deck removido",
        pct: Math.round((bestCount / votes.length) * 100),
        count: bestCount,
      };
    }
  }

  container.innerHTML = `
    <section class="page-section">
      <!-- Hero enxuto da Guerra Atual -->
      <div class="card card-hero">
        <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:1rem;">
          <div style="display:flex; flex-direction:column; gap:0.4rem;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;">
              ${
                currentWar
                  ? `<span class="badge ${warStatusBadgeClass(currentWar.status)}">${warStatusLabel(
                      currentWar.status
                    )}</span>`
                  : ""
              }
              ${
                currentWar
                  ? `<span class="card-muted mono" style="font-size:0.78rem;">${formatShortDate(
                      currentWar.start_at
                    )} – ${formatShortDate(currentWar.end_at)} · Meta ${formatNumber(
                      minPointsGoal
                    )} pts</span>`
                  : ""
              }
            </div>
            <h1 class="page-title">${escapeHtml(
              currentWar ? currentWar.name : "Nenhuma guerra ativa"
            )}</h1>
          </div>

          <div class="btn-group">
            <a href="#/player" class="btn btn-primary">${icon("plus", 15)} Lançar pontos</a>
            <a href="#/phases" class="btn btn-secondary">Ver decks</a>
          </div>
        </div>

        ${
          activePhase
            ? `
          <hr class="divider" style="margin:1rem 0 0.85rem;" />
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.85rem;">
            <div style="max-width:660px;">
              <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.25rem;">
                <span class="badge ${
                  phaseStatus === "active"
                    ? "badge-fire"
                    : phaseStatus === "upcoming"
                    ? "badge-info"
                    : "badge-neutral"
                }">
                  ${
                    phaseStatus === "active"
                      ? "Fase ativa"
                      : phaseStatus === "upcoming"
                      ? "Próxima fase"
                      : "Encerrada"
                  }
                </span>
                <strong style="font-size:0.96rem;">${escapeHtml(activePhase.name)}</strong>
              </div>
              <p class="card-muted">${escapeHtml(activePhase.objective)}</p>
            </div>
            ${
              phaseStatus === "active" || phaseStatus === "upcoming"
                ? `
              <div class="countdown-box" id="home-phase-countdown" aria-live="off">
                ${icon("clock", 14)}
                <span>${formatCountdown(
                  phaseStatus === "active" ? activePhase.end_at : activePhase.start_at
                )}</span>
              </div>
            `
                : ""
            }
          </div>
        `
            : ""
        }
      </div>

      <!-- 4 métricas principais -->
      <div class="grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Pontos do Clã</span>
          <span class="kpi-value accent-fire mono">${formatNumber(clanWarPoints)}</span>
          <span class="kpi-meta">${currentWarPhases.length} fases na guerra</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Na Meta</span>
          <span class="kpi-value accent-green mono">${goalMetCount}/${activePlayers.length}</span>
          <span class="kpi-meta">${belowGoalPlayers.length} abaixo de ${formatNumber(
    minPointsGoal
  )}</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Deck #1 da Fase</span>
          <span class="kpi-value" style="font-size:1rem; line-height:1.25;">${escapeHtml(
            topDeckInfo.name
          )}</span>
          <span class="kpi-meta">${topDeckInfo.pct}% (${topDeckInfo.count} votos)</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Pendentes</span>
          <span class="kpi-value mono">${pendingEntries.length}</span>
          <span class="kpi-meta">
            ${
              isAdmin(currentUser)
                ? `<a href="#/admin">Revisar no Admin</a>`
                : "Aguardando revisão"
            }
          </span>
        </div>
      </div>

      <!-- Top 5 e Atenção à Meta -->
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("trophy", 16)} Top 5 da Guerra</h2>
            <a href="#/players" class="btn btn-ghost btn-sm">Tabela completa ${icon(
              "arrowRight",
              14
            )}</a>
          </div>
          <ol class="rank-list">
            ${top5
              .map(
                (p, index) => `
              <li class="rank-item">
                <div style="display:flex; align-items:center; gap:0.75rem; min-width:0;">
                  <span class="rank-pos pos-${index + 1}">${index + 1}</span>
                  <div style="min-width:0;">
                    <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                      ${escapeHtml(p.nickname)}
                    </a>
                    <div class="card-muted mono" style="font-size:0.76rem;">
                      Nv. ${formatNumber(p.level)} · ${formatNumber(p.trophies)} troféus
                    </div>
                  </div>
                </div>
                <div class="mono" style="font-weight:700; font-size:0.96rem; color:var(--brand-green-bright);">
                  ${formatNumber(p.currentWarPoints)}
                </div>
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
              ? `<div class="empty-state">Todos os membros ativos atingiram a meta.</div>`
              : `
            <ul class="rank-list">
              ${belowGoalPlayers
                .slice(0, 5)
                .map((p) => {
                  const pct = Math.min(
                    100,
                    Math.round((p.currentWarPoints / Math.max(1, minPointsGoal)) * 100)
                  );
                  return `
                  <li class="rank-item" style="flex-direction:column; align-items:stretch; gap:0.4rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                      <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                        ${escapeHtml(p.nickname)}
                      </a>
                      <span class="mono" style="font-size:0.82rem; color:#fb7185; font-weight:700;">
                        ${formatNumber(p.currentWarPoints)} / ${formatNumber(minPointsGoal)}
                      </span>
                    </div>
                    <div class="progress-track" aria-label="${pct}% da meta">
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
  if (activePhase && (phaseStatus === "active" || phaseStatus === "upcoming")) {
    const targetIso = phaseStatus === "active" ? activePhase.end_at : activePhase.start_at;
    intervalId = setInterval(() => {
      const span = document.querySelector("#home-phase-countdown span");
      if (span) span.textContent = formatCountdown(targetIso);
    }, 1000);
  }

  return () => {
    if (intervalId) clearInterval(intervalId);
  };
}
