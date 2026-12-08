/**
 * Painel de Administração (100% Português BR).
 * Destaque: Montador de Deck visual no padrão do jogo (grade 4 em cima + 4 em baixo = 4x2),
 * slots interativos 3+3+3 no topo e vínculo direto com o chefe.
 */

import { repository } from "../data/repository.js";
import { isAdmin } from "../utils/permissions.js";
import {
  bossMeta,
  cardInitials,
  csvEscape,
  difficultyBadgeClass,
  difficultyLabel,
  downloadFile,
  escapeHtml,
  formatDateTime,
  formatNumber,
  formatPointsK,
  fromDatetimeLocalValue,
  getWeekStatus,
  isValidEmail,
  parsePointsK,
  roleBadgeClass,
  roleLabel,
  sanitizeImageSrc,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
  tierBadgeClass,
  tierLabel,
  toDatetimeLocalValue,
  validateDeckCards,
  weekStatusBadgeClass,
  weekStatusLabel,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "../components/modal.js";
import { renderDeckNineRow } from "../components/cardChip.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedAdminTab = "decks";
let rememberedWeekId = null;
let rememberedBossIdForDecks = null;

export async function renderAdminPage(container, { currentUser, refreshApp }) {
  if (!isAdmin(currentUser)) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state" style="padding:2.75rem 1.25rem;">
          <div style="color:var(--brand-fire-bright);">${icon("lock", 34)}</div>
          <h2>Acesso Restrito</h2>
          <p class="card-muted" style="max-width:420px;">
            Esta área é exclusiva para administradores do clube. Saia no botão do topo e entre pela aba <strong>Admin</strong>.
          </p>
          <a href="#/player" class="btn btn-secondary">${icon("arrowLeft", 15)} Voltar ao meu painel</a>
        </div>
      </section>
    `;
    return;
  }

  const ctx = await repository.getDashboardContext();
  const {
    clubSettings,
    cardCatalog,
    players,
    memberPlayers,
    playerStats,
    weeks,
    bosses,
    decks,
    bossDecks,
    scoreEntries,
    pendingEntries,
  } = ctx;

  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const weekMap = new Map(weeks.map((w) => [w.id, w]));
  const bossMap = new Map(bosses.map((b) => [b.id, b]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  if (!rememberedWeekId || !weeks.some((w) => w.id === rememberedWeekId)) {
    rememberedWeekId = ctx.currentWeek?.id || weeks[0]?.id || null;
  }
  if (!rememberedBossIdForDecks || !bosses.some((b) => b.id === rememberedBossIdForDecks)) {
    rememberedBossIdForDecks = ctx.currentWeekBosses[0]?.id || bosses[0]?.id || null;
  }

  const adminUsers = players.filter((p) => isAdmin(p));

  const tabs = [
    { id: "decks", label: "Montar Decks", count: decks.length },
    { id: "approvals", label: "Aprovações", count: pendingEntries.length },
    { id: "weeks", label: "Semanas & Chefes", count: weeks.length },
    { id: "players", label: "Jogadores", count: memberPlayers.length },
    { id: "backup", label: "Configurações", count: null },
  ];

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Administração</h1>
          <p class="page-subtitle">
            Conectado como <strong>${escapeHtml(currentUser.nickname)}</strong> · Administrador do painel.
          </p>
        </div>

        <div class="tabs" role="tablist" aria-label="Seções administrativas">
          ${tabs
            .map(
              (t) => `
            <button
              type="button"
              role="tab"
              class="tab-btn ${rememberedAdminTab === t.id ? "is-active" : ""}"
              aria-selected="${rememberedAdminTab === t.id ? "true" : "false"}"
              data-admin-tab="${t.id}"
            >
              <span>${t.label}</span>
              ${
                t.count !== null
                  ? `<span class="badge ${
                      t.id === "approvals" && t.count > 0 ? "badge-fire" : "badge-neutral"
                    }">${t.count}</span>`
                  : ""
              }
            </button>
          `
            )
            .join("")}
        </div>
      </div>

      <div id="admin-tab-content"></div>
    </section>
  `;

  container.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rememberedAdminTab = btn.dataset.adminTab;
      renderAdminPage(container, { currentUser, refreshApp });
    });
  });

  const mount = container.querySelector("#admin-tab-content");
  if (!mount) return;

  // =========================================================================
  // ABA 1: MONTAR DECKS (GRADE 4x2 — 4 EM CIMA + 4 EM BAIXO) & VÍNCULOS
  // =========================================================================
  if (rememberedAdminTab === "decks") {
    let workingDeckIds = bossDecks
      .filter((bd) => bd.boss_id === rememberedBossIdForDecks)
      .sort((a, b) => a.priority - b.priority)
      .map((bd) => bd.deck_id)
      .filter((id) => deckMap.has(id));

    mount.innerHTML = `
      <div class="page-section">
        <!-- Biblioteca de Decks -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Decks do Clube (${decks.length})</h2>
              <p class="card-muted">Monte decks no padrão do jogo (3 cartas de custo 3, 3 de custo 5 e 3 de custo 8).</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-deck">${icon(
              "plus",
              14
            )} Montar Deck</button>
          </div>

          ${
            decks.length === 0
              ? `
            <div class="empty-state">
              <p>Nenhum deck cadastrado ainda.</p>
              <button type="button" class="btn btn-primary btn-sm" id="btn-empty-new-deck">${icon(
                "plus",
                14
              )} Montar primeiro deck</button>
            </div>
          `
              : `
            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              ${decks
                .map(
                  (d) => `
                <div class="deck-card">
                  <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.5rem;">
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
                      <strong>${escapeHtml(d.name)}</strong>
                      <span class="badge ${tierBadgeClass(d.tier)}">${tierLabel(d.tier)}</span>
                      <span class="badge ${difficultyBadgeClass(d.difficulty)}">${difficultyLabel(
                    d.difficulty
                  )}</span>
                    </div>
                    <div class="btn-group">
                      <button type="button" class="btn btn-secondary btn-sm" data-edit-deck="${escapeHtml(
                        d.id
                      )}">Editar</button>
                      <button type="button" class="btn btn-danger btn-sm" data-del-deck="${escapeHtml(
                        d.id
                      )}">Excluir</button>
                    </div>
                  </div>
                  ${renderDeckNineRow(d, cardMap)}
                  ${
                    d.strategy
                      ? `<p class="card-muted" style="font-size:0.82rem;">${escapeHtml(
                          d.strategy
                        )}</p>`
                      : ""
                  }
                </div>
              `
                )
                .join("")}
            </div>
          `
          }
        </div>

        <!-- Vincular Decks ao Chefe -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vincular Decks aos Chefes</h2>
              <p class="card-muted">Arraste ou use ↑ / ↓ para definir a ordem de prioridade exibida na Corrida.</p>
            </div>
            <select id="admin-link-boss-select" class="select" style="width:auto; min-width:250px;">
              ${bosses
                .map((b) => {
                  const w = weekMap.get(b.week_id);
                  const m = bossMeta(b.boss_key);
                  return `<option value="${escapeHtml(b.id)}" ${
                    b.id === rememberedBossIdForDecks ? "selected" : ""
                  }>${escapeHtml(w ? w.label : "")} · ${m.shortName}</option>`;
                })
                .join("")}
            </select>
          </div>

          <div class="toolbar" style="margin-bottom:0.85rem;">
            <select id="add-deck-to-boss-select" class="select" style="flex:1 1 220px;"></select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-add-deck-link" ${
              decks.length === 0 ? "disabled" : ""
            }>${icon("plus", 14)} Vincular</button>
            <button type="button" class="btn btn-green btn-sm" id="btn-save-deck-order">${icon(
              "check",
              14
            )} Salvar ordem</button>
          </div>

          <div id="sortable-decks-mount" class="sortable-list"></div>
        </div>
      </div>
    `;

    const sortableMount = mount.querySelector("#sortable-decks-mount");
    const addSelect = mount.querySelector("#add-deck-to-boss-select");
    let dragSrcIndex = null;

    function renderSortableDecks() {
      const available = decks.filter((d) => !workingDeckIds.includes(d.id));
      addSelect.innerHTML =
        available.length === 0
          ? `<option value="">${
              decks.length === 0 ? "Monte um deck acima primeiro" : "Todos os decks já vinculados"
            }</option>`
          : available
              .map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`)
              .join("");

      if (!workingDeckIds.length) {
        sortableMount.innerHTML = `<div class="empty-state" style="padding:1.25rem;">Nenhum deck vinculado a este chefe.</div>`;
        return;
      }

      sortableMount.innerHTML = workingDeckIds
        .map((id, idx) => {
          const d = deckMap.get(id);
          return `
          <div class="sortable-item" draggable="true" data-drag-idx="${idx}">
            <div style="display:flex; align-items:center; gap:0.6rem; min-width:0;">
              <span class="drag-handle">${icon("grip", 16)}</span>
              <span class="badge badge-fire mono">#${idx + 1}</span>
              <strong style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(
                d.name
              )}</strong>
              <span class="badge ${tierBadgeClass(d.tier)}">${tierLabel(d.tier)}</span>
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-icon" data-move-up="${idx}" ${
            idx === 0 ? "disabled" : ""
          } aria-label="Subir">↑</button>
              <button type="button" class="btn btn-ghost btn-icon" data-move-down="${idx}" ${
            idx === workingDeckIds.length - 1 ? "disabled" : ""
          } aria-label="Descer">↓</button>
              <button type="button" class="btn btn-danger btn-icon" data-unlink-idx="${idx}" aria-label="Remover">${icon(
            "x",
            14
          )}</button>
            </div>
          </div>
        `;
        })
        .join("");

      sortableMount.querySelectorAll(".sortable-item").forEach((item) => {
        item.addEventListener("dragstart", () => {
          dragSrcIndex = Number(item.dataset.dragIdx);
          item.classList.add("is-dragging");
        });
        item.addEventListener("dragend", () => {
          item.classList.remove("is-dragging");
          dragSrcIndex = null;
        });
        item.addEventListener("dragover", (e) => e.preventDefault());
        item.addEventListener("drop", (e) => {
          e.preventDefault();
          const targetIdx = Number(item.dataset.dragIdx);
          if (dragSrcIndex === null || dragSrcIndex === targetIdx) return;
          const [moved] = workingDeckIds.splice(dragSrcIndex, 1);
          workingDeckIds.splice(targetIdx, 0, moved);
          renderSortableDecks();
        });
      });

      sortableMount.querySelectorAll("[data-move-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.moveUp);
          if (i > 0) {
            [workingDeckIds[i - 1], workingDeckIds[i]] = [
              workingDeckIds[i],
              workingDeckIds[i - 1],
            ];
            renderSortableDecks();
          }
        });
      });
      sortableMount.querySelectorAll("[data-move-down]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.moveDown);
          if (i < workingDeckIds.length - 1) {
            [workingDeckIds[i + 1], workingDeckIds[i]] = [
              workingDeckIds[i],
              workingDeckIds[i + 1],
            ];
            renderSortableDecks();
          }
        });
      });
      sortableMount.querySelectorAll("[data-unlink-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          workingDeckIds.splice(Number(btn.dataset.unlinkIdx), 1);
          renderSortableDecks();
        });
      });
    }

    renderSortableDecks();

    mount.querySelector("#admin-link-boss-select")?.addEventListener("change", (e) => {
      rememberedBossIdForDecks = e.target.value;
      renderAdminPage(container, { currentUser, refreshApp });
    });

    mount.querySelector("#btn-add-deck-link")?.addEventListener("click", () => {
      const id = addSelect.value;
      if (id && !workingDeckIds.includes(id)) {
        workingDeckIds.push(id);
        renderSortableDecks();
      }
    });

    mount.querySelector("#btn-save-deck-order")?.addEventListener("click", async () => {
      if (!rememberedBossIdForDecks) return;
      await repository.setBossDecks(rememberedBossIdForDecks, workingDeckIds);
      showToast("Ordem dos decks salva para este chefe.", "success");
      await refreshApp();
    });

    // =======================================================================
    // MODAL MONTADOR DE DECK — PADRÃO DO JOGO (GRADE 4 EM CIMA + 4 EM BAIXO)
    // =======================================================================
    function openDeckModal(deck = null) {
      const picked = {
        3: [...(deck?.cards_cost3 || [])],
        5: [...(deck?.cards_cost5 || [])],
        8: [...(deck?.cards_cost8 || [])],
      };
      let pickerCost = 3;
      let pickerSearch = "";
      let pickerPage = 0;
      const PAGE_SIZE = 8; // 4 cartas em cima + 4 cartas em baixo

      openModal({
        title: deck ? `Editar Deck — ${deck.name}` : "Montar Novo Deck",
        bodyHtml: `
          <form id="deck-modal-form" class="form-grid">
            <div class="form-grid cols-3">
              <div class="field">
                <label for="dk-name">Nome do deck *</label>
                <input id="dk-name" name="name" class="input" required value="${escapeHtml(
                  deck?.name || ""
                )}" placeholder="Ex.: Clones Temporários" />
              </div>
              <div class="field">
                <label for="dk-tier">Categoria</label>
                <select id="dk-tier" name="tier" class="select">
                  <option value="iniciante" ${deck?.tier === "iniciante" ? "selected" : ""}>Iniciante</option>
                  <option value="intermediario" ${!deck || deck.tier === "intermediario" ? "selected" : ""}>Intermediário</option>
                  <option value="avancado" ${deck?.tier === "avancado" ? "selected" : ""}>Avançado</option>
                </select>
              </div>
              <div class="field">
                <label for="dk-diff">Dificuldade</label>
                <select id="dk-diff" name="difficulty" class="select">
                  <option value="facil" ${deck?.difficulty === "facil" ? "selected" : ""}>Fácil</option>
                  <option value="medio" ${!deck || deck.difficulty === "medio" ? "selected" : ""}>Médio</option>
                  <option value="dificil" ${deck?.difficulty === "dificil" ? "selected" : ""}>Difícil</option>
                </select>
              </div>
            </div>

            <!-- 9 Slots selecionados (clique para remover) -->
            <div class="field">
              <label>Seu deck (toque em uma carta escolhida para remover)</label>
              <div id="deck-slots-mount" class="deck-slots-board"></div>
            </div>

            <!-- Grade 4x2 (4 em cima + 4 em baixo) igual ao jogo -->
            <div class="field">
              <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem;">
                <div class="tabs" role="tablist">
                  <button type="button" class="tab-btn is-active" data-picker-cost="3">Custo 3 (<span id="cnt-c3">0</span>/3)</button>
                  <button type="button" class="tab-btn" data-picker-cost="5">Custo 5 (<span id="cnt-c5">0</span>/3)</button>
                  <button type="button" class="tab-btn" data-picker-cost="8">Custo 8 (<span id="cnt-c8">0</span>/3)</button>
                </div>
                <input id="picker-search-input" type="search" class="input" style="max-width:190px;" placeholder="Buscar carta…" />
              </div>

              <div id="game-grid-mount" class="game-card-grid-4x2" style="margin-top:0.45rem;"></div>

              <div class="pager-bar">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-grid-prev">← Anterior</button>
                <span id="grid-page-label" class="mono"></span>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-grid-next">Próxima →</button>
              </div>

              <span id="picker-validation-msg" class="field-hint"></span>
            </div>

            ${
              !deck && bosses.length > 0
                ? `
              <div class="field">
                <label for="dk-boss-link">Vincular automaticamente ao chefe</label>
                <select id="dk-boss-link" name="link_boss_id" class="select">
                  <option value="">Não vincular agora</option>
                  ${ctx.currentWeekBosses
                    .map((b) => {
                      const m = bossMeta(b.boss_key);
                      return `<option value="${escapeHtml(b.id)}" ${
                        b.id === rememberedBossIdForDecks ? "selected" : ""
                      }>${m.emblem} ${escapeHtml(m.name)} (${escapeHtml(b.modifier_name)})</option>`;
                    })
                    .join("")}
                </select>
              </div>
            `
                : ""
            }

            <div class="field">
              <label for="dk-strategy">Estratégia resumida *</label>
              <textarea id="dk-strategy" name="strategy" class="textarea" style="min-height:56px;" required placeholder="Qual a ideia principal do deck contra o chefe?">${escapeHtml(
                deck?.strategy || ""
              )}</textarea>
            </div>

            <details>
              <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
                + Como jogar e observações (opcional)
              </summary>
              <div class="form-grid" style="margin-top:0.6rem;">
                <div class="field">
                  <label for="dk-howto">Como jogar</label>
                  <textarea id="dk-howto" name="how_to_play" class="textarea" style="min-height:56px;">${escapeHtml(
                    deck?.how_to_play || ""
                  )}</textarea>
                </div>
                <div class="form-grid cols-2">
                  <div class="field">
                    <label for="dk-author">Autor</label>
                    <input id="dk-author" name="author" class="input" value="${escapeHtml(
                      deck?.author || currentUser.nickname
                    )}" />
                  </div>
                  <div class="field">
                    <label for="dk-source">Faixa de pontos</label>
                    <input id="dk-source" name="source_note" class="input" value="${escapeHtml(
                      deck?.source_note || ""
                    )}" placeholder="Ex.: 50K–80K" />
                  </div>
                </div>
              </div>
            </details>

            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar Deck</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          const slotsMount = dialog.querySelector("#deck-slots-mount");
          const gridMount = dialog.querySelector("#game-grid-mount");
          const valMsg = dialog.querySelector("#picker-validation-msg");
          const pageLabel = dialog.querySelector("#grid-page-label");
          const prevBtn = dialog.querySelector("#btn-grid-prev");
          const nextBtn = dialog.querySelector("#btn-grid-next");

          function renderBuilder() {
            dialog.querySelector("#cnt-c3").textContent = String(picked[3].length);
            dialog.querySelector("#cnt-c5").textContent = String(picked[5].length);
            dialog.querySelector("#cnt-c8").textContent = String(picked[8].length);

            // 1. Renderiza os 3 grupos de 3 slots
            slotsMount.innerHTML = [3, 5, 8]
              .map((cost) => {
                const list = picked[cost];
                const tiles = [0, 1, 2]
                  .map((slotIdx) => {
                    const cardId = list[slotIdx];
                    const card = cardId ? cardMap.get(cardId) : null;
                    if (!card) {
                      return `<div class="deck-slot-tile"><span>+${cost}</span></div>`;
                    }
                    const label = card.name_pt || card.name;
                    const safeImg = sanitizeImageSrc(card.image_url);
                    return `
                      <button
                        type="button"
                        class="deck-slot-tile is-filled rarity-${escapeHtml(card.rarity)}"
                        data-remove-slot="${cost}:${escapeHtml(card.id)}"
                        title="Remover ${escapeHtml(label)}"
                      >
                        <span class="slot-thumb">
                          ${
                            safeImg
                              ? `<img src="${escapeHtml(safeImg)}" alt="" />`
                              : escapeHtml(cardInitials(label))
                          }
                        </span>
                        <span class="game-card-tile-name">${escapeHtml(label)}</span>
                      </button>
                    `;
                  })
                  .join("");
                return `
                  <div class="deck-slot-group">
                    <div class="deck-cost-group-header">
                      <span>Custo ${cost}</span>
                      <span class="mono">${list.length}/3</span>
                    </div>
                    <div class="deck-slot-row">${tiles}</div>
                  </div>
                `;
              })
              .join("");

            slotsMount.querySelectorAll("[data-remove-slot]").forEach((btn) => {
              btn.addEventListener("click", () => {
                const [cStr, cardId] = btn.dataset.removeSlot.split(":");
                const c = Number(cStr);
                picked[c] = picked[c].filter((id) => id !== cardId);
                renderBuilder();
              });
            });

            // 2. Filtra e pagina em blocos de 8 cartas (4 em cima + 4 em baixo)
            const q = pickerSearch.trim().toLowerCase();
            const filtered = cardCatalog.filter((c) => {
              if (c.cost !== pickerCost) return false;
              if (!q) return true;
              const hay = `${c.name_pt} ${c.name} ${c.ability_text}`.toLowerCase();
              return hay.includes(q);
            });

            const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
            if (pickerPage >= totalPages) pickerPage = totalPages - 1;
            const pageCards = filtered.slice(
              pickerPage * PAGE_SIZE,
              pickerPage * PAGE_SIZE + PAGE_SIZE
            );

            gridMount.innerHTML =
              pageCards.length === 0
                ? `<div style="grid-column:1/-1; text-align:center; padding:1rem; color:var(--text-muted);">Nenhuma carta encontrada.</div>`
                : pageCards
                    .map((c) => {
                      const isPicked = picked[pickerCost].includes(c.id);
                      const label = c.name_pt || c.name;
                      const safeImg = sanitizeImageSrc(c.image_url);
                      return `
                      <button
                        type="button"
                        class="game-card-tile rarity-${escapeHtml(c.rarity)} ${
                        isPicked ? "is-picked" : ""
                      }"
                        data-toggle-card="${escapeHtml(c.id)}"
                        title="${escapeHtml(c.ability_text || label)}"
                      >
                        <span class="game-card-tile-cost cost-${c.cost}">${c.cost}</span>
                        ${isPicked ? `<span class="game-card-tile-check">✓</span>` : ""}
                        <span class="tile-thumb">
                          ${
                            safeImg
                              ? `<img src="${escapeHtml(safeImg)}" alt="" />`
                              : escapeHtml(cardInitials(label))
                          }
                        </span>
                        <span class="game-card-tile-name">${escapeHtml(label)}</span>
                      </button>
                    `;
                    })
                    .join("");

            pageLabel.textContent = `Página ${pickerPage + 1} de ${totalPages} (${filtered.length} cartas)`;
            prevBtn.disabled = pickerPage <= 0;
            nextBtn.disabled = pickerPage >= totalPages - 1;

            gridMount.querySelectorAll("[data-toggle-card]").forEach((btn) => {
              btn.addEventListener("click", () => {
                const cardId = btn.dataset.toggleCard;
                const list = picked[pickerCost];
                if (list.includes(cardId)) {
                  picked[pickerCost] = list.filter((id) => id !== cardId);
                } else {
                  if (list.length >= 3) {
                    showToast(
                      `Você já escolheu 3 cartas de custo ${pickerCost}. Remova uma para trocar.`,
                      "warning"
                    );
                    return;
                  }
                  picked[pickerCost] = [...list, cardId];
                  // Avança automaticamente para o próximo custo quando completa 3 cartas
                  if (picked[pickerCost].length === 3 && pickerCost < 8) {
                    const nextCost = pickerCost === 3 ? 5 : 8;
                    if (picked[nextCost].length < 3) {
                      pickerCost = nextCost;
                      pickerPage = 0;
                      dialog.querySelectorAll("[data-picker-cost]").forEach((t) => {
                        t.classList.toggle("is-active", Number(t.dataset.pickerCost) === pickerCost);
                      });
                    }
                  }
                }
                renderBuilder();
              });
            });

            const check = validateDeckCards(picked[3], picked[5], picked[8], cardCatalog);
            valMsg.textContent = check.valid ? "✓ Deck completo (3 + 3 + 3)." : check.error;
            valMsg.style.color = check.valid
              ? "var(--brand-green-bright)"
              : "var(--status-warning-text)";
          }

          dialog.querySelectorAll("[data-picker-cost]").forEach((tab) => {
            tab.addEventListener("click", () => {
              pickerCost = Number(tab.dataset.pickerCost);
              pickerPage = 0;
              dialog.querySelectorAll("[data-picker-cost]").forEach((t) => {
                t.classList.toggle("is-active", Number(t.dataset.pickerCost) === pickerCost);
              });
              renderBuilder();
            });
          });

          dialog.querySelector("#picker-search-input")?.addEventListener("input", (e) => {
            pickerSearch = e.target.value;
            pickerPage = 0;
            renderBuilder();
          });

          prevBtn.addEventListener("click", () => {
            if (pickerPage > 0) {
              pickerPage--;
              renderBuilder();
            }
          });

          nextBtn.addEventListener("click", () => {
            pickerPage++;
            renderBuilder();
          });

          renderBuilder();

          dialog.querySelector("#deck-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              const saved = await repository.upsertDeck({
                id: deck?.id,
                name: f.name.value,
                tier: f.tier.value,
                difficulty: f.difficulty.value,
                cards_cost3: picked[3],
                cards_cost5: picked[5],
                cards_cost8: picked[8],
                strategy: f.strategy.value,
                how_to_play: f.how_to_play?.value || "",
                author: f.author?.value || currentUser.nickname,
                source_note: f.source_note?.value || "",
              });

              // Se o admin escolheu vincular imediatamente ao chefe
              const linkBossId = f.link_boss_id?.value;
              if (!deck && linkBossId) {
                const existingLinks = await repository.getBossDecks(linkBossId);
                const orderedIds = existingLinks.map((x) => x.deck_id);
                if (!orderedIds.includes(saved.id)) {
                  await repository.setBossDecks(linkBossId, [...orderedIds, saved.id]);
                }
              }

              closeModal();
              showToast("Deck salvo com sucesso!", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar deck.", "error");
            }
          });
        },
      });
    }

    mount.querySelector("#btn-new-deck")?.addEventListener("click", () => openDeckModal());
    mount.querySelector("#btn-empty-new-deck")?.addEventListener("click", () => openDeckModal());
    mount.querySelectorAll("[data-edit-deck]").forEach((btn) => {
      btn.addEventListener("click", () => openDeckModal(deckMap.get(btn.dataset.editDeck)));
    });
    mount.querySelectorAll("[data-del-deck]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const d = deckMap.get(btn.dataset.delDeck);
        if (!d || !window.confirm(`Excluir o deck "${d.name}"?`)) return;
        await repository.deleteDeck(d.id);
        showToast("Deck excluído.", "warning");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 2: APROVAÇÕES
  // =========================================================================
  if (rememberedAdminTab === "approvals") {
    const recentReviewed = scoreEntries.filter((s) => s.status !== "pending").slice(0, 10);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pontuações Pendentes (${pendingEntries.length})</h2>
              <p class="card-muted">Ajuste o valor em K (ex.: "64" ou "64000") antes de aprovar ou rejeitar.</p>
            </div>
          </div>

          ${
            pendingEntries.length === 0
              ? `<div class="empty-state">Nenhuma pontuação aguardando aprovação.</div>`
              : `
            <div style="display:flex; flex-direction:column; gap:0.65rem;">
              ${pendingEntries
                .map((entry) => {
                  const pl = playerMap.get(entry.player_id);
                  const boss = bossMap.get(entry.boss_id);
                  const meta = boss ? bossMeta(boss.boss_key) : null;
                  const deck = entry.deck_id ? deckMap.get(entry.deck_id) : null;
                  const safeUrl = sanitizeUrl(entry.screenshot_url);
                  return `
                  <div class="deck-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:0.75rem; align-items:center;">
                      <div>
                        <strong>${escapeHtml(pl ? pl.nickname : "—")}</strong>
                        <div class="card-muted" style="font-size:0.8rem;">
                          ${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"}
                          ${deck ? ` · Deck: ${escapeHtml(deck.name)}` : ""}
                        </div>
                        ${
                          entry.note || safeUrl
                            ? `<div class="card-muted" style="font-size:0.79rem; margin-top:0.2rem;">
                                ${escapeHtml(entry.note || "")}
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
                              </div>`
                            : ""
                        }
                      </div>

                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
                        <label class="sr-only" for="edit-k-${escapeHtml(entry.id)}">Pontos em K</label>
                        <input
                          id="edit-k-${escapeHtml(entry.id)}"
                          type="text"
                          class="input mono"
                          style="width:105px;"
                          value="${escapeHtml(entry.points_k)}K"
                          data-points-input="${escapeHtml(entry.id)}"
                        />
                        <button type="button" class="btn btn-green btn-sm" data-approve-entry="${escapeHtml(
                          entry.id
                        )}">${icon("check", 14)} Aprovar</button>
                        <button type="button" class="btn btn-danger btn-sm" data-reject-entry="${escapeHtml(
                          entry.id
                        )}">${icon("x", 14)} Rejeitar</button>
                      </div>
                    </div>
                  </div>
                `;
                })
                .join("")}
            </div>
          `
          }
        </div>

        ${
          recentReviewed.length > 0
            ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">Últimas Revisões</h2>
            </div>
            <div class="table-wrap">
              <table class="data-table" style="min-width:520px;">
                <thead>
                  <tr>
                    <th>Jogador</th>
                    <th>Chefe</th>
                    <th>Pontos</th>
                    <th>Situação</th>
                    <th>Revisor</th>
                  </tr>
                </thead>
                <tbody>
                  ${recentReviewed
                    .map((s) => {
                      const pl = playerMap.get(s.player_id);
                      const boss = bossMap.get(s.boss_id);
                      const meta = boss ? bossMeta(boss.boss_key) : null;
                      const rev = s.reviewed_by ? playerMap.get(s.reviewed_by) : null;
                      return `
                      <tr>
                        <td><strong>${escapeHtml(pl ? pl.nickname : "—")}</strong></td>
                        <td>${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"}</td>
                        <td class="mono">${formatPointsK(s.points_k)}</td>
                        <td><span class="badge ${scoreStatusBadgeClass(s.status)}">${scoreStatusLabel(
                        s.status
                      )}</span></td>
                        <td class="card-muted">${escapeHtml(rev ? rev.nickname : "—")}</td>
                      </tr>
                    `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `
            : ""
        }
      </div>
    `;

    mount.querySelectorAll("[data-approve-entry]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.approveEntry;
        const input = mount.querySelector(`[data-points-input="${CSS.escape(id)}"]`);
        const parsedK = parsePointsK(input?.value);
        if (parsedK === null) {
          showToast('Valor inválido. Ex.: "62" ou "62000".', "error");
          return;
        }
        await repository.reviewScore(id, {
          status: "approved",
          points_k: parsedK,
          reviewed_by: currentUser.id,
        });
        showToast(`Pontuação ${formatPointsK(parsedK)} aprovada.`, "success");
        await refreshApp();
      });
    });

    mount.querySelectorAll("[data-reject-entry]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await repository.reviewScore(btn.dataset.rejectEntry, {
          status: "rejected",
          reviewed_by: currentUser.id,
        });
        showToast("Pontuação rejeitada.", "warning");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 3: SEMANAS & CHEFES
  // =========================================================================
  if (rememberedAdminTab === "weeks") {
    const selectedWeekBosses = bosses
      .filter((b) => b.week_id === rememberedWeekId)
      .sort((a, b) => a.order - b.order);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Semanas da Corrida</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-week">${icon(
              "plus",
              14
            )} Nova Semana</button>
          </div>
          <div class="table-wrap">
            <table class="data-table" style="min-width:560px;">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Ciclo (Terça a Terça)</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${weeks
                  .map((w) => {
                    const st = getWeekStatus(w);
                    return `
                    <tr>
                      <td><strong>${escapeHtml(w.label)}</strong></td>
                      <td class="mono card-muted" style="font-size:0.78rem;">
                        ${formatDateTime(w.start_at)} → ${formatDateTime(w.end_at)}
                      </td>
                      <td><span class="badge ${weekStatusBadgeClass(st)}">${weekStatusLabel(
                      st
                    )}</span></td>
                      <td>
                        <div class="btn-group">
                          <button type="button" class="btn btn-secondary btn-sm" data-edit-week="${escapeHtml(
                            w.id
                          )}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-week="${escapeHtml(
                            w.id
                          )}">Excluir</button>
                        </div>
                      </td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.65rem;">
              <h2 class="card-title">3 Chefes & Modificadores</h2>
              <select id="admin-bosses-week-select" class="select" style="width:auto; min-width:210px;">
                ${weeks
                  .map(
                    (w) => `
                  <option value="${escapeHtml(w.id)}" ${
                      w.id === rememberedWeekId ? "selected" : ""
                    }>${escapeHtml(w.label)}</option>
                `
                  )
                  .join("")}
              </select>
            </div>
          </div>

          <div class="grid-3">
            ${selectedWeekBosses
              .map((b) => {
                const m = bossMeta(b.boss_key);
                return `
                <div class="boss-card">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                    <strong>${m.emblem} ${escapeHtml(m.name)}</strong>
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-boss="${escapeHtml(
                      b.id
                    )}">Editar</button>
                  </div>
                  <div class="modifier-box">
                    <strong>${escapeHtml(b.modifier_name)}:</strong> ${escapeHtml(b.modifier_text)}
                  </div>
                  <p class="card-muted" style="font-size:0.8rem;">
                    <strong>Como vencer:</strong> ${escapeHtml(b.how_to_win || "—")}
                  </p>
                </div>
              `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;

    function openWeekModal(week = null) {
      const nowIso = new Date().toISOString();
      const plus7d = new Date(Date.now() + 7 * 86400000).toISOString();
      openModal({
        title: week ? "Editar Semana" : "Nova Semana",
        bodyHtml: `
          <form id="week-modal-form" class="form-grid">
            <div class="field">
              <label for="wk-label">Nome da semana *</label>
              <input id="wk-label" name="label" class="input" required value="${escapeHtml(
                week?.label || ""
              )}" placeholder="Semana 15/12–22/12" />
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="wk-start">Início *</label>
                <input id="wk-start" name="start_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  week?.start_at || nowIso
                )}" />
              </div>
              <div class="field">
                <label for="wk-end">Término *</label>
                <input id="wk-end" name="end_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  week?.end_at || plus7d
                )}" />
              </div>
            </div>
            <div class="field">
              <label for="wk-status">Situação</label>
              <select id="wk-status" name="status" class="select">
                <option value="active" ${week?.status === "active" ? "selected" : ""}>Ativa</option>
                <option value="upcoming" ${!week || week.status === "upcoming" ? "selected" : ""}>Agendada</option>
                <option value="finished" ${week?.status === "finished" ? "selected" : ""}>Encerrada</option>
              </select>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#week-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const startIso = fromDatetimeLocalValue(f.start_at.value);
            const endIso = fromDatetimeLocalValue(f.end_at.value);
            if (!startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
              showToast("A data final deve ser posterior ao início.", "error");
              return;
            }
            const saved = await repository.upsertWeek({
              id: week?.id,
              label: f.label.value,
              start_at: startIso,
              end_at: endIso,
              status: f.status.value,
              min_points_k: clubSettings.goal_1_k || 100,
            });
            rememberedWeekId = saved.id;
            closeModal();
            showToast("Semana salva.", "success");
            await refreshApp();
          });
        },
      });
    }

    function openBossModal(boss) {
      const m = bossMeta(boss.boss_key);
      openModal({
        title: `Editar ${m.name}`,
        bodyHtml: `
          <form id="boss-modal-form" class="form-grid">
            <div class="field">
              <label for="bs-mod-name">Nome do modificador *</label>
              <input id="bs-mod-name" name="modifier_name" class="input" required value="${escapeHtml(
                boss.modifier_name
              )}" />
            </div>
            <div class="field">
              <label for="bs-mod-text">Regra semanal *</label>
              <textarea id="bs-mod-text" name="modifier_text" class="textarea" required>${escapeHtml(
                boss.modifier_text
              )}</textarea>
            </div>
            <div class="field">
              <label for="bs-how">Como vencer</label>
              <textarea id="bs-how" name="how_to_win" class="textarea">${escapeHtml(
                boss.how_to_win || ""
              )}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-green">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#boss-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            await repository.upsertBoss({
              id: boss.id,
              modifier_name: f.modifier_name.value,
              modifier_text: f.modifier_text.value,
              how_to_win: f.how_to_win.value,
            });
            closeModal();
            showToast("Chefe atualizado.", "success");
            await refreshApp();
          });
        },
      });
    }

    mount.querySelector("#btn-new-week")?.addEventListener("click", () => openWeekModal());
    mount.querySelector("#admin-bosses-week-select")?.addEventListener("change", (e) => {
      rememberedWeekId = e.target.value;
      renderAdminPage(container, { currentUser, refreshApp });
    });
    mount.querySelectorAll("[data-edit-week]").forEach((btn) => {
      btn.addEventListener("click", () => openWeekModal(weekMap.get(btn.dataset.editWeek)));
    });
    mount.querySelectorAll("[data-del-week]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const w = weekMap.get(btn.dataset.delWeek);
        if (!w || !window.confirm(`Excluir "${w.label}"?`)) return;
        await repository.deleteWeek(w.id);
        showToast("Semana excluída.", "warning");
        await refreshApp();
      });
    });
    mount.querySelectorAll("[data-edit-boss]").forEach((btn) => {
      btn.addEventListener("click", () => openBossModal(bossMap.get(btn.dataset.editBoss)));
    });
    return;
  }

  // =========================================================================
  // ABA 4: JOGADORES (APENAS PERFIS DE JOGADOR — ADMIN NÃO SE MISTURA)
  // =========================================================================
  if (rememberedAdminTab === "players") {
    mount.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Perfis de Jogadores (${memberPlayers.length})</h2>
            <p class="card-muted">A conta de Admin não aparece nas estatísticas. Cadastre aqui todos os perfis que jogam e pontuam (inclusive o seu perfil de jogador).</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-player">${icon(
            "plus",
            14
          )} Novo Jogador</button>
        </div>

        ${
          memberPlayers.length === 0
            ? `<div class="empty-state">Nenhum perfil de jogador cadastrado.</div>`
            : `
          <div class="table-wrap">
            <table class="data-table" style="min-width:600px;">
              <thead>
                <tr>
                  <th>Apelido</th>
                  <th>E-mail de acesso</th>
                  <th>Poder</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${memberPlayers
                  .map(
                    (p) => `
                  <tr class="${p.active ? "" : "row-inactive"}">
                    <td><strong>${escapeHtml(p.nickname)}</strong></td>
                    <td class="card-muted" style="font-size:0.8rem;">
                      ${
                        p.email
                          ? escapeHtml(p.email)
                          : `<span class="badge badge-neutral">1º acesso pendente</span>`
                      }
                    </td>
                    <td class="mono">${p.account_power_pct}%</td>
                    <td>
                      <span class="badge ${p.active ? "badge-green" : "badge-neutral"}">
                        ${p.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td>
                      <div class="btn-group">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-player="${escapeHtml(
                          p.id
                        )}">Editar</button>
                        ${
                          p.email
                            ? `<button type="button" class="btn btn-ghost btn-sm" data-reset-email="${escapeHtml(
                                p.id
                              )}">Resetar e-mail</button>`
                            : ""
                        }
                        <button type="button" class="btn ${
                          p.active ? "btn-danger" : "btn-green"
                        } btn-sm" data-toggle-player="${escapeHtml(p.id)}" data-next-active="${
                      p.active ? "false" : "true"
                    }">${p.active ? "Desativar" : "Ativar"}</button>
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    `;

    function openPlayerModal(player = null) {
      openModal({
        title: player ? `Editar ${player.nickname}` : "Cadastrar Jogador",
        bodyHtml: `
          <form id="player-modal-form" class="form-grid">
            <div class="field">
              <label for="pl-nick">Apelido *</label>
              <input id="pl-nick" name="nickname" class="input" required value="${escapeHtml(
                player?.nickname || ""
              )}" />
            </div>
            <div class="field">
              <label for="pl-email">E-mail de acesso (opcional)</label>
              <input id="pl-email" name="email" type="email" class="input" value="${escapeHtml(
                player?.email || ""
              )}" placeholder="Deixe vazio para o jogador definir no 1º acesso" />
              <span class="field-hint">Usado para receber o código OTP de login. Se alterado, o jogador precisará confirmar o novo e-mail.</span>
            </div>
            <div class="field">
              <label for="pl-power">Poder da Conta (%)</label>
              <input id="pl-power" name="account_power_pct" type="number" min="100" max="5000" class="input mono" required value="${escapeHtml(
                player?.account_power_pct ?? 250
              )}" />
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#player-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const rawEmail = (f.email?.value || "").trim().toLowerCase();
            if (rawEmail && !isValidEmail(rawEmail)) {
              showToast("Digite um e-mail válido ou deixe em branco.", "error");
              f.email.focus();
              return;
            }
            try {
              await repository.upsertPlayer({
                id: player?.id,
                nickname: f.nickname.value,
                email: rawEmail || null,
                role: "membro",
                trophies: player?.trophies ?? 0,
                account_power_pct: Number(f.account_power_pct.value),
                active: player ? player.active : true,
              });
              closeModal();
              showToast("Jogador salvo.", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar jogador.", "error");
            }
          });
        },
      });
    }

    mount.querySelector("#btn-new-player")?.addEventListener("click", () => openPlayerModal());
    mount.querySelectorAll("[data-edit-player]").forEach((btn) => {
      btn.addEventListener("click", () => openPlayerModal(playerMap.get(btn.dataset.editPlayer)));
    });
    mount.querySelectorAll("[data-reset-email]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pl = playerMap.get(btn.dataset.resetEmail);
        if (
          !pl ||
          !window.confirm(
            `Resetar o e-mail de "${pl.nickname}"? No próximo acesso o jogador deverá cadastrar e confirmar um novo e-mail.`
          )
        ) {
          return;
        }
        try {
          await repository.resetPlayerEmail(pl.id);
          showToast(`E-mail de ${pl.nickname} resetado.`, "info");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao resetar e-mail.", "error");
        }
      });
    });
    mount.querySelectorAll("[data-toggle-player]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.togglePlayer;
        const nextActive = btn.dataset.nextActive === "true";
        if (id === currentUser.id && !nextActive) {
          showToast("Você não pode desativar sua própria conta.", "warning");
          return;
        }
        await repository.togglePlayerActive(id, nextActive);
        showToast(nextActive ? "Jogador reativado." : "Jogador desativado.", "info");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 5: CONFIGURAÇÕES & CÓPIA DE SEGURANÇA
  // =========================================================================
  mount.innerHTML = `
    <div class="page-section">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Metas Gerais & Regras do Clube</h2>
            <p class="card-muted">As 3 metas são gerais (não por fase) e aparecem como selos e percentual na lista de jogadores.</p>
          </div>
        </div>

        <form id="club-settings-form" class="form-grid">
          <div class="form-grid cols-3">
            <div class="field">
              <label for="cfg-goal-1">Meta 1 — Base (em K) *</label>
              <input id="cfg-goal-1" name="goal_1_k" type="number" min="1" step="5" required class="input mono" value="${escapeHtml(
                clubSettings.goal_1_k ?? 100
              )}" />
            </div>
            <div class="field">
              <label for="cfg-goal-2">Meta 2 — Intermediária (em K) *</label>
              <input id="cfg-goal-2" name="goal_2_k" type="number" min="2" step="5" required class="input mono" value="${escapeHtml(
                clubSettings.goal_2_k ?? 180
              )}" />
            </div>
            <div class="field">
              <label for="cfg-goal-3">Meta 3 — Elite (em K) *</label>
              <input id="cfg-goal-3" name="goal_3_k" type="number" min="3" step="5" required class="input mono" value="${escapeHtml(
                clubSettings.goal_3_k ?? 250
              )}" />
            </div>
          </div>

          <div class="form-grid cols-2">
            <div class="field">
              <label for="cfg-limit">Limite de membros</label>
              <input id="cfg-limit" name="member_limit" type="number" min="10" max="200" class="input mono" value="${escapeHtml(
                clubSettings.member_limit
              )}" />
            </div>
            <div class="field">
              <label for="cfg-attempts">Tentativas por chefe</label>
              <input id="cfg-attempts" name="attempts_per_boss" type="number" min="1" max="20" class="input mono" value="${escapeHtml(
                clubSettings.attempts_per_boss
              )}" />
            </div>
          </div>

          <div class="field">
            <label for="cfg-rank-note">Regra de classificação do clube</label>
            <input id="cfg-rank-note" name="ranking_rule_note" class="input" value="${escapeHtml(
              clubSettings.ranking_rule_note || ""
            )}" />
          </div>

          <div>
            <button type="submit" class="btn btn-green btn-sm">Salvar metas e configurações</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${icon("lock", 16)} Senha de Acesso Admin</h2>
        </div>
        <form id="admin-password-form" class="toolbar">
          <label for="cfg-new-admin-pass" class="sr-only">Nova senha de admin</label>
          <input
            id="cfg-new-admin-pass"
            name="new_password"
            type="password"
            minlength="4"
            required
            class="input"
            placeholder="Digite a nova senha de admin…"
          />
          <button type="submit" class="btn btn-secondary btn-sm">Atualizar senha</button>
        </form>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("download", 16)} Exportar Dados</h2>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-json">Exportar JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-players-csv">Planilha Jogadores (CSV)</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-scores-csv">Planilha Pontuações (CSV)</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Banco de Dados Conectado</h2>
            <span class="badge badge-green">Supabase ativo</span>
          </div>
          <p class="card-muted" style="font-size:0.84rem;">
            Todas as alterações feitas no painel (cartas, imagens Base64, capitães, jogadores, metas, decks e pontuações) são salvas em tempo real no PostgreSQL do Supabase.
          </p>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#club-settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      await repository.updateClubSettings({
        goal_1_k: Number(f.goal_1_k.value),
        goal_2_k: Number(f.goal_2_k.value),
        goal_3_k: Number(f.goal_3_k.value),
        member_limit: Number(f.member_limit.value) || 50,
        attempts_per_boss: Number(f.attempts_per_boss.value) || 3,
        ranking_rule_note: f.ranking_rule_note.value.trim(),
      });
      showToast("Metas gerais e configurações salvas.", "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Erro ao salvar configurações.", "error");
    }
  });

  mount.querySelector("#admin-password-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      await repository.updateAdminPassword(f.new_password.value);
      f.new_password.value = "";
      showToast("Senha de admin atualizada.", "success");
    } catch (err) {
      showToast(err.message || "Erro ao atualizar senha.", "error");
    }
  });

  mount.querySelector("#btn-export-json")?.addEventListener("click", async () => {
    const data = await repository.exportAllData();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `olimpiabr-dados-${stamp}.json`,
      JSON.stringify(data, null, 2),
      "application/json;charset=utf-8"
    );
    showToast("Arquivo JSON exportado.", "success");
  });

  mount.querySelector("#btn-export-players-csv")?.addEventListener("click", () => {
    const header = [
      "apelido",
      "cargo",
      "trofeus",
      "poder_pct",
      "ativo",
      "capitao_besouro_k",
      "rainha_vespa_k",
      "besouro_dourado_k",
      "total_semana_k",
      "acumulado_k",
    ];
    const lines = [
      header.join(","),
      ...playerStats.map((p) =>
        [
          p.nickname,
          roleLabel(p.role),
          p.trophies,
          p.account_power_pct,
          p.active ? "Sim" : "Não",
          p.bossScores.capn_beetlejuice,
          p.bossScores.queen_wasp,
          p.bossScores.golden_beetle,
          p.currentWeekTotalK,
          p.totalAccumulatedK,
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];
    downloadFile("olimpiabr-jogadores.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast("Planilha de jogadores exportada.", "success");
  });

  mount.querySelector("#btn-export-scores-csv")?.addEventListener("click", () => {
    const header = ["jogador", "semana", "chefe", "pontos_k", "deck", "observacao", "situacao", "data"];
    const lines = [
      header.join(","),
      ...scoreEntries.map((s) => {
        const pl = playerMap.get(s.player_id);
        const b = bossMap.get(s.boss_id);
        const w = b ? weekMap.get(b.week_id) : null;
        const m = b ? bossMeta(b.boss_key) : null;
        const dk = s.deck_id ? deckMap.get(s.deck_id) : null;
        return [
          pl?.nickname || "",
          w?.label || "",
          m?.name || "",
          s.points_k,
          dk?.name || "",
          s.note || "",
          scoreStatusLabel(s.status),
          s.created_at,
        ]
          .map(csvEscape)
          .join(",");
      }),
    ];
    downloadFile("olimpiabr-pontuacoes.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast("Planilha de pontuações exportada.", "success");
  });

  mount.querySelector("#import-json-file")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!window.confirm("Substituir os dados atuais no navegador?")) {
        e.target.value = "";
        return;
      }
      await repository.importAllData(parsed);
      showToast("Dados importados com sucesso.", "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Arquivo JSON inválido.", "error");
    } finally {
      e.target.value = "";
    }
  });

  mount.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
    if (!window.confirm("Restaurar a base inicial limpa (sem decks nem pontuações)?")) return;
    await repository.resetDemoData();
    showToast("Base inicial restaurada.", "info");
    window.location.hash = "#/login";
    await refreshApp();
  });
}
