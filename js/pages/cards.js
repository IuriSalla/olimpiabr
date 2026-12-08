/**
 * Catálogo de Cartas & Capitães (100% Português BR).
 * - Qualquer usuário consulta e filtra cartas e capitães.
 * - O Administrador consegue cadastrar novas cartas/capitães, editar existentes e remover.
 */

import { repository } from "../data/repository.js";
import { CARD_ROLES } from "../data/cardsCatalog.js";
import { isAdmin } from "../utils/permissions.js";
import {
  cardRoleEmoji,
  escapeHtml,
  rarityLabel,
  sanitizeUrl,
  tagLabel,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let activeCatalogTab = "cards"; // 'cards' | 'captains'

export async function renderCardsPage(container, { currentUser, refreshApp }) {
  const [catalog, captains] = await Promise.all([
    repository.getCardCatalog(),
    repository.getCaptains(),
  ]);

  const userIsAdmin = isAdmin(currentUser);
  const cardMap = new Map(catalog.map((c) => [c.id, c]));
  const captainMap = new Map(captains.map((c) => [c.id, c]));

  const state = {
    search: "",
    cost: "all",
    rarity: "all",
    role: "all",
  };

  function openCardModal(card = null) {
    const baseCandidates = catalog.filter((c) => !c.variant && c.id !== card?.id);
    const currentTags = new Set(card?.tags || ["dano"]);

    openModal({
      title: card ? `Editar Carta — ${card.name_pt || card.name}` : "Nova Carta",
      bodyHtml: `
        <form id="card-crud-form" class="form-grid">
          <div class="form-grid cols-2">
            <div class="field">
              <label for="cc-name-pt">Nome em português *</label>
              <input id="cc-name-pt" name="name_pt" class="input" required value="${escapeHtml(
                card?.name_pt || ""
              )}" placeholder="Ex.: Sábio Abacate" />
            </div>
            <div class="field">
              <label for="cc-name-orig">Nome original no jogo</label>
              <input id="cc-name-orig" name="name" class="input" value="${escapeHtml(
                card?.name || ""
              )}" placeholder="Ex.: Guaca Sage (opcional)" />
            </div>
          </div>

          <div class="form-grid cols-3">
            <div class="field">
              <label for="cc-cost">Custo *</label>
              <select id="cc-cost" name="cost" class="select">
                <option value="3" ${!card || card.cost === 3 ? "selected" : ""}>Custo 3</option>
                <option value="5" ${card?.cost === 5 ? "selected" : ""}>Custo 5</option>
                <option value="8" ${card?.cost === 8 ? "selected" : ""}>Custo 8</option>
              </select>
            </div>
            <div class="field">
              <label for="cc-rarity">Raridade *</label>
              <select id="cc-rarity" name="rarity" class="select">
                <option value="R" ${card?.rarity === "R" ? "selected" : ""}>Rara</option>
                <option value="E" ${!card || card.rarity === "E" ? "selected" : ""}>Épica</option>
                <option value="L" ${card?.rarity === "L" ? "selected" : ""}>Lendária</option>
              </select>
            </div>
            <div class="field">
              <label for="cc-variant">Variante</label>
              <select id="cc-variant" name="variant" class="select">
                <option value="" ${!card?.variant ? "selected" : ""}>Carta base</option>
                <option value="I" ${card?.variant === "I" ? "selected" : ""}>Variante I</option>
                <option value="II" ${card?.variant === "II" ? "selected" : ""}>Variante II</option>
                <option value="III" ${card?.variant === "III" ? "selected" : ""}>Variante III</option>
              </select>
            </div>
          </div>

          <div class="field" id="cc-base-wrap" ${card?.variant ? "" : "hidden"}>
            <label for="cc-base-card">Carta base (impede usar base + variante juntas)</label>
            <select id="cc-base-card" name="base_card_id" class="select">
              <option value="">Selecionar carta base…</option>
              ${baseCandidates
                .map(
                  (bc) => `
                <option value="${escapeHtml(bc.id)}" ${
                    card?.base_card_id === bc.id ? "selected" : ""
                  }>${escapeHtml(bc.name_pt || bc.name)} (Custo ${bc.cost})</option>
              `
                )
                .join("")}
            </select>
          </div>

          <div class="field">
            <label>Papéis da carta</label>
            <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
              ${CARD_ROLES.map(
                (r) => `
                <label class="filter-pill" style="padding:0.32rem 0.6rem; font-size:0.77rem;">
                  <input type="checkbox" name="tags" value="${escapeHtml(r.id)}" ${
                  currentTags.has(r.id) ? "checked" : ""
                } />
                  <span>${r.emoji} ${escapeHtml(r.label)}</span>
                </label>
              `
              ).join("")}
            </div>
          </div>

          <div class="field">
            <label for="cc-ability">Habilidade *</label>
            <textarea id="cc-ability" name="ability_text" class="textarea" style="min-height:68px;" required placeholder="Descreva o efeito principal da carta…">${escapeHtml(
              card?.ability_text || ""
            )}</textarea>
          </div>

          <div class="field">
            <label for="cc-img">URL de miniatura/imagem (opcional)</label>
            <input id="cc-img" name="image_url" type="url" class="input" value="${escapeHtml(
              card?.image_url || ""
            )}" placeholder="https://..." />
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Carta</button>
          </div>
        </form>
      `,
      onMount(dialog) {
        const variantSelect = dialog.querySelector("#cc-variant");
        const baseWrap = dialog.querySelector("#cc-base-wrap");
        variantSelect?.addEventListener("change", () => {
          if (baseWrap) baseWrap.hidden = !variantSelect.value;
        });

        dialog.querySelector("#card-crud-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const selectedTags = [...f.querySelectorAll('input[name="tags"]:checked')].map(
            (el) => el.value
          );
          const rawImg = f.image_url.value.trim();
          let safeImg = null;
          if (rawImg) {
            safeImg = sanitizeUrl(rawImg);
            if (!safeImg) {
              showToast("URL da imagem inválida. Use http:// ou https://.", "error");
              return;
            }
          }

          try {
            await repository.upsertCard({
              id: card?.id,
              name_pt: f.name_pt.value,
              name: f.name.value || f.name_pt.value,
              cost: Number(f.cost.value),
              rarity: f.rarity.value,
              variant: f.variant.value || null,
              base_card_id: f.variant.value ? f.base_card_id.value || null : null,
              tags: selectedTags.length ? selectedTags : ["dano"],
              ability_text: f.ability_text.value,
              image_url: safeImg,
            });
            closeModal();
            showToast(card ? "Carta atualizada!" : "Nova carta cadastrada!", "success");
            await refreshApp();
          } catch (err) {
            showToast(err.message || "Erro ao salvar carta.", "error");
          }
        });
      },
    });
  }

  function openCaptainModal(captain = null) {
    openModal({
      title: captain ? `Editar Capitão — ${captain.name_pt || captain.name}` : "Novo Capitão",
      bodyHtml: `
        <form id="captain-crud-form" class="form-grid">
          <div class="form-grid cols-2">
            <div class="field">
              <label for="cap-name-pt">Nome em português *</label>
              <input id="cap-name-pt" name="name_pt" class="input" required value="${escapeHtml(
                captain?.name_pt || ""
              )}" placeholder="Ex.: Capitão Girassol" />
            </div>
            <div class="field">
              <label for="cap-name-orig">Nome original no jogo</label>
              <input id="cap-name-orig" name="name" class="input" value="${escapeHtml(
                captain?.name || ""
              )}" placeholder="Opcional" />
            </div>
          </div>

          <div class="field">
            <label for="cap-rarity">Raridade</label>
            <select id="cap-rarity" name="rarity" class="select">
              <option value="R" ${captain?.rarity === "R" ? "selected" : ""}>Rara</option>
              <option value="E" ${captain?.rarity === "E" ? "selected" : ""}>Épica</option>
              <option value="L" ${!captain || captain.rarity === "L" ? "selected" : ""}>Lendária</option>
            </select>
          </div>

          <div class="field">
            <label for="cap-ability">Habilidade do Capitão *</label>
            <textarea id="cap-ability" name="ability_text" class="textarea" required placeholder="Descreva a habilidade passiva/ativa do capitão…">${escapeHtml(
              captain?.ability_text || ""
            )}</textarea>
          </div>

          <div class="field">
            <label for="cap-img">URL de miniatura/imagem (opcional)</label>
            <input id="cap-img" name="image_url" type="url" class="input" value="${escapeHtml(
              captain?.image_url || ""
            )}" placeholder="https://..." />
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Capitão</button>
          </div>
        </form>
      `,
      onMount(dialog) {
        dialog.querySelector("#captain-crud-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const rawImg = f.image_url.value.trim();
          let safeImg = null;
          if (rawImg) {
            safeImg = sanitizeUrl(rawImg);
            if (!safeImg) {
              showToast("URL da imagem inválida. Use http:// ou https://.", "error");
              return;
            }
          }

          try {
            await repository.upsertCaptain({
              id: captain?.id,
              name_pt: f.name_pt.value,
              name: f.name.value || f.name_pt.value,
              rarity: f.rarity.value,
              ability_text: f.ability_text.value,
              image_url: safeImg,
            });
            closeModal();
            showToast(captain ? "Capitão atualizado!" : "Novo capitão cadastrado!", "success");
            await refreshApp();
          } catch (err) {
            showToast(err.message || "Erro ao salvar capitão.", "error");
          }
        });
      },
    });
  }

  function getFilteredCards() {
    const q = state.search.trim().toLowerCase();
    return catalog.filter((c) => {
      if (state.cost !== "all" && c.cost !== Number(state.cost)) return false;
      if (state.rarity !== "all" && c.rarity !== state.rarity) return false;
      if (state.role !== "all" && !c.tags.includes(state.role)) return false;
      if (q) {
        const hay = `${c.name_pt} ${c.name} ${c.ability_text} ${c.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderGrid() {
    const mount = container.querySelector("#cards-grid-mount");
    const countEl = container.querySelector("#cards-count-badge");
    if (!mount) return;

    if (activeCatalogTab === "captains") {
      const q = state.search.trim().toLowerCase();
      const list = captains.filter((cap) => {
        if (state.rarity !== "all" && cap.rarity !== state.rarity) return false;
        if (!q) return true;
        return `${cap.name_pt} ${cap.name} ${cap.ability_text}`.toLowerCase().includes(q);
      });
      if (countEl) countEl.textContent = `${list.length} capitães`;

      if (list.length === 0) {
        mount.innerHTML = `
          <div class="card empty-state">
            <p>Nenhum capitão cadastrado ainda.</p>
            ${
              userIsAdmin
                ? `<button type="button" class="btn btn-primary btn-sm" id="btn-empty-new-captain">${icon(
                    "plus",
                    14
                  )} Cadastrar primeiro capitão</button>`
                : ""
            }
          </div>
        `;
        mount
          .querySelector("#btn-empty-new-captain")
          ?.addEventListener("click", () => openCaptainModal());
        return;
      }

      mount.innerHTML = `
        <div class="catalog-grid">
          ${list
            .map((cap) => {
              const safeImg = sanitizeUrl(cap.image_url);
              const emblem = safeImg
                ? `<img src="${escapeHtml(safeImg)}" alt="" width="28" height="28" style="border-radius:6px; object-fit:cover;" />`
                : `<span style="font-size:1.25rem;" aria-hidden="true">👑</span>`;
              return `
              <article class="catalog-card rarity-${escapeHtml(cap.rarity)}">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.45rem;">
                  <div style="display:flex; align-items:center; gap:0.45rem; min-width:0;">
                    ${emblem}
                    <strong style="font-size:0.94rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                      ${escapeHtml(cap.name_pt || cap.name)}
                    </strong>
                  </div>
                  <span class="badge badge-rarity-${escapeHtml(cap.rarity)}">${rarityLabel(
                cap.rarity
              )}</span>
                </div>

                <p class="card-muted" style="font-size:0.81rem;">${escapeHtml(
                  cap.ability_text
                )}</p>

                ${
                  userIsAdmin
                    ? `
                  <div class="btn-group" style="margin-top:auto; padding-top:0.35rem;">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-captain="${escapeHtml(
                      cap.id
                    )}">Editar</button>
                    <button type="button" class="btn btn-danger btn-sm" data-del-captain="${escapeHtml(
                      cap.id
                    )}">Remover</button>
                  </div>
                `
                    : ""
                }
              </article>
            `;
            })
            .join("")}
        </div>
      `;

      mount.querySelectorAll("[data-edit-captain]").forEach((btn) => {
        btn.addEventListener("click", () => openCaptainModal(captainMap.get(btn.dataset.editCaptain)));
      });
      mount.querySelectorAll("[data-del-captain]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const cap = captainMap.get(btn.dataset.delCaptain);
          if (!cap || !window.confirm(`Remover o capitão "${cap.name_pt || cap.name}"?`)) return;
          await repository.deleteCaptain(cap.id);
          showToast("Capitão removido.", "warning");
          await refreshApp();
        });
      });
      return;
    }

    // Aba Cartas / Plantas
    const list = getFilteredCards();
    if (countEl) countEl.textContent = `${list.length} de ${catalog.length} cartas`;

    if (list.length === 0) {
      mount.innerHTML = `<div class="card empty-state">Nenhuma carta encontrada.</div>`;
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
            const titlePt = c.name_pt || c.name;
            return `
            <article class="catalog-card rarity-${escapeHtml(c.rarity)}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.45rem;">
                <div style="display:flex; align-items:center; gap:0.45rem; min-width:0;">
                  <span class="cost-pill cost-${c.cost}" title="Custo ${c.cost} Moedas Solares">${c.cost}</span>
                  ${emblem}
                  <strong style="font-size:0.92rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    ${escapeHtml(titlePt)}${c.variant ? ` ${escapeHtml(c.variant)}` : ""}
                  </strong>
                </div>
                <span class="badge badge-rarity-${escapeHtml(c.rarity)}">${rarityLabel(
              c.rarity
            )}</span>
              </div>

              <p class="card-muted" style="font-size:0.8rem;">${escapeHtml(c.ability_text)}</p>

              <div style="display:flex; flex-wrap:wrap; gap:0.3rem; margin-top:auto;">
                ${c.tags
                  .map((t) => `<span class="badge badge-neutral">${escapeHtml(tagLabel(t))}</span>`)
                  .join("")}
              </div>

              ${
                userIsAdmin
                  ? `
                <div class="btn-group" style="padding-top:0.35rem; border-top:1px solid var(--border-subtle);">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-card="${escapeHtml(
                    c.id
                  )}">Editar</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-card="${escapeHtml(
                    c.id
                  )}">Remover</button>
                </div>
              `
                  : ""
              }
            </article>
          `;
          })
          .join("")}
      </div>
    `;

    mount.querySelectorAll("[data-edit-card]").forEach((btn) => {
      btn.addEventListener("click", () => openCardModal(cardMap.get(btn.dataset.editCard)));
    });
    mount.querySelectorAll("[data-del-card]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const c = cardMap.get(btn.dataset.delCard);
        if (!c || !window.confirm(`Remover a carta "${c.name_pt || c.name}" do catálogo?`)) return;
        try {
          await repository.deleteCard(c.id);
          showToast("Carta removida do catálogo.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Não foi possível remover a carta.", "error");
        }
      });
    });
  }

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Catálogo de Cartas & Capitães</h1>
          <p class="page-subtitle">
            ${
              userIsAdmin
                ? "Mantenha a base atualizada: cadastre, edite ou remova cartas e capitães."
                : "Base oficial de plantas e capitães do clube."
            }
          </p>
        </div>

        <div class="btn-group" style="align-items:center;">
          <span id="cards-count-badge" class="badge badge-neutral"></span>
          ${
            userIsAdmin
              ? `
            <button type="button" class="btn btn-primary btn-sm" id="btn-add-catalog-item">
              ${icon("plus", 14)} ${
                  activeCatalogTab === "captains" ? "Novo Capitão" : "Nova Carta"
                }
            </button>
          `
              : ""
          }
        </div>
      </div>

      <!-- Abas: Cartas | Capitães -->
      <div class="tabs" role="tablist" aria-label="Tipo de catálogo">
        <button
          type="button"
          role="tab"
          class="tab-btn ${activeCatalogTab === "cards" ? "is-active" : ""}"
          aria-selected="${activeCatalogTab === "cards" ? "true" : "false"}"
          data-catalog-tab="cards"
        >
          <span>Cartas</span>
          <span class="badge badge-neutral">${catalog.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn ${activeCatalogTab === "captains" ? "is-active" : ""}"
          aria-selected="${activeCatalogTab === "captains" ? "true" : "false"}"
          data-catalog-tab="captains"
        >
          <span>Capitães</span>
          <span class="badge badge-neutral">${captains.length}</span>
        </button>
      </div>

      <div class="card">
        <div class="toolbar">
          <label for="cards-search" class="sr-only">Buscar</label>
          <input
            id="cards-search"
            type="search"
            class="input"
            placeholder="${
              activeCatalogTab === "captains"
                ? "Buscar capitão ou habilidade…"
                : "Buscar carta ou habilidade…"
            }"
            autocomplete="off"
          />

          ${
            activeCatalogTab === "cards"
              ? `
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
          `
              : ""
          }

          <label for="cards-rarity-filter" class="sr-only">Raridade</label>
          <select id="cards-rarity-filter" class="select">
            <option value="all">Todas raridades</option>
            <option value="R">Rara</option>
            <option value="E">Épica</option>
            <option value="L">Lendária</option>
          </select>

          ${
            activeCatalogTab === "cards"
              ? `
            <label for="cards-role-filter" class="sr-only">Papel</label>
            <select id="cards-role-filter" class="select">
              <option value="all">Todos os papéis</option>
              ${CARD_ROLES.map(
                (r) =>
                  `<option value="${escapeHtml(r.id)}">${r.emoji} ${escapeHtml(r.label)}</option>`
              ).join("")}
            </select>
          `
              : ""
          }
        </div>
      </div>

      <div id="cards-grid-mount"></div>
    </section>
  `;

  container.querySelectorAll("[data-catalog-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCatalogTab = btn.dataset.catalogTab;
      renderCardsPage(container, { currentUser, refreshApp });
    });
  });

  container.querySelector("#btn-add-catalog-item")?.addEventListener("click", () => {
    if (activeCatalogTab === "captains") openCaptainModal();
    else openCardModal();
  });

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
