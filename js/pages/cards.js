/**
 * Página 4 — Catálogo de Cartas (79 cartas de Plants on Fire).
 * Filtrável por custo (3/5/8), raridade (R/E/L), papel (8 tags) e busca por texto.
 */

import { repository } from "../data/repository.js";
import { CARD_ROLES } from "../data/cardsCatalog.js";
import {
  cardRoleEmoji,
  escapeHtml,
  rarityLabel,
  sanitizeUrl,
  tagLabel,
} from "../utils/sanitize.js";

export async function renderCardsPage(container) {
  const catalog = await repository.getCardCatalog();

  const state = {
    search: "",
    cost: "all",
    rarity: "all",
    role: "all",
  };

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    return catalog.filter((c) => {
      if (state.cost !== "all" && c.cost !== Number(state.cost)) return false;
      if (state.rarity !== "all" && c.rarity !== state.rarity) return false;
      if (state.role !== "all" && !c.tags.includes(state.role)) return false;
      if (q) {
        const hay = `${c.name} ${c.name_pt} ${c.ability_text} ${c.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderGrid() {
    const list = getFiltered();
    const countEl = container.querySelector("#cards-count-badge");
    if (countEl) countEl.textContent = `${list.length} de ${catalog.length} cartas`;

    const mount = container.querySelector("#cards-grid-mount");
    if (!mount) return;

    if (list.length === 0) {
      mount.innerHTML = `<div class="card empty-state">Nenhuma carta encontrada com os filtros atuais.</div>`;
      return;
    }

    mount.innerHTML = `
      <div class="catalog-grid">
        ${list
          .map((c) => {
            const safeImg = sanitizeUrl(c.image_url);
            const emblem = safeImg
              ? `<img src="${escapeHtml(safeImg)}" alt="" width="24" height="24" style="border-radius:6px; object-fit:cover;" />`
              : `<span style="font-size:1.15rem;" aria-hidden="true">${cardRoleEmoji(
                  c.tags
                )}</span>`;
            return `
            <article class="catalog-card rarity-${escapeHtml(c.rarity)}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <div style="display:flex; align-items:center; gap:0.45rem; min-width:0;">
                  <span class="cost-pill cost-${c.cost}" title="Custo ${c.cost} Suncoins">${c.cost}</span>
                  ${emblem}
                  <strong style="font-size:0.93rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    ${escapeHtml(c.name)}${c.variant ? ` ${escapeHtml(c.variant)}` : ""}
                  </strong>
                </div>
                <span class="badge badge-rarity-${escapeHtml(c.rarity)}">${rarityLabel(
              c.rarity
            )}</span>
              </div>

              <p class="card-muted" style="font-size:0.81rem;">${escapeHtml(c.ability_text)}</p>

              <div style="display:flex; flex-wrap:wrap; gap:0.3rem; margin-top:auto;">
                ${c.tags
                  .map((t) => `<span class="badge badge-neutral">${escapeHtml(tagLabel(t))}</span>`)
                  .join("")}
              </div>
            </article>
          `;
          })
          .join("")}
      </div>
    `;
  }

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Catálogo de Cartas</h1>
          <p class="page-subtitle">
            79 Minions organizados por custo (3 / 5 / 8), raridade e papel. Decks exigem 3 de cada custo, sem misturar base e variante.
          </p>
        </div>
        <span id="cards-count-badge" class="badge badge-neutral"></span>
      </div>

      <div class="card">
        <div class="toolbar">
          <label for="cards-search" class="sr-only">Buscar carta</label>
          <input
            id="cards-search"
            type="search"
            class="input"
            placeholder="Buscar por nome ou habilidade…"
            autocomplete="off"
          />

          <div class="tabs" role="tablist" aria-label="Filtrar por custo">
            ${[
              { id: "all", label: "Todos" },
              { id: "3", label: "Custo 3" },
              { id: "5", label: "Custo 5" },
              { id: "8", label: "Custo 8" },
            ]
              .map(
                (c) => `
              <button type="button" class="tab-btn ${
                state.cost === c.id ? "is-active" : ""
              }" data-cost-filter="${c.id}">${c.label}</button>
            `
              )
              .join("")}
          </div>

          <label for="cards-rarity-filter" class="sr-only">Filtrar por raridade</label>
          <select id="cards-rarity-filter" class="select">
            <option value="all">Todas raridades</option>
            <option value="R">Rara (R)</option>
            <option value="E">Épica (E)</option>
            <option value="L">Lendária (L)</option>
          </select>

          <label for="cards-role-filter" class="sr-only">Filtrar por papel</label>
          <select id="cards-role-filter" class="select">
            <option value="all">Todos os papéis</option>
            ${CARD_ROLES.map(
              (r) => `<option value="${escapeHtml(r.id)}">${r.emoji} ${escapeHtml(r.label)}</option>`
            ).join("")}
          </select>
        </div>
      </div>

      <div id="cards-grid-mount"></div>
    </section>
  `;

  container.querySelector("#cards-search")?.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderGrid();
  });

  container.querySelectorAll("[data-cost-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.cost = btn.dataset.costFilter;
      container.querySelectorAll("[data-cost-filter]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.costFilter === state.cost);
      });
      renderGrid();
    });
  });

  container.querySelector("#cards-rarity-filter")?.addEventListener("change", (e) => {
    state.rarity = e.target.value;
    renderGrid();
  });

  container.querySelector("#cards-role-filter")?.addEventListener("change", (e) => {
    state.role = e.target.value;
    renderGrid();
  });

  renderGrid();
}
