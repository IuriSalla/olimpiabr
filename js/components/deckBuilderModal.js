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
  captains = [],
  weekBosses = [],
  defaultBossId = "",
  defaultAuthor = "",
  onSubmit,
}) {
  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const captainMap = new Map(captains.map((c) => [c.id, c]));
  const isSuggestion = mode === "suggestion";

  const picked = {
    3: [...(deck?.cards_cost3 || [])],
    5: [...(deck?.cards_cost5 || [])],
    8: [...(deck?.cards_cost8 || [])],
  };
  let selectedCaptainId = deck?.captain_id || "";
  let selectedEmblem1 = deck?.emblem_1 || "";
  let selectedEmblem2 = deck?.emblem_2 || "";
  let selectedLoanCardId = deck?.loan_card_id || "";
  let pickerCost = 3;
  let pickerSearch = "";
  let pickerPage = 0;
  const PAGE_SIZE = 8; // 4 cartas em cima + 4 cartas em baixo

  function getCaptainEmblems(capId) {
    const cap = capId ? captainMap.get(capId) : null;
    if (!cap || !Array.isArray(cap.emblems)) return [];
    return cap.emblems
      .map((e, idx) =>
        typeof e === "string"
          ? { id: e, name: e, image_url: null }
          : {
              id: e.id || e.name || `emb_${idx}`,
              name: e.name || "",
              image_url: sanitizeImageSrc(e.image_url) || null,
            }
      )
      .filter((e) => e.name);
  }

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

        <!-- Capitão, 2 Emblemas (o [] o) e Carta de Empréstimo (Guerra de Clubes) -->
        <div class="field">
          <label>Guerra de Clubes · Capitão, Emblemas e Empréstimo</label>
          <div id="war-loadout-preview" class="war-deck-loadout" style="margin-bottom:0.55rem;"></div>

          <div class="form-grid cols-2" style="gap:0.55rem;">
            <div class="field">
              <label for="dk-captain">Capitão</label>
              <select id="dk-captain" name="captain_id" class="select">
                <option value="">Sem capitão definido</option>
                ${captains
                  .map(
                    (cap) => `
                  <option value="${escapeHtml(cap.id)}" ${
                      cap.id === selectedCaptainId ? "selected" : ""
                    }>${escapeHtml(cap.name_pt || cap.name)}</option>
                `
                  )
                  .join("")}
              </select>
            </div>

            <div class="field">
              <label for="dk-loan-card">Carta de Empréstimo (opcional)</label>
              <select id="dk-loan-card" name="loan_card_id" class="select">
                <option value="">Nenhuma carta de empréstimo</option>
                ${[3, 5, 8]
                  .map((cost) => {
                    const groupCards = cardCatalog.filter((c) => c.cost === cost);
                    if (!groupCards.length) return "";
                    return `
                    <optgroup label="Custo ${cost}">
                      ${groupCards
                        .map(
                          (c) => `
                        <option value="${escapeHtml(c.id)}" ${
                            c.id === selectedLoanCardId ? "selected" : ""
                          }>${escapeHtml(c.name_pt || c.name)}${
                            c.variant ? ` ${escapeHtml(c.variant)}` : ""
                          }</option>
                      `
                        )
                        .join("")}
                    </optgroup>
                  `;
                  })
                  .join("")}
              </select>
            </div>
          </div>

          <div class="form-grid cols-2" style="gap:0.55rem; margin-top:0.45rem;">
            <div class="field">
              <label for="dk-emblem-1">Emblema / Adereço 1 (opcional)</label>
              <select id="dk-emblem-1" name="emblem_1" class="select"></select>
            </div>
            <div class="field">
              <label for="dk-emblem-2">Emblema / Adereço 2 (opcional)</label>
              <select id="dk-emblem-2" name="emblem_2" class="select"></select>
            </div>
          </div>
          <span id="dk-emblem-hint" class="field-hint"></span>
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
      const warPreviewEl = dialog.querySelector("#war-loadout-preview");
      const captainSelect = dialog.querySelector("#dk-captain");
      const emblem1Select = dialog.querySelector("#dk-emblem-1");
      const emblem2Select = dialog.querySelector("#dk-emblem-2");
      const emblemHintEl = dialog.querySelector("#dk-emblem-hint");
      const loanSelect = dialog.querySelector("#dk-loan-card");

      function renderWarLoadout() {
        const cap = selectedCaptainId ? captainMap.get(selectedCaptainId) : null;
        const capEmblems = getCaptainEmblems(selectedCaptainId);
        const validIds = new Set(capEmblems.map((e) => e.id));

        if (selectedEmblem1 && !validIds.has(selectedEmblem1)) selectedEmblem1 = "";
        if (selectedEmblem2 && !validIds.has(selectedEmblem2)) selectedEmblem2 = "";

        const buildEmblemSelectHtml = (currentVal, otherVal) => {
          if (!selectedCaptainId) {
            return `<option value="">Selecione um capitão primeiro</option>`;
          }
          if (capEmblems.length === 0) {
            return `<option value="">Sem adereços cadastrados</option>`;
          }
          return [
            `<option value="">Nenhum (opcional)</option>`,
            ...capEmblems.map(
              (emb) => `
              <option value="${escapeHtml(emb.id)}" ${
                emb.id === currentVal ? "selected" : ""
              } ${emb.id === otherVal ? "disabled" : ""}>${escapeHtml(emb.name)}</option>
            `
            ),
          ].join("");
        };

        if (emblem1Select) {
          emblem1Select.innerHTML = buildEmblemSelectHtml(selectedEmblem1, selectedEmblem2);
          emblem1Select.disabled = !selectedCaptainId || capEmblems.length === 0;
        }
        if (emblem2Select) {
          emblem2Select.innerHTML = buildEmblemSelectHtml(selectedEmblem2, selectedEmblem1);
          emblem2Select.disabled = !selectedCaptainId || capEmblems.length === 0;
        }
        if (emblemHintEl) {
          if (!selectedCaptainId) {
            emblemHintEl.textContent = "Escolha um capitão para liberar os adereços dele (emblemas e empréstimo são opcionais).";
          } else if (capEmblems.length === 0) {
            emblemHintEl.textContent = "Este capitão ainda não tem adereços cadastrados no Catálogo (você pode salvar sem emblemas).";
          } else {
            emblemHintEl.textContent = "Os 2 emblemas e a carta de empréstimo são opcionais para salvar.";
          }
        }

        const emb1 = capEmblems.find((e) => e.id === selectedEmblem1) || null;
        const emb2 = capEmblems.find((e) => e.id === selectedEmblem2) || null;
        const loanCard = selectedLoanCardId ? cardMap.get(selectedLoanCardId) : null;
        const capName = cap ? cap.name_pt || cap.name : null;
        const capImg = cap ? sanitizeImageSrc(cap.image_url) : null;

        const renderCircle = (emb, num) => `
          <div class="emblem-slot-wrap">
            <div class="emblem-slot-circle ${emb ? "is-filled" : ""}">
              ${
                emb
                  ? emb.image_url
                    ? `<img src="${escapeHtml(emb.image_url)}" alt="" />`
                    : `<span class="emblem-slot-label">${escapeHtml(cardInitials(emb.name))}</span>`
                  : `<span class="emblem-slot-label">o</span>`
              }
            </div>
            <span class="emblem-slot-caption">${escapeHtml(emb ? emb.name : `Emb. ${num}`)}</span>
          </div>
        `;

        if (warPreviewEl) {
          const loanImg = loanCard ? sanitizeImageSrc(loanCard.image_url) : null;
          const loanName = loanCard ? loanCard.name_pt || loanCard.name : null;
          warPreviewEl.innerHTML = `
            <div class="captain-trio">
              ${renderCircle(emb1, 1)}
              <div class="captain-slot-wrap">
                <div class="captain-slot-box ${cap ? "is-filled" : ""}">
                  ${
                    capImg
                      ? `<img src="${escapeHtml(capImg)}" alt="" />`
                      : `<span class="emblem-slot-label" style="font-size:0.74rem;">${escapeHtml(
                          capName ? cardInitials(capName) : "Capitão"
                        )}</span>`
                  }
                </div>
                <span class="emblem-slot-caption" style="font-weight:700; color:var(--text-primary); max-width:96px;">
                  ${escapeHtml(capName || "Sem capitão")}
                </span>
              </div>
              ${renderCircle(emb2, 2)}
            </div>

            <div class="loan-card-box ${loanCard ? "is-filled" : ""}">
              <span class="badge ${loanCard ? "badge-info" : "badge-neutral"}" style="font-size:0.68rem;">Empréstimo</span>
              ${
                loanCard
                  ? `
                <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.8rem; font-weight:600;">
                  ${
                    loanImg
                      ? `<img src="${escapeHtml(loanImg)}" alt="" width="20" height="20" style="border-radius:4px; object-fit:cover;" />`
                      : ""
                  }
                  <span>${escapeHtml(loanName)}</span>
                </span>
              `
                  : `<span class="card-muted" style="font-size:0.76rem;">Opcional</span>`
              }
            </div>
          `;
        }
      }

      captainSelect?.addEventListener("change", (e) => {
        selectedCaptainId = e.target.value;
        selectedEmblem1 = "";
        selectedEmblem2 = "";
        renderWarLoadout();
      });
      emblem1Select?.addEventListener("change", (e) => {
        selectedEmblem1 = e.target.value;
        renderWarLoadout();
      });
      emblem2Select?.addEventListener("change", (e) => {
        selectedEmblem2 = e.target.value;
        renderWarLoadout();
      });
      loanSelect?.addEventListener("change", (e) => {
        selectedLoanCardId = e.target.value;
        renderWarLoadout();
      });

      renderWarLoadout();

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
            captain_id: selectedCaptainId || null,
            emblem_1: selectedEmblem1 || null,
            emblem_2: selectedEmblem2 || null,
            loan_card_id: selectedLoanCardId || null,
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
