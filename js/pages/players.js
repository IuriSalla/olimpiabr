/**
 * Página 2 — Tabela de Progressão dos Jogadores (clean & scannable).
 */

import { repository } from "../data/repository.js";
import {
  escapeHtml,
  formatDateTime,
  formatNumber,
  roleBadgeClass,
  roleLabel,
} from "../utils/sanitize.js";

const ROLE_ORDER = { lider: 3, co_lider: 2, membro: 1 };

export async function renderPlayersPage(container) {
  const ctx = await repository.getDashboardContext();
  const { playerStats, minPointsGoal } = ctx;

  const state = {
    search: "",
    role: "all",
    onlyBelowGoal: false,
    showInactive: false,
    sortKey: "currentWarPoints",
    sortDir: "desc",
  };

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
      let valA;
      let valB;
      switch (state.sortKey) {
        case "nickname":
          return a.nickname.localeCompare(b.nickname, "pt-BR") * dir;
        case "role":
          valA = ROLE_ORDER[a.role] || 0;
          valB = ROLE_ORDER[b.role] || 0;
          break;
        case "lastUpdate":
          valA = new Date(a.lastUpdate || 0).getTime();
          valB = new Date(b.lastUpdate || 0).getTime();
          break;
        default:
          valA = Number(a[state.sortKey]) || 0;
          valB = Number(b[state.sortKey]) || 0;
      }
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
      { key: "level", label: "Nível" },
      { key: "trophies", label: "Troféus" },
      { key: "currentWarPoints", label: "Guerra Atual" },
      { key: "totalPoints", label: "Acumulados" },
      { key: "role", label: "Cargo" },
      { key: "lastUpdate", label: "Atualização" },
    ];

    const tableWrap = container.querySelector("#players-table-mount");
    if (!tableWrap) return;

    if (rows.length === 0) {
      tableWrap.innerHTML = `<div class="empty-state">Nenhum jogador encontrado com os filtros atuais.</div>`;
      return;
    }

    tableWrap.innerHTML = `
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

                const alertTag = !p.active
                  ? `<span class="badge badge-neutral">Inativo</span>`
                  : p.belowGoal
                  ? `<span class="badge badge-danger">Abaixo da meta</span>`
                  : "";

                const pendingTag =
                  p.pendingCount > 0
                    ? `<span class="badge badge-warning">${p.pendingCount} pend.</span>`
                    : "";

                return `
                <tr class="${rowClasses}">
                  <td>
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
                      <a href="#/players/${encodeURIComponent(p.id)}" class="player-link">
                        ${escapeHtml(p.nickname)}
                      </a>
                      ${alertTag}
                      ${pendingTag}
                    </div>
                  </td>
                  <td class="mono">${formatNumber(p.level)}</td>
                  <td class="mono">${formatNumber(p.trophies)}</td>
                  <td class="mono" style="font-weight:700; color:${
                    p.belowGoal ? "#fb7185" : "var(--brand-green-bright)"
                  };">
                    ${formatNumber(p.currentWarPoints)}
                  </td>
                  <td class="mono">${formatNumber(p.totalPoints)}</td>
                  <td>
                    <span class="badge ${roleBadgeClass(p.role)}">${roleLabel(p.role)}</span>
                  </td>
                  <td class="card-muted mono" style="font-size:0.78rem;">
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

    tableWrap.querySelectorAll("[data-sort]").forEach((btn) => {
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
          <h1 class="page-title">Jogadores</h1>
          <p class="page-subtitle">
            Meta atual: <strong class="mono">${formatNumber(
              minPointsGoal
            )} pts</strong> · Clique em um jogador para ver gráficos e histórico.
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
