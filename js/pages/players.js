/**
 * Ranking / Tabela de Jogadores — enxuta, clara e 100% em Português (BR).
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
    sortKey: "currentWeekTotalK",
    sortDir: "desc",
  };

  function getValue(p, key) {
    if (key === "role") return ROLE_ORDER[p.role] || 0;
    if (key === "lastUpdate") return new Date(p.lastUpdate || 0).getTime();
    return Number(p[key]) || 0;
  }

  function getFilteredAndSorted() {
    const query = state.search.trim().toLowerCase();
    const filtered = playerStats.filter((p) => {
      if (!p.active) return false;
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
    if (countEl) countEl.textContent = `${rows.length} jogadores`;

    const columns = [
      { key: "nickname", label: "Jogador" },
      { key: "role", label: "Cargo" },
      { key: "trophies", label: "Troféus" },
      { key: "account_power_pct", label: "Poder" },
      { key: "currentWeekTotalK", label: "Semana" },
      { key: "totalAccumulatedK", label: "Acumulado" },
      { key: "lastUpdate", label: "Atualização" },
    ];

    const mount = container.querySelector("#players-table-mount");
    if (!mount) return;

    if (rows.length === 0) {
      mount.innerHTML = `<div class="empty-state">Nenhum jogador encontrado.</div>`;
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table" style="min-width:600px;">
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
              .map(
                (p) => `
              <tr class="${p.belowGoal ? "row-below-goal" : ""}">
                <td>
                  <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem;">
                    <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                      ${escapeHtml(p.nickname)}
                    </a>
                    ${
                      p.belowGoal
                        ? `<span class="badge badge-danger">Abaixo da meta</span>`
                        : ""
                    }
                  </div>
                </td>
                <td><span class="badge ${roleBadgeClass(p.role)}">${roleLabel(p.role)}</span></td>
                <td class="mono">${formatNumber(p.trophies)}</td>
                <td class="mono">${p.account_power_pct}%</td>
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
            `
              )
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
          <h1 class="page-title">Ranking do Clube</h1>
          <p class="page-subtitle">
            ${escapeHtml(
              currentWeek ? currentWeek.label : "Clube"
            )} · Meta semanal: <strong class="mono">${formatPointsK(minWeekPointsK)}</strong>
          </p>
        </div>
        <span id="players-count-label" class="badge badge-neutral"></span>
      </div>

      <div class="card">
        <div class="toolbar" style="margin-bottom:1rem;">
          <label for="players-search" class="sr-only">Buscar jogador</label>
          <input
            id="players-search"
            type="search"
            class="input"
            placeholder="Buscar apelido…"
            autocomplete="off"
          />

          <label for="players-role-filter" class="sr-only">Cargo</label>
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

  renderTable();
}
