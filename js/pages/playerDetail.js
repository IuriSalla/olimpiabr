/**
 * Página de Detalhe do Membro — Evolução semanal (Chart.js), Power %,
 * marcos de troféus, níveis de cartas-chave e histórico de pontuações.
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatDateTime,
  formatNumber,
  formatPointsK,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
} from "../utils/sanitize.js";
import { icon } from "../components/icons.js";
import { renderCardChip } from "../components/cardChip.js";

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

  const cardMap = new Map(ctx.cardCatalog.map((c) => [c.id, c]));
  const bossMap = new Map(ctx.bosses.map((b) => [b.id, b]));
  const weekMap = new Map(ctx.weeks.map((w) => [w.id, w]));
  const deckMap = new Map(ctx.decks.map((d) => [d.id, d]));

  const playerEntries = ctx.scoreEntries.filter((s) => s.player_id === player.id);
  const myKeyCards = ctx.playerCards.filter((pc) => pc.player_id === player.id);

  // Série cronológica semanal (melhor soma dos 3 chefes em K por semana)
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
    return {
      week: wk,
      byKey,
      totalK,
      metGoal: totalK >= (wk.min_points_k || ctx.minWeekPointsK),
    };
  });

  // Marcos de troféus reais do Plants on Fire
  const milestones = [
    { label: "Co-op (300+)", unlocked: player.trophies >= 300 },
    { label: "Clube (550+)", unlocked: player.trophies >= 550 },
    { label: "Variantes & Rumble (700+)", unlocked: player.trophies >= 700 },
  ];

  container.innerHTML = `
    <section class="page-section">
      <div>
        <a href="#/players" class="btn btn-ghost btn-sm" style="margin-bottom:0.45rem; padding-left:0;">
          ${icon("arrowLeft", 15)} Voltar para Jogadores
        </a>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;">
          <h1 class="page-title">${escapeHtml(player.nickname)}</h1>
          <span class="badge ${roleBadgeClass(player.role)}">${roleLabel(player.role)}</span>
          ${
            !player.active
              ? `<span class="badge badge-neutral">Inativo</span>`
              : player.belowGoal
              ? `<span class="badge badge-danger">Abaixo da meta</span>`
              : `<span class="badge badge-green">Na meta</span>`
          }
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
          <span class="kpi-label">Power da Conta</span>
          <span class="kpi-value accent-fire mono">${player.account_power_pct}%</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Troféus</span>
          <span class="kpi-value mono">${formatNumber(player.trophies)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Semana Atual</span>
          <span class="kpi-value accent-green mono">${formatPointsK(player.currentWeekTotalK)}</span>
          <span class="kpi-meta">Meta ${formatPointsK(ctx.minWeekPointsK)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Acumulado</span>
          <span class="kpi-value mono">${formatPointsK(player.totalAccumulatedK)}</span>
        </div>
      </div>

      <!-- Gráfico de evolução semanal + cartas-chave -->
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("chart", 16)} Evolução Semanal (em K)</h2>
          </div>
          <div class="chart-box">
            <canvas id="player-weekly-chart" aria-label="Gráfico de pontos semanais em K"></canvas>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Resumo por Semana</h2>
          </div>
          <div style="display:flex; flex-direction:column; gap:0.55rem;">
            ${weeklyRows
              .map(
                (r) => `
              <div class="deck-card" style="padding:0.8rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                  <strong>${escapeHtml(r.week.label)}</strong>
                  <span class="badge ${r.metGoal ? "badge-green" : "badge-danger"}">
                    ${formatPointsK(r.totalK)}
                  </span>
                </div>
                <div class="card-muted mono" style="font-size:0.76rem; display:flex; flex-wrap:wrap; gap:0.75rem;">
                  <span>Beetlejuice: ${formatPointsK(r.byKey.capn_beetlejuice)}</span>
                  <span>Wasp: ${formatPointsK(r.byKey.queen_wasp)}</span>
                  <span>G. Beetle: ${formatPointsK(r.byKey.golden_beetle)}</span>
                </div>
              </div>
            `
              )
              .join("")}
          </div>

          ${
            myKeyCards.length > 0
              ? `
            <hr class="divider" style="margin:1rem 0 0.75rem;" />
            <div style="font-size:0.8rem; font-weight:700; color:var(--text-secondary); margin-bottom:0.45rem;">
              Cartas-chave registradas
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
              ${myKeyCards
                .map((pc) => {
                  const card = cardMap.get(pc.card_id);
                  return `<span style="display:inline-flex; align-items:center; gap:0.3rem;">${renderCardChip(
                    card,
                    { showCost: true }
                  )}<span class="badge badge-neutral mono">Nv.${pc.level}</span></span>`;
                })
                .join("")}
            </div>
          `
              : ""
          }
        </div>
      </div>

      <!-- Lançamentos Detalhados -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Histórico de Pontuações (${playerEntries.length})</h2>
        </div>
        ${
          playerEntries.length === 0
            ? `<div class="empty-state">Nenhum lançamento registrado.</div>`
            : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Semana / Chefe</th>
                  <th>Pontos</th>
                  <th>Deck</th>
                  <th>Status</th>
                  <th>Notas / Print</th>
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
                        <div class="card-muted" style="font-size:0.75rem;">${escapeHtml(
                          week ? week.label : ""
                        )}</div>
                      </td>
                      <td class="mono" style="font-weight:700;">${formatPointsK(e.points_k)}</td>
                      <td class="card-muted">${escapeHtml(deck ? deck.name : "—")}</td>
                      <td>
                        <span class="badge ${scoreStatusBadgeClass(e.status)}">${scoreStatusLabel(
                      e.status
                    )}</span>
                      </td>
                      <td class="card-muted" style="font-size:0.8rem;">
                        ${escapeHtml(
                          [e.hp_lost_note, e.note].filter(Boolean).join(" · ") || "—"
                        )}
                        ${
                          safeUrl
                            ? ` · <a href="${escapeHtml(
                                safeUrl
                              )}" target="_blank" rel="noopener noreferrer" class="proof-link">Print ${icon(
                                "link",
                                12
                              )}</a>`
                            : ""
                        }
                      </td>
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
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctxItem) => ` ${formatPointsK(ctxItem.parsed.y)}`,
              },
            },
          },
          scales: {
            x: { ticks: { color: tickColor }, grid: { color: gridColor } },
            y: {
              beginAtZero: true,
              ticks: {
                color: tickColor,
                callback: (v) => `${v}K`,
              },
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
