/**
 * Modal reutilizável de Montador de Deck no padrão do jogo (Guerra de Clubes):
 * - Composição de Guerra visual `o [Capitão] o` + `Empréstimo` com seletor em grade 4x2
 *   segregado por abas: [Capitães] [Adereços] [Empréstimo] (toque no slot para remover).
 * - Composição de 9 cartas (3 custo 3 · 3 custo 5 · 3 custo 8) em grade 4x2.
 * - Suporta dois modos: "admin" (criar/editar deck) e "suggestion" (sugestão do jogador).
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

  // Constrói lista completa de adereços de todos os capitães
  const allEmblems = [];
  const emblemMap = new Map();
  captains.forEach((cap) => {
    const capName = cap.name_pt || cap.name;
    const list = Array.isArray(cap.emblems) ? cap.emblems : [];
    list.forEach((e, idx) => {
      const obj =
        typeof e === "string"
          ? { id: e, name: e, image_url: null }
          : {
              id: e.id || e.name || `emb_${cap.id}_${idx}`,
              name: e.name || "",
              image_url: sanitizeImageSrc(e.image_url) || null,
            };
      if (!obj.name) return;
      const entry = {
        ...obj,
        captain_id: cap.id,
        captain_name: capName,
        rarity: cap.rarity || "L",
      };
      allEmblems.push(entry);
      emblemMap.set(entry.id, entry);
      if (!emblemMap.has(entry.name)) emblemMap.set(entry.name, entry);
    });
  });

  // Rótulo com variante (ex.: "Cebardo II") e raiz da família (carta base + variantes)
  const cardLabel = (c) => `${c.name_pt || c.name}${c.variant ? ` ${c.variant}` : ""}`;
  const rootOf = (c) => c.base_card_id || c.id;

  const picked = {
    3: [...(deck?.cards_cost3 || [])],
    5: [...(deck?.cards_cost5 || [])],
    8: [...(deck?.cards_cost8 || [])],
  };

  // Retorna a carta já escolhida no deck que é a mesma carta (base ou variante I/II/III)
  function findFamilyConflict(card) {
    const root = rootOf(card);
    for (const cost of [3, 5, 8]) {
      for (const id of picked[cost]) {
        if (id === card.id) continue;
        const other = cardMap.get(id);
        if (other && rootOf(other) === root) return other;
      }
    }
    return null;
  }

  let selectedCaptainId = deck?.captain_id || "";
  let selectedEmblems = [deck?.emblem_1, deck?.emblem_2].filter(Boolean);
  let selectedLoanCardId = deck?.loan_card_id || "";

  // Estado do seletor visual de Guerra (Capitães | Adereços | Empréstimo)
  let warTab = "captains"; // 'captains' | 'emblems' | 'loan'
  let warSearch = "";
  let warPage = 0;

  // Estado do seletor visual das 9 cartas (Todos | Custo 3 | 5 | 8)
  let pickerCost = "all";
  let pickerSearch = "";
  let pickerPage = 0;
  const PAGE_SIZE = 8; // 4 em cima + 4 em baixo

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

        <!-- GUERRA DE CLUBES: Capitão + 2 Adereços (o [] o) + Carta de Empréstimo em Grade Visual -->
        <div class="field">
          <label>Guerra de Clubes · Capitão, Adereços e Empréstimo (toque no slot para remover)</label>
          <div id="war-loadout-preview" class="war-deck-loadout" style="margin-bottom:0.5rem;"></div>

          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem;">
            <div class="tabs" role="tablist" aria-label="Seleção de Guerra de Clubes">
              <button type="button" class="tab-btn is-active" data-war-tab="captains">
                Capitães (<span id="cnt-war-cap">0</span>/1)
              </button>
              <button type="button" class="tab-btn" data-war-tab="emblems">
                Adereços (<span id="cnt-war-emb">0</span>/2)
              </button>
              <button type="button" class="tab-btn" data-war-tab="loan">
                Empréstimo (<span id="cnt-war-loan">0</span>/1)
              </button>
            </div>
            <input id="war-search-input" type="search" class="input" style="max-width:190px;" placeholder="Buscar…" />
          </div>

          <div id="war-grid-mount" class="game-card-grid-4x2" style="margin-top:0.45rem;"></div>

          <div class="pager-bar" id="war-pager-bar">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-war-prev">← Anterior</button>
            <span id="war-page-label" class="mono"></span>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-war-next">Próxima →</button>
          </div>
          <span class="field-hint">Adereços e carta de empréstimo são opcionais para salvar.</span>
        </div>

        <!-- 9 Slots selecionados (clique para remover) -->
        <div class="field">
          <label>Cartas do deck (toque em uma carta escolhida para remover)</label>
          <div id="deck-slots-mount" class="deck-slots-board"></div>
        </div>

        <!-- Grade 4x2 (4 em cima + 4 em baixo) igual ao jogo -->
        <div class="field">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem;">
            <div class="tabs" role="tablist">
              <button type="button" class="tab-btn is-active" data-picker-cost="all">Todos (<span id="cnt-call">0</span>/9)</button>
              <button type="button" class="tab-btn" data-picker-cost="3">Custo 3 (<span id="cnt-c3">0</span>/3)</button>
              <button type="button" class="tab-btn" data-picker-cost="5">Custo 5 (<span id="cnt-c5">0</span>/3)</button>
              <button type="button" class="tab-btn" data-picker-cost="8">Custo 8 (<span id="cnt-c8">0</span>/3)</button>
            </div>
            <input id="picker-search-input" type="search" class="input" style="max-width:210px;" placeholder="Buscar qualquer carta…" />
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
      const warPreviewEl = dialog.querySelector("#war-loadout-preview");
      const warGridMount = dialog.querySelector("#war-grid-mount");
      const warPageLabel = dialog.querySelector("#war-page-label");
      const warPrevBtn = dialog.querySelector("#btn-war-prev");
      const warNextBtn = dialog.querySelector("#btn-war-next");
      const warSearchInput = dialog.querySelector("#war-search-input");

      const slotsMount = dialog.querySelector("#deck-slots-mount");
      const gridMount = dialog.querySelector("#game-grid-mount");
      const valMsg = dialog.querySelector("#picker-validation-msg");
      const pageLabel = dialog.querySelector("#grid-page-label");
      const prevBtn = dialog.querySelector("#btn-grid-prev");
      const nextBtn = dialog.querySelector("#btn-grid-next");

      function switchWarTab(nextTab) {
        warTab = nextTab;
        warPage = 0;
        dialog.querySelectorAll("[data-war-tab]").forEach((t) => {
          t.classList.toggle("is-active", t.dataset.warTab === warTab);
        });
        if (warSearchInput) {
          warSearchInput.placeholder =
            warTab === "captains"
              ? "Buscar capitão…"
              : warTab === "emblems"
              ? "Buscar adereço…"
              : "Buscar carta de empréstimo…";
        }
        renderWarPicker();
      }

      function renderWarPicker() {
        dialog.querySelector("#cnt-war-cap").textContent = selectedCaptainId ? "1" : "0";
        dialog.querySelector("#cnt-war-emb").textContent = String(selectedEmblems.length);
        dialog.querySelector("#cnt-war-loan").textContent = selectedLoanCardId ? "1" : "0";

        const cap = selectedCaptainId ? captainMap.get(selectedCaptainId) : null;
        const capName = cap ? cap.name_pt || cap.name : null;
        const capImg = cap ? sanitizeImageSrc(cap.image_url) : null;

        const emb1Obj = selectedEmblems[0]
          ? emblemMap.get(selectedEmblems[0]) || { id: selectedEmblems[0], name: selectedEmblems[0], image_url: null }
          : null;
        const emb2Obj = selectedEmblems[1]
          ? emblemMap.get(selectedEmblems[1]) || { id: selectedEmblems[1], name: selectedEmblems[1], image_url: null }
          : null;

        const loanCard = selectedLoanCardId ? cardMap.get(selectedLoanCardId) : null;
        const loanImg = loanCard ? sanitizeImageSrc(loanCard.image_url) : null;
        const loanName = loanCard ? cardLabel(loanCard) : null;

        const renderCircleSlot = (emb, slotIndex) => `
          <div class="emblem-slot-wrap">
            <button
              type="button"
              class="emblem-slot-circle ${emb ? "is-filled" : ""}"
              style="cursor:pointer;"
              data-war-slot="${emb ? `rm-emb:${slotIndex}` : "tab:emblems"}"
              title="${emb ? `Remover ${escapeHtml(emb.name)}` : `Escolher Adereço ${slotIndex + 1}`}"
            >
              ${
                emb
                  ? emb.image_url
                    ? `<img src="${escapeHtml(emb.image_url)}" alt="" />`
                    : `<span class="emblem-slot-label">${escapeHtml(cardInitials(emb.name))}</span>`
                  : `<span class="emblem-slot-label">+</span>`
              }
            </button>
            <span class="emblem-slot-caption">${escapeHtml(emb ? emb.name : `Adereço ${slotIndex + 1}`)}</span>
          </div>
        `;

        warPreviewEl.innerHTML = `
          <div class="captain-trio">
            ${renderCircleSlot(emb1Obj, 0)}
            <div class="captain-slot-wrap">
              <button
                type="button"
                class="captain-slot-box ${cap ? "is-filled" : ""}"
                style="cursor:pointer;"
                data-war-slot="${cap ? "rm-cap" : "tab:captains"}"
                title="${cap ? `Remover ${escapeHtml(capName)}` : "Escolher Capitão"}"
              >
                ${
                  capImg
                    ? `<img src="${escapeHtml(capImg)}" alt="" />`
                    : `<span class="emblem-slot-label" style="font-size:0.74rem;">${escapeHtml(
                        capName ? cardInitials(capName) : "+ Cap."
                      )}</span>`
                }
              </button>
              <span class="emblem-slot-caption" style="font-weight:700; color:var(--text-primary); max-width:96px;">
                ${escapeHtml(capName || "Capitão")}
              </span>
            </div>
            ${renderCircleSlot(emb2Obj, 1)}
          </div>

          <button
            type="button"
            class="loan-card-box ${loanCard ? "is-filled" : ""}"
            style="cursor:pointer; text-align:left;"
            data-war-slot="${loanCard ? "rm-loan" : "tab:loan"}"
            title="${loanCard ? `Remover empréstimo ${escapeHtml(loanName)}` : "Escolher Carta de Empréstimo"}"
          >
            <span class="badge ${loanCard ? "badge-info" : "badge-neutral"}" style="font-size:0.68rem;">Empréstimo</span>
            ${
              loanCard
                ? `
              <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.8rem; font-weight:600; color:var(--text-primary);">
                ${
                  loanImg
                    ? `<img src="${escapeHtml(loanImg)}" alt="" width="22" height="22" style="border-radius:4px; object-fit:cover;" />`
                    : ""
                }
                <span>${escapeHtml(loanName)}</span>
                ${
                  loanCard.variant
                    ? `<span class="chip-variant-badge" title="Variante ${escapeHtml(
                        loanCard.variant
                      )}">${escapeHtml(loanCard.variant)}</span>`
                    : ""
                }
              </span>
            `
                : `<span class="card-muted" style="font-size:0.76rem;">+ Opcional</span>`
            }
          </button>
        `;

        warPreviewEl.querySelectorAll("[data-war-slot]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const action = btn.dataset.warSlot;
            if (action === "rm-cap") {
              selectedCaptainId = "";
              renderWarPicker();
            } else if (action === "rm-loan") {
              selectedLoanCardId = "";
              renderWarPicker();
            } else if (action.startsWith("rm-emb:")) {
              const idx = Number(action.split(":")[1]);
              selectedEmblems.splice(idx, 1);
              renderWarPicker();
            } else if (action.startsWith("tab:")) {
              switchWarTab(action.split(":")[1]);
            }
          });
        });

        // Monta lista filtrada da aba ativa de Guerra (Capitães | Adereços | Empréstimo)
        const q = warSearch.trim().toLowerCase();
        let items = [];
        if (warTab === "captains") {
          items = captains.filter((c) => {
            if (!q) return true;
            return `${c.name_pt} ${c.name} ${c.ability_text || ""}`.toLowerCase().includes(q);
          });
        } else if (warTab === "emblems") {
          // Adereços do capitão selecionado aparecem primeiro; todos os adereços ficam disponíveis
          items = [...allEmblems]
            .sort((a, b) => {
              const aOwn = a.captain_id === selectedCaptainId ? 0 : 1;
              const bOwn = b.captain_id === selectedCaptainId ? 0 : 1;
              if (aOwn !== bOwn) return aOwn - bOwn;
              return a.name.localeCompare(b.name);
            })
            .filter((e) => {
              if (!q) return true;
              return `${e.name} ${e.captain_name}`.toLowerCase().includes(q);
            });
        } else {
          items = cardCatalog.filter((c) => {
            if (!q) return true;
            return `${c.name_pt} ${c.name} ${c.variant ? `variante ${c.variant}` : ""} ${c.ability_text || ""}`.toLowerCase().includes(q);
          });
        }

        const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
        if (warPage >= totalPages) warPage = totalPages - 1;
        const pageItems = items.slice(warPage * PAGE_SIZE, warPage * PAGE_SIZE + PAGE_SIZE);

        if (pageItems.length === 0) {
          const emptyMsg =
            warTab === "captains"
              ? "Nenhum capitão encontrado."
              : warTab === "emblems"
              ? "Nenhum adereço cadastrado."
              : "Nenhuma carta encontrada.";
          warGridMount.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:0.9rem; color:var(--text-muted);">${emptyMsg}</div>`;
        } else if (warTab === "captains") {
          warGridMount.innerHTML = pageItems
            .map((c) => {
              const isPicked = selectedCaptainId === c.id;
              const label = cardLabel(c);
              const safeImg = sanitizeImageSrc(c.image_url);
              return `
                <button
                  type="button"
                  class="game-card-tile rarity-${escapeHtml(c.rarity || "L")} ${
                isPicked ? "is-picked" : ""
              }"
                  data-war-pick="${escapeHtml(c.id)}"
                  title="${escapeHtml(c.ability_text || label)}"
                >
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
        } else if (warTab === "emblems") {
          warGridMount.innerHTML = pageItems
            .map((e) => {
              const isPicked = selectedEmblems.includes(e.id);
              const safeImg = sanitizeImageSrc(e.image_url);
              return `
                <button
                  type="button"
                  class="game-card-tile rarity-${escapeHtml(e.rarity || "L")} ${
                isPicked ? "is-picked" : ""
              }"
                  data-war-pick="${escapeHtml(e.id)}"
                  title="${escapeHtml(e.name)} (${escapeHtml(e.captain_name)})"
                >
                  ${isPicked ? `<span class="game-card-tile-check">✓</span>` : ""}
                  <span class="tile-thumb" style="border-radius:50%;">
                    ${
                      safeImg
                        ? `<img src="${escapeHtml(safeImg)}" alt="" style="border-radius:50%;" />`
                        : escapeHtml(cardInitials(e.name))
                    }
                  </span>
                  <span class="game-card-tile-name">${escapeHtml(e.captain_name)}</span>
                </button>
              `;
            })
            .join("");
        } else {
          warGridMount.innerHTML = pageItems
            .map((c) => {
              const isPicked = selectedLoanCardId === c.id;
              const label = cardLabel(c);
              const safeImg = sanitizeImageSrc(c.image_url);
              return `
                <button
                  type="button"
                  class="game-card-tile rarity-${escapeHtml(c.rarity)} ${
                isPicked ? "is-picked" : ""
              }"
                  data-war-pick="${escapeHtml(c.id)}"
                  title="${escapeHtml(c.ability_text || label)}"
                >
                  <span class="game-card-tile-cost cost-${c.cost}">${c.cost}</span>
                  ${c.variant ? `<span class="tile-variant-badge">${escapeHtml(c.variant)}</span>` : ""}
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
        }

        const unit =
          warTab === "captains" ? "capitães" : warTab === "emblems" ? "adereços" : "cartas";
        warPageLabel.textContent = `Página ${warPage + 1} de ${totalPages} (${items.length} ${unit})`;
        warPrevBtn.disabled = warPage <= 0;
        warNextBtn.disabled = warPage >= totalPages - 1;

        warGridMount.querySelectorAll("[data-war-pick]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const pickedId = btn.dataset.warPick;
            if (warTab === "captains") {
              selectedCaptainId = selectedCaptainId === pickedId ? "" : pickedId;
              renderWarPicker();
            } else if (warTab === "emblems") {
              if (selectedEmblems.includes(pickedId)) {
                selectedEmblems = selectedEmblems.filter((id) => id !== pickedId);
              } else {
                if (selectedEmblems.length >= 2) {
                  showToast("Você já escolheu 2 adereços. Toque em um para remover.", "warning");
                  return;
                }
                selectedEmblems = [...selectedEmblems, pickedId];
              }
              renderWarPicker();
            } else {
              selectedLoanCardId = selectedLoanCardId === pickedId ? "" : pickedId;
              renderWarPicker();
            }
          });
        });
      }

      dialog.querySelectorAll("[data-war-tab]").forEach((tab) => {
        tab.addEventListener("click", () => switchWarTab(tab.dataset.warTab));
      });

      warSearchInput?.addEventListener("input", (e) => {
        warSearch = e.target.value;
        warPage = 0;
        renderWarPicker();
      });

      warPrevBtn?.addEventListener("click", () => {
        if (warPage > 0) {
          warPage--;
          renderWarPicker();
        }
      });

      warNextBtn?.addEventListener("click", () => {
        warPage++;
        renderWarPicker();
      });

      renderWarPicker();

      // =====================================================================
      // SELETOR VISUAL DAS 9 CARTAS DO DECK (3 CUSTO 3 + 3 CUSTO 5 + 3 CUSTO 8)
      // =====================================================================
      function renderBuilder() {
        const totalPicked = picked[3].length + picked[5].length + picked[8].length;
        const cntAllEl = dialog.querySelector("#cnt-call");
        if (cntAllEl) cntAllEl.textContent = String(totalPicked);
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
                const label = cardLabel(card);
                const safeImg = sanitizeImageSrc(card.image_url);
                return `
                  <button
                    type="button"
                    class="deck-slot-tile is-filled rarity-${escapeHtml(card.rarity)}"
                    data-remove-slot="${cost}:${escapeHtml(card.id)}"
                    title="Remover ${escapeHtml(label)}"
                  >
                    ${card.variant ? `<span class="tile-variant-badge">${escapeHtml(card.variant)}</span>` : ""}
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
          // Quando há busca por texto ou aba "Todos", busca em todas as cartas (todos os custos)
          if (!q && pickerCost !== "all" && c.cost !== pickerCost) return false;
          if (!q) return true;
          const hay = `${c.name_pt} ${c.name} ${c.variant ? `variante ${c.variant}` : ""} ${c.ability_text || ""}`.toLowerCase();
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
                  const isPicked = (picked[c.cost] || []).includes(c.id);
                  const conflict = !isPicked ? findFamilyConflict(c) : null;
                  const label = cardLabel(c);
                  const safeImg = sanitizeImageSrc(c.image_url);
                  return `
                  <button
                    type="button"
                    class="game-card-tile rarity-${escapeHtml(c.rarity)} ${
                    isPicked ? "is-picked" : ""
                  } ${conflict ? "is-blocked" : ""}"
                    data-toggle-card="${escapeHtml(c.id)}"
                    title="${escapeHtml(
                      conflict
                        ? `Indisponível: "${cardLabel(conflict)}" (mesma carta) já está no deck`
                        : c.ability_text || label
                    )}"
                  >
                    <span class="game-card-tile-cost cost-${c.cost}">${c.cost}</span>
                    ${c.variant ? `<span class="tile-variant-badge">${escapeHtml(c.variant)}</span>` : ""}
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
            const card = cardMap.get(cardId);
            if (!card) return;
            const cardCost = card.cost;
            const list = picked[cardCost] || [];
            if (list.includes(cardId)) {
              picked[cardCost] = list.filter((id) => id !== cardId);
            } else {
              const conflict = findFamilyConflict(card);
              if (conflict) {
                showToast(
                  `"${cardLabel(card)}" não pode entrar: "${cardLabel(conflict)}" (mesma carta, base/variante) já está no deck. Remova-a antes.`,
                  "warning",
                  4200
                );
                return;
              }
              if (list.length >= 3) {
                showToast(
                  `Você já escolheu 3 cartas de custo ${cardCost}. Remova uma para trocar.`,
                  "warning"
                );
                return;
              }
              picked[cardCost] = [...list, cardId];
              if (pickerCost !== "all" && picked[cardCost].length === 3 && cardCost < 8) {
                const nextCost = cardCost === 3 ? 5 : 8;
                if (picked[nextCost].length < 3) {
                  pickerCost = nextCost;
                  pickerPage = 0;
                  dialog.querySelectorAll("[data-picker-cost]").forEach((t) => {
                    t.classList.toggle("is-active", String(t.dataset.pickerCost) === String(pickerCost));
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
          pickerCost = tab.dataset.pickerCost === "all" ? "all" : Number(tab.dataset.pickerCost);
          pickerPage = 0;
          dialog.querySelectorAll("[data-picker-cost]").forEach((t) => {
            t.classList.toggle("is-active", String(t.dataset.pickerCost) === String(pickerCost));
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
            emblem_1: selectedEmblems[0] || null,
            emblem_2: selectedEmblems[1] || null,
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
