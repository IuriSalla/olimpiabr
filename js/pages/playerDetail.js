/**
 * Detalhe do Jogador — 100% Português (BR).
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatDateTime,
  formatNumber,
  formatPointsK,
  renderGoalBadgesHtml,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
} from "../utils/sanitize.js";
import { icon } from "../components/icons.js";

export async function renderPlayerDetailPage(container, { params }) {
  const playerId = params?.id;
  const ctx = await repository.getDashboardContext();
  const player = ctx.playerStats.find((p) => p.id === playerId);

  if (!player) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state">
          <h2>Jogador não encontrado</h2>
          <a href="#/players" class="btn btn-secondary">${icon("arrowLeft", 15)} Voltar</a>
        </div>
      </section>
    `;
    return;
  }

  const bossMap = new Map(ctx.bosses.map((b) => [b.id, b]));
  const weekMap = new Map(ctx.weeks.map((w) => [w.id, w]));
  const deckMap = new Map(ctx.decks.map((d) => [d.id, d]));

  const playerEntries = ctx.scoreEntries.filter((s) => s.player_id === player.id);

  const orderedWeeks = [...ctx.weeks].sort(
    (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
  );

  const weeklyRows = orderedWeeks.map((wk) => {
    const wkBosses = ctx.bosses.filter((b) => b.week_id === wk.id);
    const byKey = { capn_beetlejuice: 0, queen_wasp: 0, golden_beetle: 0 };
    wkBosses.forEach((b) => {
      byKey[b.boss_key] = ctx.bestByPlayerBoss.get(`${player.id}::${b.id}`) || 0;
    });
    const totalK =
      Math.round((byKey.capn_beetlejuice + byKey.queen_wasp + byKey.golden_beetle) * 10) / 10;
    return { week: wk, byKey, totalK };
  });

  const milestones = [
    { label: "Cooperativo (300+)", unlocked: player.trophies >= 300 },
    { label: "Clube (550+)", unlocked: player.trophies >= 550 },
    { label: "Variantes e Xadrez (700+)", unlocked: player.trophies >= 700 },
  ];

  container.innerHTML = `
    <section class="page-section">
      <div>
        <a href="#/players" class="btn btn-ghost btn-sm" style="margin-bottom:0.45rem; padding-left:0;">
          ${icon("arrowLeft", 15)} Voltar ao Ranking
        </a>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;">
          <h1 class="page-title">${escapeHtml(player.nickname)}</h1>
          <span class="badge ${roleBadgeClass(player.role)}">${roleLabel(player.role)}</span>
          ${renderGoalBadgesHtml(player.goalInfo)}
        </div>
        <div style="max-width:340px; margin-top:0.55rem;">
          <div class="goal-progress-head" style="margin-bottom:0.25rem;">
            <span class="card-muted">${
              player.goalInfo.nextGoalNumber === null
                ? "Todas as 3 metas gerais batidas!"
                : `Progresso rumo à Meta ${player.goalInfo.nextGoalNumber} (${formatPointsK(
                    player.goalInfo.nextGoalTargetK
                  )})`
            }</span>
            <strong class="mono">${player.goalInfo.progressPct}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${player.goalInfo.progressPct}%;"></div>
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.5rem;">
          ${milestones
            .map(
              (m) =>
                `<span class="badge ${m.unlocked ? "badge-green" : "badge-neutral"}">${
                  m.unlocked ? "✓ " : ""
                }${m.label}</span>`
            )
            .join("")}
        </div>
      </div>

      <div class="grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Poder da Conta</span>
          <span class="kpi-value accent-fire mono">${player.account_power_pct}%</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Troféus</span>
          <span class="kpi-value mono">${formatNumber(player.trophies)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Semana Atual</span>
          <span class="kpi-value accent-green mono">${formatPointsK(player.currentWeekTotalK)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Acumulado</span>
          <span class="kpi-value mono">${formatPointsK(player.totalAccumulatedK)}</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("chart", 16)} Evolução Semanal (em K)</h2>
          </div>
          <div class="chart-box">
            <canvas id="player-weekly-chart" aria-label="Evolução semanal em K"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Pontuação por Chefe</h2>
          </div>
          <div style="display:flex; flex-direction:column; gap:0.55rem;">
            ${weeklyRows
              .map(
                (r) => `
              <div class="deck-card" style="padding:0.8rem;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong>${escapeHtml(r.week.label)}</strong>
                  <strong class="mono" style="color:var(--brand-green-bright);">${formatPointsK(
                    r.totalK
                  )}</strong>
                </div>
                <div class="card-muted mono" style="font-size:0.76rem; display:flex; flex-wrap:wrap; gap:0.65rem;">
                  <span>Cap. Besouro: ${formatPointsK(r.byKey.capn_beetlejuice)}</span>
                  <span>Rainha Vespa: ${formatPointsK(r.byKey.queen_wasp)}</span>
                  <span>Bes. Dourado: ${formatPointsK(r.byKey.golden_beetle)}</span>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Histórico de Pontuações (${playerEntries.length})</h2>
        </div>
        ${
          playerEntries.length === 0
            ? `<div class="empty-state">Nenhuma pontuação registrada ainda.</div>`
            : `
          <div class="table-wrap">
            <table class="data-table" style="min-width:560px;">
              <thead>
                <tr>
                  <th>Chefe</th>
                  <th>Pontos</th>
                  <th>Deck</th>
                  <th>Situação</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                ${playerEntries
                  .map((e) => {
                    const boss = bossMap.get(e.boss_id);
                    const week = boss ? weekMap.get(boss.week_id) : null;
                    const meta = boss ? bossMeta(boss.boss_key) : null;
                    const deck = e.deck_id ? deckMap.get(e.deck_id) : null;
                    const safeUrl = sanitizeUrl(e.screenshot_url);
                    return `
                    <tr>
                      <td>
                        <strong>${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"}</strong>
                        <div class="card-muted" style="font-size:0.74rem;">
                          ${escapeHtml(week ? week.label : "")}
                          ${
                            safeUrl
                              ? ` · <a href="${escapeHtml(
                                  safeUrl
                                )}" target="_blank" rel="noopener noreferrer" class="proof-link">Print</a>`
                              : ""
                          }
                        </div>
                      </td>
                      <td class="mono" style="font-weight:700;">${formatPointsK(e.points_k)}</td>
                      <td class="card-muted">${escapeHtml(deck ? deck.name : "—")}</td>
                      <td><span class="badge ${scoreStatusBadgeClass(e.status)}">${scoreStatusLabel(
                      e.status
                    )}</span></td>
                      <td class="mono card-muted" style="font-size:0.76rem;">${formatDateTime(
                        e.created_at
                      )}</td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    </section>
  `;

  let chart = null;
  if (typeof window.Chart !== "undefined") {
    const canvas = document.getElementById("player-weekly-chart");
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const tickColor = isLight ? "#425a4b" : "#9cb2a4";
    const gridColor = isLight ? "rgba(17, 31, 22, 0.08)" : "rgba(156, 178, 164, 0.08)";

    if (canvas && weeklyRows.length > 0) {
      chart = new window.Chart(canvas, {
        type: "line",
        data: {
          labels: weeklyRows.map((r) => r.week.label),
          datasets: [
            {
              label: "Total semanal (K)",
              data: weeklyRows.map((r) => r.totalK),
              borderColor: "#f97316",
              backgroundColor: "rgba(249, 115, 22, 0.16)",
              fill: true,
              tension: 0.3,
              pointRadius: 4.5,
              pointBackgroundColor: "#22c55e",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: {
              beginAtZero: true,
              ticks: { color: tickColor, callback: (v) => `${v}K` },
              grid: { color: gridColor },
            },
          },
        },
      });
    }
  }

  return () => {
    if (chart) chart.destroy();
  };
}
