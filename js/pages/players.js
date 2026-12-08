/**
 * Página 2 — Tabela de Progressão do Clube.
 * Colunas: nickname, cargo, troféus, Power %, melhor por chefe (3),
 * total semana, total acumulado, última atualização.
 */

import { repository } from "../data/repository.js";
import {
  escapeHtml,
  formatDateTime,
  formatNumber,
  formatPointsK,
  roleBadgeClass,
  roleLabel,
} from "../utils/sanitize.js";

const ROLE_ORDER = { lider: 3, co_lider: 2, membro: 1 };

export async function renderPlayersPage(container) {
  const ctx = await repository.getDashboardContext();
  const { playerStats, minWeekPointsK, currentWeek } = ctx;

  const state = {
    search: "",
    role: "all",
    onlyBelowGoal: false,
    showInactive: false,
    sortKey: "currentWeekTotalK",
    sortDir: "desc",
  };

  function getValue(p, key) {
    if (key === "boss_beetlejuice") return p.bossScores.capn_beetlejuice;
    if (key === "boss_wasp") return p.bossScores.queen_wasp;
    if (key === "boss_golden") return p.bossScores.golden_beetle;
    if (key === "role") return ROLE_ORDER[p.role] || 0;
    if (key === "lastUpdate") return new Date(p.lastUpdate || 0).getTime();
    return Number(p[key]) || 0;
  }

  function getFilteredAndSorted() {
    const query = state.search.trim().toLowerCase();
    const filtered = playerStats.filter((p) => {
      if (!state.showInactive && !p.active) return false;
      if (state.role !== "all" && p.role !== state.role) return false;
      if (state.onlyBelowGoal && !p.belowGoal) return false;
      if (query && !p.nickname.toLowerCase().includes(query)) return false;
      return true;
    });

    const dir = state.sortDir === "asc" ? 1 : -1;
    filtered.sort((a, b) => {
      if (state.sortKey === "nickname") {
        return a.nickname.localeCompare(b.nickname, "pt-BR") * dir;
      }
      const valA = getValue(a, state.sortKey);
      const valB = getValue(b, state.sortKey);
      if (valA === valB) return a.nickname.localeCompare(b.nickname, "pt-BR");
      return (valA - valB) * dir;
    });

    return filtered;
  }

  function renderSortIndicator(key) {
    if (state.sortKey !== key) return `<span style="opacity:0.3;">↕</span>`;
    return state.sortDir === "asc" ? "↑" : "↓";
  }

  function renderTable() {
    const rows = getFilteredAndSorted();
    const countEl = container.querySelector("#players-count-label");
    if (countEl) countEl.textContent = `${rows.length} membros`;

    const columns = [
      { key: "nickname", label: "Jogador" },
      { key: "role", label: "Cargo" },
      { key: "trophies", label: "Troféus" },
      { key: "account_power_pct", label: "Power" },
      { key: "boss_beetlejuice", label: "Beetlejuice" },
      { key: "boss_wasp", label: "Q. Wasp" },
      { key: "boss_golden", label: "G. Beetle" },
      { key: "currentWeekTotalK", label: "Semana" },
      { key: "totalAccumulatedK", label: "Acumulado" },
      { key: "lastUpdate", label: "Atualização" },
    ];

    const mount = container.querySelector("#players-table-mount");
    if (!mount) return;

    if (rows.length === 0) {
      mount.innerHTML = `<div class="empty-state">Nenhum membro encontrado com os filtros aplicados.</div>`;
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              ${columns
                .map(
                  (col) => `
                <th aria-sort="${
                  state.sortKey === col.key
                    ? state.sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }">
                  <button type="button" class="sort-btn" data-sort="${col.key}">
                    <span>${col.label}</span>
                    ${renderSortIndicator(col.key)}
                  </button>
                </th>
              `
                )
                .join("")}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((p) => {
                const rowClasses = [
                  p.belowGoal ? "row-below-goal" : "",
                  !p.active ? "row-inactive" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                const statusTag = !p.active
                  ? `<span class="badge badge-neutral">Inativo</span>`
                  : p.belowGoal
                  ? `<span class="badge badge-danger">Abaixo</span>`
                  : "";

                const pendTag =
                  p.pendingCount > 0
                    ? `<span class="badge badge-warning">${p.pendingCount} pend.</span>`
                    : "";

                return `
                <tr class="${rowClasses}">
                  <td>
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem;">
                      <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                        ${escapeHtml(p.nickname)}
                      </a>
                      ${statusTag}
                      ${pendTag}
                    </div>
                  </td>
                  <td><span class="badge ${roleBadgeClass(p.role)}">${roleLabel(p.role)}</span></td>
                  <td class="mono">${formatNumber(p.trophies)}</td>
                  <td class="mono">${p.account_power_pct}%</td>
                  <td class="mono">${
                    p.bossScores.capn_beetlejuice
                      ? formatPointsK(p.bossScores.capn_beetlejuice)
                      : "—"
                  }</td>
                  <td class="mono">${
                    p.bossScores.queen_wasp ? formatPointsK(p.bossScores.queen_wasp) : "—"
                  }</td>
                  <td class="mono">${
                    p.bossScores.golden_beetle ? formatPointsK(p.bossScores.golden_beetle) : "—"
                  }</td>
                  <td class="mono" style="font-weight:700; color:${
                    p.belowGoal ? "var(--status-danger-text)" : "var(--brand-green-bright)"
                  };">
                    ${formatPointsK(p.currentWeekTotalK)}
                  </td>
                  <td class="mono">${formatPointsK(p.totalAccumulatedK)}</td>
                  <td class="card-muted mono" style="font-size:0.76rem;">
                    ${formatDateTime(p.lastUpdate)}
                  </td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    mount.querySelectorAll("[data-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = key === "nickname" ? "asc" : "desc";
        }
        renderTable();
      });
    });
  }

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Progressão dos Membros</h1>
          <p class="page-subtitle">
            ${escapeHtml(
              currentWeek ? currentWeek.label : "Clube"
            )} · Meta semanal: <strong class="mono">${formatPointsK(
    minWeekPointsK
  )}</strong> · Clique em um jogador para ver a evolução semanal.
          </p>
        </div>
        <span id="players-count-label" class="badge badge-neutral"></span>
      </div>

      <div class="card">
        <div class="toolbar" style="margin-bottom:1rem;">
          <label for="players-search" class="sr-only">Buscar membro</label>
          <input
            id="players-search"
            type="search"
            class="input"
            placeholder="Buscar por apelido…"
            autocomplete="off"
          />

          <label for="players-role-filter" class="sr-only">Filtrar por cargo</label>
          <select id="players-role-filter" class="select">
            <option value="all">Todos os cargos</option>
            <option value="lider">Admin</option>
            <option value="co_lider">Co-líder</option>
            <option value="membro">Membro</option>
          </select>

          <label class="filter-pill">
            <input id="players-below-goal" type="checkbox" />
            <span>Abaixo da meta</span>
          </label>

          <label class="filter-pill">
            <input id="players-show-inactive" type="checkbox" />
            <span>Incluir inativos</span>
          </label>
        </div>

        <div id="players-table-mount"></div>
      </div>
    </section>
  `;

  container.querySelector("#players-search")?.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderTable();
  });
  container.querySelector("#players-role-filter")?.addEventListener("change", (e) => {
    state.role = e.target.value;
    renderTable();
  });
  container.querySelector("#players-below-goal")?.addEventListener("change", (e) => {
    state.onlyBelowGoal = e.target.checked;
    renderTable();
  });
  container.querySelector("#players-show-inactive")?.addEventListener("change", (e) => {
    state.showInactive = e.target.checked;
    renderTable();
  });

  renderTable();
}
