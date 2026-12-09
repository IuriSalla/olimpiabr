/**
 * Modal reutilizável de Montador de Deck no padrão do jogo (grade 4x2 + slots 3/5/8).
 * Suporta dois modos:
 *  - mode: "admin" -> cria/edita deck oficial e opcionalmente vincula a um chefe.
 *  - mode: "suggestion" -> jogador sugere deck para um chefe da semana (vai para aprovação do Admin).
 */

import {
  bossMeta,
  cardInitials,
  escapeHtml,
  sanitizeImageSrc,
  validateDeckCards,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "./modal.js";
import { showToast } from "./toast.js";

export function openDeckBuilderModal({
  mode = "admin",
  deck = null,
  cardCatalog = [],
  weekBosses = [],
  defaultBossId = "",
  defaultAuthor = "",
  onSubmit,
}) {
  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const isSuggestion = mode === "suggestion";

  const picked = {
    3: [...(deck?.cards_cost3 || [])],
    5: [...(deck?.cards_cost5 || [])],
    8: [...(deck?.cards_cost8 || [])],
  };
  let pickerCost = 3;
  let pickerSearch = "";
  let pickerPage = 0;
  const PAGE_SIZE = 8; // 4 cartas em cima + 4 cartas em baixo

  const title = isSuggestion
    ? "Sugerir Deck para o Chefe"
    : deck
    ? `Editar Deck — ${deck.name}`
    : "Montar Novo Deck";

  const submitLabel = isSuggestion ? "Enviar Sugestão para Aprovação" : "Salvar Deck";

  openModal({
    title,
    bodyHtml: `
      <form id="deck-modal-form" class="form-grid">
        ${
          isSuggestion && weekBosses.length > 0
            ? `
          <div class="field">
            <label for="dk-boss-link">Chefe da semana (Fase) *</label>
            <select id="dk-boss-link" name="link_boss_id" class="select" required>
              ${weekBosses
                .map((b) => {
                  const m = bossMeta(b.boss_key);
                  return `<option value="${escapeHtml(b.id)}" ${
                    b.id === defaultBossId ? "selected" : ""
                  }>Fase ${b.order} · ${m.emblem} ${escapeHtml(m.name)} (${escapeHtml(
                    b.modifier_name
                  )})</option>`;
                })
                .join("")}
            </select>
          </div>
        `
            : ""
        }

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
          !isSuggestion && !deck && weekBosses.length > 0
            ? `
          <div class="field">
            <label for="dk-boss-link">Vincular automaticamente ao chefe</label>
            <select id="dk-boss-link" name="link_boss_id" class="select">
              <option value="">Não vincular agora</option>
              ${weekBosses
                .map((b) => {
                  const m = bossMeta(b.boss_key);
                  return `<option value="${escapeHtml(b.id)}" ${
                    b.id === defaultBossId ? "selected" : ""
                  }>Fase ${b.order} · ${m.emblem} ${escapeHtml(m.name)} (${escapeHtml(
                    b.modifier_name
                  )})</option>`;
                })
                .join("")}
            </select>
          </div>
        `
            : ""
        }

        <div class="field">
          <label for="dk-strategy">Estratégia resumida *</label>
          <textarea id="dk-strategy" name="strategy" class="textarea" style="min-height:56px;" required placeholder="Qual a ideia principal do deck contra este chefe?">${escapeHtml(
            deck?.strategy || ""
          )}</textarea>
        </div>

        ${
          isSuggestion
            ? `
          <div class="form-grid cols-2">
            <div class="field">
              <label for="dk-author">Seu apelido no jogo (opcional)</label>
              <input id="dk-author" name="author" class="input" value="${escapeHtml(
                defaultAuthor || ""
              )}" placeholder="Ex.: SeuNick" />
            </div>
            <div class="field">
              <label for="dk-source">Faixa de pontos (opcional)</label>
              <input id="dk-source" name="source_note" class="input" value="${escapeHtml(
                deck?.source_note || ""
              )}" placeholder="Ex.: 50K–80K" />
            </div>
          </div>
          <div class="field">
            <label for="dk-howto">Como jogar (opcional)</label>
            <textarea id="dk-howto" name="how_to_play" class="textarea" style="min-height:52px;" placeholder="Dicas de posicionamento ou ondas…"></textarea>
          </div>
        `
            : `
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
                    deck?.author || defaultAuthor || ""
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
        `
        }

        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary" id="btn-submit-deck-modal">${submitLabel}</button>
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
        const submitBtn = dialog.querySelector("#btn-submit-deck-modal");
        const check = validateDeckCards(picked[3], picked[5], picked[8], cardCatalog);
        if (!check.valid) {
          showToast(check.error, "error");
          return;
        }
        try {
          if (submitBtn) submitBtn.disabled = true;
          await onSubmit({
            id: deck?.id,
            boss_id: f.link_boss_id?.value || defaultBossId || null,
            name: f.name.value,
            tier: f.tier.value,
            difficulty: f.difficulty.value,
            cards_cost3: picked[3],
            cards_cost5: picked[5],
            cards_cost8: picked[8],
            strategy: f.strategy.value,
            how_to_play: f.how_to_play?.value || "",
            author: (f.author?.value || defaultAuthor || "Jogador").trim(),
            source_note: f.source_note?.value || "",
          });
          closeModal();
        } catch (err) {
          showToast(err.message || "Erro ao salvar deck.", "error");
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    },
  });
}
