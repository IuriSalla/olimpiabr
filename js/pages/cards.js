/**
 * Catálogo de Cartas & Capitães (100% Português BR).
 * - Visual limpo focado em: imagem da carta, custo (3/5/8), nome e raridade (sem ícones/descrição poluindo).
 * - Upload de imagem pelo Admin gera miniatura Base64 compacta (160x160 WebP/JPEG) e salva no banco.
 */

import { repository } from "../data/repository.js";
import { CARD_ROLES } from "../data/cardsCatalog.js";
import { isAdmin } from "../utils/permissions.js";
import {
  cardInitials,
  escapeHtml,
  fileToBase64Thumbnail,
  rarityLabel,
  sanitizeImageSrc,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "../components/modal.js";
import { openDeckBuilderModal } from "../components/deckBuilderModal.js";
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

  function bindImageUploadControls(dialog, initialImageSrc, fallbackName) {
    let currentImageData = sanitizeImageSrc(initialImageSrc) || null;
    const previewEl = dialog.querySelector("#upload-preview-thumb");
    const statusEl = dialog.querySelector("#upload-status-text");
    const fileInput = dialog.querySelector("#upload-image-file");
    const urlInput = dialog.querySelector("#upload-image-url");
    const clearBtn = dialog.querySelector("#btn-clear-image");

    function updatePreview() {
      if (currentImageData) {
        previewEl.innerHTML = `<img src="${escapeHtml(currentImageData)}" alt="Prévia da carta" />`;
        const kb = Math.max(1, Math.round((currentImageData.length * 3) / 4 / 1024));
        statusEl.textContent = currentImageData.startsWith("data:image/")
          ? `Base64 gerado (~${kb} KB) pronto para salvar no banco.`
          : currentImageData.startsWith("./")
          ? `Imagem local do projeto (${currentImageData}).`
          : "Imagem via URL externa.";
        clearBtn.hidden = false;
      } else {
        previewEl.innerHTML = `<span class="card-art-placeholder" style="font-size:1rem;">${escapeHtml(
          cardInitials(fallbackName || "?")
        )}</span>`;
        statusEl.textContent = "Nenhuma imagem enviada (PNG, JPG ou WebP).";
        clearBtn.hidden = true;
      }
    }

    fileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        statusEl.textContent = "Convertendo imagem para Base64…";
        currentImageData = await fileToBase64Thumbnail(file, { maxSize: 160, quality: 0.82 });
        if (urlInput) urlInput.value = "";
        updatePreview();
        showToast("Imagem convertida para Base64!", "success", 2000);
      } catch (err) {
        showToast(err.message || "Falha ao processar imagem.", "error");
        updatePreview();
      } finally {
        e.target.value = "";
      }
    });

    urlInput?.addEventListener("input", () => {
      const val = urlInput.value.trim();
      if (!val) return;
      const safe = sanitizeImageSrc(val);
      if (safe) {
        currentImageData = safe;
        updatePreview();
      }
    });

    clearBtn?.addEventListener("click", () => {
      currentImageData = null;
      if (urlInput) urlInput.value = "";
      updatePreview();
    });

    updatePreview();
    return () => currentImageData;
  }

  function openCardModal(card = null) {
    const baseCandidates = catalog.filter((c) => !c.variant && c.id !== card?.id);
    const currentTags = new Set(card?.tags || ["dano"]);
    const displayName = card
      ? `${card.name_pt || card.name || ""}${card.variant ? ` ${card.variant}` : ""}`
      : "";

    openModal({
      title: card ? `Editar Carta — ${displayName}` : "Nova Carta",
      bodyHtml: `
        <form id="card-crud-form" class="form-grid">
          <!-- Upload de imagem -> Base64 salvo no banco -->
          <div class="field">
            <label for="upload-image-file">Imagem da carta (gera Base64 automático)</label>
            <div class="upload-preview-row">
              <div id="upload-preview-thumb" class="upload-preview-thumb"></div>
              <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:0.4rem;">
                <input
                  id="upload-image-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  class="input"
                  style="padding:0.4rem; font-size:0.8rem;"
                />
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
                  <span id="upload-status-text" class="field-hint"></span>
                  <button type="button" id="btn-clear-image" class="btn btn-danger btn-sm" hidden>Remover</button>
                </div>
              </div>
            </div>
          </div>

          <div class="field">
            <label for="cc-name-pt">Nome da carta *</label>
            <input id="cc-name-pt" name="name_pt" class="input" required value="${escapeHtml(
              card?.name_pt || ""
            )}" placeholder="Ex.: Abacademico" />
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
                <option value="" ${!card?.variant ? "selected" : ""}>Base</option>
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

          <details>
            <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
              + Papéis, descrição ou URL manual (opcional)
            </summary>
            <div class="form-grid" style="margin-top:0.65rem;">
              <div class="field">
                <label>Papéis da carta</label>
                <div style="display:flex; flex-wrap:wrap; gap:0.35rem;">
                  ${CARD_ROLES.map(
                    (r) => `
                    <label class="filter-pill" style="padding:0.28rem 0.55rem; font-size:0.75rem;">
                      <input type="checkbox" name="tags" value="${escapeHtml(r.id)}" ${
                      currentTags.has(r.id) ? "checked" : ""
                    } />
                      <span>${escapeHtml(r.label)}</span>
                    </label>
                  `
                  ).join("")}
                </div>
              </div>
              <div class="field">
                <label for="cc-ability">Descrição / habilidade</label>
                <textarea id="cc-ability" name="ability_text" class="textarea" style="min-height:56px;">${escapeHtml(
                  card?.ability_text || ""
                )}</textarea>
              </div>
              <div class="field">
                <label for="upload-image-url">Ou colar URL externa da imagem</label>
                <input id="upload-image-url" type="text" inputmode="url" autocomplete="off" class="input" value="${
                  card?.image_url && !card.image_url.startsWith("data:")
                    ? escapeHtml(card.image_url)
                    : ""
                }" placeholder="https://... ou ./img/nome-da-carta.webp" />
              </div>
            </div>
          </details>

          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Carta</button>
          </div>
        </form>
      `,
      onMount(dialog) {
        const getImageData = bindImageUploadControls(dialog, card?.image_url, displayName);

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
          const urlFieldVal = dialog.querySelector("#upload-image-url")?.value.trim();
          let finalImage = getImageData();
          if (urlFieldVal && !finalImage) {
            finalImage = sanitizeImageSrc(urlFieldVal);
            if (!finalImage) {
              showToast("URL da imagem inválida.", "error");
              return;
            }
          }

          try {
            await repository.upsertCard({
              id: card?.id,
              name_pt: f.name_pt.value,
              name: card?.name || f.name_pt.value,
              cost: Number(f.cost.value),
              rarity: f.rarity.value,
              variant: f.variant.value || null,
              base_card_id: f.variant.value ? f.base_card_id.value || null : null,
              tags: selectedTags.length ? selectedTags : ["dano"],
              ability_text: f.ability_text?.value || "",
              image_url: finalImage,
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
    const displayName = captain?.name_pt || captain?.name || "";
    const workingEmblems = Array.isArray(captain?.emblems)
      ? captain.emblems
          .map((e, idx) =>
            typeof e === "string"
              ? { id: `emb_${idx}_${e}`, name: e, image_url: null }
              : {
                  id: e.id || `emb_${idx}_${e.name}`,
                  name: e.name || "",
                  image_url: sanitizeImageSrc(e.image_url) || null,
                }
          )
          .filter((e) => e.name)
      : [];

    openModal({
      title: captain ? `Editar Capitão — ${displayName}` : "Novo Capitão",
      bodyHtml: `
        <form id="captain-crud-form" class="form-grid">
          <div class="field">
            <label for="upload-image-file">Imagem do capitão (gera Base64 automático)</label>
            <div class="upload-preview-row">
              <div id="upload-preview-thumb" class="upload-preview-thumb"></div>
              <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:0.4rem;">
                <input
                  id="upload-image-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  class="input"
                  style="padding:0.4rem; font-size:0.8rem;"
                />
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
                  <span id="upload-status-text" class="field-hint"></span>
                  <button type="button" id="btn-clear-image" class="btn btn-danger btn-sm" hidden>Remover</button>
                </div>
              </div>
            </div>
          </div>

          <div class="form-grid cols-2">
            <div class="field">
              <label for="cap-name-pt">Nome do capitão *</label>
              <input id="cap-name-pt" name="name_pt" class="input" required value="${escapeHtml(
                captain?.name_pt || ""
              )}" placeholder="Ex.: Capitão Vela" />
            </div>
            <div class="field">
              <label for="cap-rarity">Raridade</label>
              <select id="cap-rarity" name="rarity" class="select">
                <option value="R" ${captain?.rarity === "R" ? "selected" : ""}>Rara</option>
                <option value="E" ${captain?.rarity === "E" ? "selected" : ""}>Épica</option>
                <option value="L" ${!captain || captain.rarity === "L" ? "selected" : ""}>Lendária</option>
              </select>
            </div>
          </div>

          <!-- Adereços / Emblemas próprios deste Capitão -->
          <div class="field">
            <label>Adereços / Emblemas deste Capitão (opcional)</label>
            <span class="field-hint" style="margin-bottom:0.35rem;">
              Cada adereço pertence a este capitão e fica disponível para escolha ao montar decks de guerra.
            </span>
            <div id="cap-emblems-list" style="display:flex; flex-direction:column; gap:0.4rem; margin-bottom:0.45rem;"></div>
            <div style="display:flex; flex-wrap:wrap; gap:0.4rem; align-items:center;">
              <input
                id="cap-new-emblem-name"
                type="text"
                class="input"
                style="flex:1 1 160px;"
                placeholder="Nome do adereço (ex.: Adereço 1)…"
              />
              <label class="btn btn-secondary btn-sm" style="cursor:pointer; margin:0;" title="Ícone opcional do adereço">
                <span>+ Img</span>
                <input id="cap-new-emblem-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
              </label>
              <button type="button" class="btn btn-green btn-sm" id="btn-add-cap-emblem">
                ${icon("plus", 14)} Adicionar
              </button>
            </div>
            <span id="cap-emblem-img-status" class="field-hint"></span>
          </div>

          <details>
            <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
              + Descrição ou URL (opcional)
            </summary>
            <div class="form-grid" style="margin-top:0.65rem;">
              <div class="field">
                <label for="cap-ability">Descrição / habilidade</label>
                <textarea id="cap-ability" name="ability_text" class="textarea" style="min-height:56px;">${escapeHtml(
                  captain?.ability_text || ""
                )}</textarea>
              </div>
              <div class="field">
                <label for="upload-image-url">Ou colar URL externa</label>
                <input id="upload-image-url" type="text" inputmode="url" autocomplete="off" class="input" value="${
                  captain?.image_url && !captain.image_url.startsWith("data:")
                    ? escapeHtml(captain.image_url)
                    : ""
                }" placeholder="https://... ou ./img/nome-da-carta.webp" />
              </div>
            </div>
          </details>

          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn btn-primary">Salvar Capitão</button>
          </div>
        </form>
      `,
      onMount(dialog) {
        const getImageData = bindImageUploadControls(dialog, captain?.image_url, displayName);
        const emblemsMount = dialog.querySelector("#cap-emblems-list");
        const newEmblemNameInput = dialog.querySelector("#cap-new-emblem-name");
        const newEmblemFileInput = dialog.querySelector("#cap-new-emblem-file");
        const newEmblemStatus = dialog.querySelector("#cap-emblem-img-status");
        let pendingEmblemImg = null;

        function renderEmblemsList() {
          if (workingEmblems.length === 0) {
            emblemsMount.innerHTML = `<div class="card-muted" style="font-size:0.78rem; padding:0.4rem 0.6rem; border:1px dashed var(--border-subtle); border-radius:var(--radius-sm);">Nenhum adereço cadastrado para este capitão.</div>`;
            return;
          }
          emblemsMount.innerHTML = workingEmblems
            .map((emb, idx) => {
              const safeEmbImg = sanitizeImageSrc(emb.image_url);
              return `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.35rem 0.6rem; background:var(--surface-2); border:1px solid var(--border-subtle); border-radius:var(--radius-sm);">
                <div style="display:flex; align-items:center; gap:0.5rem; min-width:0;">
                  <span class="emblem-mini-dot">
                    ${
                      safeEmbImg
                        ? `<img src="${escapeHtml(safeEmbImg)}" alt="" />`
                        : escapeHtml(cardInitials(emb.name))
                    }
                  </span>
                  <span style="font-size:0.84rem; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    ${escapeHtml(emb.name)}
                  </span>
                </div>
                <button type="button" class="btn btn-danger btn-icon" data-remove-emblem="${idx}" aria-label="Remover adereço" title="Remover">
                  ${icon("x", 13)}
                </button>
              </div>
            `;
            })
            .join("");

          emblemsMount.querySelectorAll("[data-remove-emblem]").forEach((btn) => {
            btn.addEventListener("click", () => {
              workingEmblems.splice(Number(btn.dataset.removeEmblem), 1);
              renderEmblemsList();
            });
          });
        }

        function addEmblemFromInput() {
          const name = (newEmblemNameInput?.value || "").trim();
          if (!name) {
            showToast("Digite o nome do adereço.", "warning");
            newEmblemNameInput?.focus();
            return;
          }
          if (workingEmblems.some((e) => e.name.toLowerCase() === name.toLowerCase())) {
            showToast("Este adereço já está na lista.", "warning");
            return;
          }
          const slug = name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_|_$/g, "");
          workingEmblems.push({
            id: `emb_${slug || Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name,
            image_url: pendingEmblemImg || null,
          });
          newEmblemNameInput.value = "";
          pendingEmblemImg = null;
          if (newEmblemStatus) newEmblemStatus.textContent = "";
          renderEmblemsList();
          newEmblemNameInput?.focus();
        }

        newEmblemFileInput?.addEventListener("change", async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            if (newEmblemStatus) newEmblemStatus.textContent = "Convertendo imagem do adereço…";
            pendingEmblemImg = await fileToBase64Thumbnail(file, { maxSize: 96, quality: 0.8 });
            if (newEmblemStatus) newEmblemStatus.textContent = "✓ Imagem pronta para o próximo adereço.";
          } catch (err) {
            showToast(err.message || "Falha ao converter imagem.", "error");
            pendingEmblemImg = null;
            if (newEmblemStatus) newEmblemStatus.textContent = "";
          } finally {
            e.target.value = "";
          }
        });

        dialog.querySelector("#btn-add-cap-emblem")?.addEventListener("click", addEmblemFromInput);
        newEmblemNameInput?.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addEmblemFromInput();
          }
        });

        renderEmblemsList();

        dialog.querySelector("#captain-crud-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          try {
            await repository.upsertCaptain({
              id: captain?.id,
              name_pt: f.name_pt.value,
              name: captain?.name || f.name_pt.value,
              rarity: f.rarity.value,
              ability_text: f.ability_text?.value || "",
              image_url: getImageData(),
              emblems: workingEmblems,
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
        const hay = `${c.name_pt} ${c.name} ${c.variant ? `variante ${c.variant}` : ""} ${c.ability_text}`.toLowerCase();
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
        return `${cap.name_pt} ${cap.name}`.toLowerCase().includes(q);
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
              const titlePt = cap.name_pt || cap.name;
              const safeImg = sanitizeImageSrc(cap.image_url);
              return `
              <article class="catalog-card rarity-${escapeHtml(cap.rarity)}" title="${escapeHtml(
                cap.ability_text || titlePt
              )}">
                <div class="card-art-top" style="justify-content:flex-end;">
                  <span class="badge badge-rarity-${escapeHtml(cap.rarity)}">
                    ${rarityLabel(cap.rarity)}
                  </span>
                </div>

                <div class="card-art-frame">
                  ${
                    safeImg
                      ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(titlePt)}" />`
                      : `<span class="card-art-placeholder">${escapeHtml(
                          cardInitials(titlePt)
                        )}</span>`
                  }
                </div>

                <strong style="font-size:0.9rem; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  ${escapeHtml(titlePt)}
                </strong>

                ${
                  Array.isArray(cap.emblems) && cap.emblems.length > 0
                    ? `
                  <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:0.25rem;">
                    ${cap.emblems
                      .map((emb) => {
                        const embName = typeof emb === "string" ? emb : emb.name;
                        return `<span class="badge badge-neutral" style="font-size:0.66rem;">${escapeHtml(
                          embName
                        )}</span>`;
                      })
                      .join("")}
                  </div>
                `
                    : ""
                }

                ${
                  userIsAdmin
                    ? `
                  <div class="btn-group" style="justify-content:center; margin-top:auto;">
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
          if (!cap || !window.confirm(`Remover "${cap.name_pt || cap.name}"?`)) return;
          await repository.deleteCaptain(cap.id);
          showToast("Capitão removido.", "warning");
          await refreshApp();
        });
      });
      return;
    }

    // Aba Cartas (visual enxuto: imagem + custo + raridade + nome, sem emoji e sem descrição)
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
            const titlePt = c.name_pt || c.name;
            const fullName = `${titlePt}${c.variant ? ` (Variante ${c.variant})` : ""}`;
            const safeImg = sanitizeImageSrc(c.image_url);
            return `
            <article class="catalog-card rarity-${escapeHtml(c.rarity)}" title="${escapeHtml(
              c.ability_text ? `${fullName} — ${c.ability_text}` : fullName
            )}">
              <div class="card-art-top">
                <span class="cost-pill cost-${c.cost}" title="Custo ${c.cost}">
                  ${c.cost}
                </span>
                <span class="badge badge-rarity-${escapeHtml(c.rarity)}">
                  ${rarityLabel(c.rarity)}
                </span>
              </div>

              <div class="card-art-frame">
                ${
                  c.variant
                    ? `<span class="tile-variant-badge" title="Variante ${escapeHtml(
                        c.variant
                      )}">${escapeHtml(c.variant)}</span>`
                    : ""
                }
                ${
                  safeImg
                    ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(fullName)}" />`
                    : `<span class="card-art-placeholder">${escapeHtml(
                        cardInitials(titlePt)
                      )}</span>`
                }
              </div>

              <strong style="font-size:0.88rem; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${escapeHtml(titlePt)}${c.variant ? ` ${escapeHtml(c.variant)}` : ""}
              </strong>

              ${
                userIsAdmin
                  ? `
                <div class="btn-group" style="justify-content:center; margin-top:auto;">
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
        if (!c || !window.confirm(`Remover "${c.name_pt || c.name}" do catálogo?`)) return;
        try {
          await repository.deleteCard(c.id);
          showToast("Carta removida.", "warning");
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
                ? "Envie imagens (Base64 automático), cadastre, edite ou remova cartas e capitães."
                : "Base oficial de cartas e capitães do clube."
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
              : `
            <button type="button" class="btn btn-primary btn-sm" id="btn-catalog-suggest-deck">
              ${icon("plus", 14)} Sugerir Deck
            </button>
          `
          }
        </div>
      </div>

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
            placeholder="${activeCatalogTab === "captains" ? "Buscar capitão…" : "Buscar carta…"}"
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
                (r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.label)}</option>`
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

  container.querySelector("#btn-catalog-suggest-deck")?.addEventListener("click", async () => {
    const ctx = await repository.getDashboardContext();
    const weekBosses = ctx.currentWeekBosses || [];
    if (weekBosses.length === 0) {
      showToast("Nenhuma semana ativa cadastrada ainda para receber sugestões.", "warning");
      return;
    }
    openDeckBuilderModal({
      mode: "suggestion",
      cardCatalog: catalog,
      captains,
      weekBosses,
      defaultBossId: weekBosses[0].id,
      defaultAuthor: currentUser?.nickname || "",
      onSubmit: async (payload) => {
        await repository.submitDeckSuggestion(payload);
        showToast(
          "Sugestão de deck enviada! Após aprovação do Admin, aparecerá nos decks do chefe.",
          "success",
          4500
        );
        await refreshApp();
      },
    });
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
