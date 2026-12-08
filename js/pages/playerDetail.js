/**
 * Página de Detalhe do Jogador — Gráficos de evolução (Chart.js) e histórico.
 */

import { repository } from "../data/repository.js";
import {
  escapeHtml,
  formatDateTime,
  formatNumber,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
} from "../utils/sanitize.js";
import { icon } from "../components/icons.js";

export async function renderPlayerDetailPage(container, { params }) {
  const playerId = params?.id;
  const [ctx, trophyHistory] = await Promise.all([
    repository.getDashboardContext(),
    playerId ? repository.getPlayerTrophyHistory(playerId) : Promise.resolve([]),
  ]);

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

  const phaseMap = new Map(ctx.phases.map((ph) => [ph.id, ph]));
  const warMap = new Map(ctx.wars.map((w) => [w.id, w]));

  const playerEntries = ctx.scoreEntries.filter((s) => s.player_id === player.id);
  const approvedEntries = playerEntries.filter((s) => s.status === "approved");

  const orderedPhases = [...ctx.phases].sort(
    (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
  );
  const pointsSeriesLabels = [];
  const pointsSeriesValues = [];

  orderedPhases.forEach((ph) => {
    const entry = approvedEntries.find((e) => e.phase_id === ph.id);
    if (entry) {
      const war = warMap.get(ph.war_id);
      const shortWar = war ? war.name.split("—")[0].trim() : "Guerra";
      pointsSeriesLabels.push(`${shortWar} · F${ph.order}`);
      pointsSeriesValues.push(entry.points);
    }
  });

  const warSummaries = ctx.wars.map((w) => {
    const warPhases = ctx.phases.filter((ph) => ph.war_id === w.id);
    const phaseIds = new Set(warPhases.map((ph) => ph.id));
    const entries = approvedEntries.filter((e) => phaseIds.has(e.phase_id));
    const total = entries.reduce((acc, e) => acc + e.points, 0);
    return {
      war: w,
      phasesPlayed: entries.length,
      totalPhases: warPhases.length,
      total,
      metGoal: total >= (w.min_points_goal || ctx.minPointsGoal),
    };
  });

  container.innerHTML = `
    <section class="page-section">
      <div>
        <a href="#/players" class="btn btn-ghost btn-sm" style="margin-bottom:0.5rem; padding-left:0;">
          ${icon("arrowLeft", 15)} Voltar para Jogadores
        </a>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.55rem;">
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
      </div>

      <div class="grid-kpi">
        <div class="kpi-card">
          <span class="kpi-label">Nível</span>
          <span class="kpi-value mono">${formatNumber(player.level)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Troféus</span>
          <span class="kpi-value accent-fire mono">${formatNumber(player.trophies)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Guerra Atual</span>
          <span class="kpi-value accent-green mono">${formatNumber(player.currentWarPoints)}</span>
          <span class="kpi-meta">Meta ${formatNumber(ctx.minPointsGoal)}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Acumulados</span>
          <span class="kpi-value mono">${formatNumber(player.totalPoints)}</span>
          <span class="kpi-meta">${approvedEntries.length} fases</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("chart", 16)} Pontos por Fase</h2>
          </div>
          ${
            pointsSeriesValues.length > 0
              ? `<div class="chart-box"><canvas id="player-points-chart" aria-label="Evolução de pontos"></canvas></div>`
              : `<div class="empty-state">Sem pontuações aprovadas ainda.</div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("trophy", 16)} Evolução de Troféus</h2>
          </div>
          ${
            trophyHistory.length > 0
              ? `<div class="chart-box"><canvas id="player-trophies-chart" aria-label="Evolução de troféus"></canvas></div>`
              : `<div class="empty-state">Sem histórico de troféus.</div>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Histórico de Guerras</h2>
        </div>
        <div class="grid-2">
          ${warSummaries
            .map(
              (ws) => `
            <div class="deck-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <strong>${escapeHtml(ws.war.name)}</strong>
                <span class="badge ${ws.metGoal ? "badge-green" : "badge-danger"}">
                  ${ws.metGoal ? "Meta batida" : "Abaixo"}
                </span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:baseline;">
                <span class="card-muted">${ws.phasesPlayed}/${ws.totalPhases} fases</span>
                <span class="mono" style="font-size:1.1rem; font-weight:700; color:var(--brand-green-bright);">
                  ${formatNumber(ws.total)} pts
                </span>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Lançamentos</h2>
          <span class="badge badge-neutral">${playerEntries.length}</span>
        </div>
        ${
          playerEntries.length === 0
            ? `<div class="empty-state">Nenhum lançamento encontrado.</div>`
            : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fase</th>
                  <th>Pontos</th>
                  <th>Status</th>
                  <th>Observação</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                ${playerEntries
                  .map((e) => {
                    const ph = phaseMap.get(e.phase_id);
                    const safeProof = sanitizeUrl(e.proof_url);
                    return `
                    <tr>
                      <td><strong>${escapeHtml(ph ? ph.name : "Fase removida")}</strong></td>
                      <td class="mono" style="font-weight:700;">${formatNumber(e.points)}</td>
                      <td>
                        <span class="badge ${scoreStatusBadgeClass(e.status)}">
                          ${scoreStatusLabel(e.status)}
                        </span>
                      </td>
                      <td class="card-muted">
                        ${escapeHtml(e.note || "—")}
                        ${
                          safeProof
                            ? ` · <a href="${escapeHtml(
                                safeProof
                              )}" target="_blank" rel="noopener noreferrer" class="proof-link">Print ${icon(
                                "link",
                                12
                              )}</a>`
                            : ""
                        }
                      </td>
                      <td class="mono card-muted" style="font-size:0.78rem;">${formatDateTime(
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

  const charts = [];
  if (typeof window.Chart !== "undefined") {
    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          ticks: { color: "#9cb2a4", font: { size: 11 } },
          grid: { color: "rgba(156, 178, 164, 0.07)" },
        },
        y: {
          ticks: { color: "#9cb2a4", font: { size: 11 } },
          grid: { color: "rgba(156, 178, 164, 0.07)" },
        },
      },
    };

    const ptsCanvas = document.getElementById("player-points-chart");
    if (ptsCanvas && pointsSeriesValues.length > 0) {
      charts.push(
        new window.Chart(ptsCanvas, {
          type: "line",
          data: {
            labels: pointsSeriesLabels,
            datasets: [
              {
                label: "Pontos",
                data: pointsSeriesValues,
                borderColor: "#22c55e",
                backgroundColor: "rgba(34, 197, 94, 0.14)",
                fill: true,
                tension: 0.3,
                pointRadius: 3.5,
                pointBackgroundColor: "#4ade80",
              },
            ],
          },
          options: commonOptions,
        })
      );
    }

    const trCanvas = document.getElementById("player-trophies-chart");
    if (trCanvas && trophyHistory.length > 0) {
      charts.push(
        new window.Chart(trCanvas, {
          type: "line",
          data: {
            labels: trophyHistory.map((h) => h.label),
            datasets: [
              {
                label: "Troféus",
                data: trophyHistory.map((h) => h.trophies),
                borderColor: "#f97316",
                backgroundColor: "rgba(249, 115, 22, 0.14)",
                fill: true,
                tension: 0.3,
                pointRadius: 3.5,
                pointBackgroundColor: "#fb923c",
              },
            ],
          },
          options: commonOptions,
        })
      );
    }
  }

  return () => {
    charts.forEach((c) => c.destroy());
  };
}
