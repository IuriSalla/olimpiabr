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
  formatFileSize,
  formatNumber,
  formatPointsK,
  fromDatetimeLocalValue,
  getWeekStatus,
  isValidEmail,
  parsePointsK,
  parseYoutubeEmbedUrl,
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
import { openDeckBuilderModal } from "../components/deckBuilderModal.js";
import { openVideoUploadModal } from "../components/videoUploadModal.js";
import { renderDeckNineRow } from "../components/cardChip.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedAdminTab = "decks";
let rememberedWeekId = null;
let rememberedBossIdForDecks = null;
let rememberedBossIdForVideos = null;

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
    featureFlags,
    cardCatalog,
    captains,
    bossCatalog,
    players,
    memberPlayers,
    playerStats,
    weeks,
    bosses,
    decks,
    bossDecks,
    deckSuggestions,
    pendingDeckSuggestions,
    bossVideos,
    bossVideoLinks,
    pendingBossVideos,
    scoreEntries,
    pendingEntries,
  } = ctx;

  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const captainMap = new Map((captains || []).map((c) => [c.id, c]));
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const weekMap = new Map(weeks.map((w) => [w.id, w]));
  const bossMap = new Map(bosses.map((b) => [b.id, b]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));
  const videoMap = new Map((bossVideos || []).map((v) => [v.id, v]));
  const approvedVideos = (bossVideos || []).filter((v) => v.status === "approved");

  // Apenas chefes de semanas Ativas ou Agendadas (exclui semanas encerradas/inativas)
  const activeOrUpcomingWeekIds = new Set(
    weeks
      .filter((w) => {
        const st = getWeekStatus(w);
        return st === "active" || st === "upcoming";
      })
      .map((w) => w.id)
  );
  const linkableBosses = bosses.filter((b) => activeOrUpcomingWeekIds.has(b.week_id));

  if (!rememberedWeekId || !weeks.some((w) => w.id === rememberedWeekId)) {
    rememberedWeekId = ctx.currentWeek?.id || weeks[0]?.id || null;
  }
  if (!rememberedBossIdForDecks || !linkableBosses.some((b) => b.id === rememberedBossIdForDecks)) {
    rememberedBossIdForDecks = linkableBosses[0]?.id || null;
  }
  if (!rememberedBossIdForVideos || !linkableBosses.some((b) => b.id === rememberedBossIdForVideos)) {
    rememberedBossIdForVideos = linkableBosses[0]?.id || null;
  }

  const adminUsers = players.filter((p) => isAdmin(p));

  const totalApprovalsCount =
    pendingDeckSuggestions.length +
    pendingBossVideos.length +
    (featureFlags.enableScores ? pendingEntries.length : 0);

  const tabs = [
    { id: "decks", label: "Montar Decks", count: decks.length },
    { id: "videos", label: "Vídeos", count: approvedVideos.length },
    { id: "approvals", label: "Aprovações", count: totalApprovalsCount },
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
                  ${renderDeckNineRow(d, cardMap, captainMap)}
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
            <select id="admin-link-boss-select" class="select" style="width:auto; min-width:250px;" ${
              linkableBosses.length === 0 ? "disabled" : ""
            }>
              ${
                linkableBosses.length === 0
                  ? `<option value="">Nenhuma semana ativa ou agendada</option>`
                  : linkableBosses
                      .map((b) => {
                        const w = weekMap.get(b.week_id);
                        const m = bossMeta(b.boss_key);
                        return `<option value="${escapeHtml(b.id)}" ${
                          b.id === rememberedBossIdForDecks ? "selected" : ""
                        }>${escapeHtml(w ? w.label : "")} · F${b.order} ${m.shortName}</option>`;
                      })
                      .join("")
              }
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
    // MODAL MONTADOR DE DECK (COMPONENTE REUTILIZÁVEL 4x2)
    // =======================================================================
    function openDeckModal(deck = null) {
      openDeckBuilderModal({
        mode: "admin",
        deck,
        cardCatalog,
        captains,
        weekBosses: ctx.currentWeekBosses,
        defaultBossId: rememberedBossIdForDecks || "",
        defaultAuthor: currentUser.nickname,
        onSubmit: async (payload) => {
          const saved = await repository.upsertDeck({
            id: payload.id,
            name: payload.name,
            tier: payload.tier,
            difficulty: payload.difficulty,
            cards_cost3: payload.cards_cost3,
            cards_cost5: payload.cards_cost5,
            cards_cost8: payload.cards_cost8,
            captain_id: payload.captain_id,
            emblem_1: payload.emblem_1,
            emblem_2: payload.emblem_2,
            loan_card_id: payload.loan_card_id,
            strategy: payload.strategy,
            how_to_play: payload.how_to_play,
            author: payload.author,
            source_note: payload.source_note,
          });

          if (!deck && payload.boss_id) {
            const existingLinks = await repository.getBossDecks(payload.boss_id);
            const orderedIds = existingLinks.map((x) => x.deck_id);
            if (!orderedIds.includes(saved.id)) {
              await repository.setBossDecks(payload.boss_id, [...orderedIds, saved.id]);
            }
          }

          showToast("Deck salvo com sucesso!", "success");
          await refreshApp();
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
  // ABA 1B: VÍDEOS DO CLUBE & VINCULAR VÍDEOS AOS CHEFES (ESPELHO DOS DECKS)
  // =========================================================================
  if (rememberedAdminTab === "videos") {
    let workingVideoIds = (bossVideoLinks || [])
      .filter((vl) => vl.boss_id === rememberedBossIdForVideos)
      .sort((a, b) => a.priority - b.priority)
      .map((vl) => vl.video_id)
      .filter((id) => videoMap.has(id) && videoMap.get(id).status === "approved");

    const totalStorageBytes = (bossVideos || [])
      .filter((v) => v.source_type === "upload" && v.file_size_bytes)
      .reduce((sum, v) => sum + Number(v.file_size_bytes || 0), 0);

    mount.innerHTML = `
      <div class="page-section">
        <!-- Biblioteca de Vídeos (vinculados ao Deck; reutilizáveis em vários chefes) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vídeos do Clube (${approvedVideos.length})</h2>
              <p class="card-muted">
                Vídeos vinculados aos decks podem ser reutilizados em qualquer chefe da semana abaixo.
                ${
                  totalStorageBytes > 0
                    ? ` · Storage usado: <strong>${formatFileSize(totalStorageBytes)}</strong>`
                    : ""
                }
              </p>
            </div>
            ${
              featureFlags.enablePhaseVideos
                ? `<button type="button" class="btn btn-primary btn-sm" id="btn-admin-upload-video">${icon(
                    "upload",
                    14
                  )} Enviar Vídeo</button>`
                : `<span class="badge badge-neutral">Ative uma flag de vídeo em Configurações</span>`
            }
          </div>

          ${
            approvedVideos.length === 0
              ? `
            <div class="empty-state">
              <p>Nenhum vídeo aprovado na biblioteca ainda.</p>
              ${
                pendingBossVideos.length > 0
                  ? `<span class="card-muted" style="font-size:0.82rem;">Há ${pendingBossVideos.length} vídeo(s) aguardando aprovação na aba <strong>Aprovações</strong>.</span>`
                  : ""
              }
            </div>
          `
              : `
            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              ${approvedVideos
                .map((v) => {
                  const usedDeck = v.deck_id ? deckMap.get(v.deck_id) : null;
                  const linkedBossNames = (bossVideoLinks || [])
                    .filter((l) => l.video_id === v.id)
                    .map((l) => {
                      const b = bossMap.get(l.boss_id);
                      if (!b) return null;
                      const m = bossMeta(b.boss_key);
                      return `${m.emblem} ${m.shortName}`;
                    })
                    .filter(Boolean);
                  const ytEmbed =
                    v.source_type === "youtube" ? parseYoutubeEmbedUrl(v.video_url) : null;
                  const safeUrl = sanitizeUrl(v.video_url);

                  return `
                  <div class="deck-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.5rem;">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
                        <strong>${escapeHtml(v.title)}</strong>
                        ${
                          usedDeck
                            ? `<span class="badge badge-neutral">Deck: ${escapeHtml(
                                usedDeck.name
                              )}</span>`
                            : `<span class="badge badge-warning">Sem deck vinculado</span>`
                        }
                        ${
                          v.points_k !== null && v.points_k !== undefined
                            ? `<span class="badge badge-green mono">${formatPointsK(
                                v.points_k
                              )}</span>`
                            : ""
                        }
                        <span class="badge ${
                          v.source_type === "youtube" ? "badge-fire" : "badge-info"
                        }">
                          ${
                            v.source_type === "youtube"
                              ? "YouTube"
                              : formatFileSize(v.file_size_bytes) || "Upload"
                          }
                        </span>
                      </div>
                      <div class="btn-group">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-video="${escapeHtml(
                          v.id
                        )}">Editar</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-lib-video="${escapeHtml(
                          v.id
                        )}">Excluir</button>
                      </div>
                    </div>

                    <div class="card-muted" style="font-size:0.78rem;">
                      Por <strong>${escapeHtml(v.author || "Jogador")}</strong>
                      ${
                        linkedBossNames.length > 0
                          ? ` · Vinculado em: ${linkedBossNames.join(", ")}`
                          : " · Não vinculado a nenhum chefe ainda"
                      }
                    </div>

                    ${
                      v.notes
                        ? `<p class="card-muted" style="font-size:0.8rem;">${escapeHtml(
                            v.notes
                          )}</p>`
                        : ""
                    }

                    <details>
                      <summary style="cursor:pointer; font-size:0.8rem; color:var(--text-secondary);">
                        ▶ Visualizar vídeo
                      </summary>
                      <div class="video-player-stage" style="margin-top:0.5rem;">
                        ${
                          ytEmbed
                            ? `<iframe src="${escapeHtml(ytEmbed)}" title="${escapeHtml(
                                v.title
                              )}" loading="lazy" allowfullscreen></iframe>`
                            : safeUrl
                            ? `<video controls preload="metadata" playsinline src="${escapeHtml(
                                safeUrl
                              )}"></video>`
                            : ""
                        }
                      </div>
                    </details>
                  </div>
                `;
                })
                .join("")}
            </div>
          `
          }
        </div>

        <!-- Vincular Vídeos aos Chefes (mesma mecânica de Vincular Decks aos Chefes) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vincular Vídeos aos Chefes</h2>
              <p class="card-muted">Reutilize o mesmo vídeo em quantos chefes quiser. Arraste ou use ↑ / ↓ para definir a ordem exibida para o jogador.</p>
            </div>
            <select id="admin-link-video-boss-select" class="select" style="width:auto; min-width:250px;" ${
              linkableBosses.length === 0 ? "disabled" : ""
            }>
              ${
                linkableBosses.length === 0
                  ? `<option value="">Nenhuma semana ativa ou agendada</option>`
                  : linkableBosses
                      .map((b) => {
                        const w = weekMap.get(b.week_id);
                        const m = bossMeta(b.boss_key);
                        return `<option value="${escapeHtml(b.id)}" ${
                          b.id === rememberedBossIdForVideos ? "selected" : ""
                        }>${escapeHtml(w ? w.label : "")} · F${b.order} ${m.shortName}</option>`;
                      })
                      .join("")
              }
            </select>
          </div>

          <div class="toolbar" style="margin-bottom:0.85rem;">
            <select id="add-video-to-boss-select" class="select" style="flex:1 1 220px;"></select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-add-video-link" ${
              approvedVideos.length === 0 ? "disabled" : ""
            }>${icon("plus", 14)} Vincular</button>
            <button type="button" class="btn btn-green btn-sm" id="btn-save-video-order">${icon(
              "check",
              14
            )} Salvar ordem</button>
          </div>

          <div id="sortable-videos-mount" class="sortable-list"></div>
        </div>
      </div>
    `;

    const sortableMount = mount.querySelector("#sortable-videos-mount");
    const addSelect = mount.querySelector("#add-video-to-boss-select");
    let dragSrcIndex = null;

    function renderSortableVideos() {
      const available = approvedVideos.filter((v) => !workingVideoIds.includes(v.id));
      addSelect.innerHTML =
        available.length === 0
          ? `<option value="">${
              approvedVideos.length === 0
                ? "Aprove ou envie um vídeo acima primeiro"
                : "Todos os vídeos já vinculados a este chefe"
            }</option>`
          : available
              .map((v) => {
                const dk = v.deck_id ? deckMap.get(v.deck_id) : null;
                return `<option value="${escapeHtml(v.id)}">${escapeHtml(v.title)}${
                  dk ? ` (${escapeHtml(dk.name)})` : ""
                }</option>`;
              })
              .join("");

      if (!workingVideoIds.length) {
        sortableMount.innerHTML = `<div class="empty-state" style="padding:1.25rem;">Nenhum vídeo vinculado a este chefe.</div>`;
        return;
      }

      sortableMount.innerHTML = workingVideoIds
        .map((id, idx) => {
          const v = videoMap.get(id);
          const dk = v?.deck_id ? deckMap.get(v.deck_id) : null;
          return `
          <div class="sortable-item" draggable="true" data-vdrag-idx="${idx}">
            <div style="display:flex; align-items:center; gap:0.6rem; min-width:0;">
              <span class="drag-handle">${icon("grip", 16)}</span>
              <span class="badge badge-fire mono">#${idx + 1}</span>
              <strong style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(
                v ? v.title : "Vídeo"
              )}</strong>
              ${
                dk
                  ? `<span class="badge badge-neutral">${escapeHtml(dk.name)}</span>`
                  : ""
              }
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-ghost btn-icon" data-vmove-up="${idx}" ${
            idx === 0 ? "disabled" : ""
          } aria-label="Subir">↑</button>
              <button type="button" class="btn btn-ghost btn-icon" data-vmove-down="${idx}" ${
            idx === workingVideoIds.length - 1 ? "disabled" : ""
          } aria-label="Descer">↓</button>
              <button type="button" class="btn btn-danger btn-icon" data-vunlink-idx="${idx}" aria-label="Remover">${icon(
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
          dragSrcIndex = Number(item.dataset.vdragIdx);
          item.classList.add("is-dragging");
        });
        item.addEventListener("dragend", () => {
          item.classList.remove("is-dragging");
          dragSrcIndex = null;
        });
        item.addEventListener("dragover", (e) => e.preventDefault());
        item.addEventListener("drop", (e) => {
          e.preventDefault();
          const targetIdx = Number(item.dataset.vdragIdx);
          if (dragSrcIndex === null || dragSrcIndex === targetIdx) return;
          const [moved] = workingVideoIds.splice(dragSrcIndex, 1);
          workingVideoIds.splice(targetIdx, 0, moved);
          renderSortableVideos();
        });
      });

      sortableMount.querySelectorAll("[data-vmove-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.vmoveUp);
          if (i > 0) {
            [workingVideoIds[i - 1], workingVideoIds[i]] = [
              workingVideoIds[i],
              workingVideoIds[i - 1],
            ];
            renderSortableVideos();
          }
        });
      });
      sortableMount.querySelectorAll("[data-vmove-down]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.vmoveDown);
          if (i < workingVideoIds.length - 1) {
            [workingVideoIds[i + 1], workingVideoIds[i]] = [
              workingVideoIds[i],
              workingVideoIds[i + 1],
            ];
            renderSortableVideos();
          }
        });
      });
      sortableMount.querySelectorAll("[data-vunlink-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          workingVideoIds.splice(Number(btn.dataset.vunlinkIdx), 1);
          renderSortableVideos();
        });
      });
    }

    function openEditVideoModal(v) {
      openModal({
        title: `Editar Vídeo — ${v.title}`,
        bodyHtml: `
          <form id="edit-video-modal-form" class="form-grid">
            <div class="field">
              <label for="ev-title">Título do vídeo *</label>
              <input id="ev-title" name="title" class="input" required value="${escapeHtml(
                v.title
              )}" />
            </div>
            <div class="field">
              <label for="ev-deck">Deck vinculado</label>
              <select id="ev-deck" name="deck_id" class="select">
                <option value="">Sem deck vinculado</option>
                ${decks
                  .map(
                    (d) => `
                  <option value="${escapeHtml(d.id)}" ${
                      v.deck_id === d.id ? "selected" : ""
                    }>${escapeHtml(d.name)}</option>
                `
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="ev-author">Autor</label>
                <input id="ev-author" name="author" class="input" value="${escapeHtml(
                  v.author || ""
                )}" />
              </div>
              <div class="field">
                <label for="ev-points">Pontuação (em K, opcional)</label>
                <input id="ev-points" name="points_k" class="input mono" value="${
                  v.points_k !== null && v.points_k !== undefined ? escapeHtml(v.points_k) : ""
                }" placeholder="Ex.: 68" />
              </div>
            </div>
            <div class="field">
              <label for="ev-notes">Observações</label>
              <textarea id="ev-notes" name="notes" class="textarea" style="min-height:56px;">${escapeHtml(
                v.notes || ""
              )}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar Vídeo</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#edit-video-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const rawPts = (f.points_k?.value || "").trim();
            const parsedPts = rawPts ? parsePointsK(rawPts) : null;
            if (rawPts && parsedPts === null) {
              showToast('Pontuação inválida. Ex.: "68" ou "68000".', "error");
              return;
            }
            try {
              await repository.updateBossVideo({
                id: v.id,
                title: f.title.value,
                deck_id: f.deck_id.value || null,
                author: f.author.value || "Jogador",
                points_k: parsedPts,
                notes: f.notes.value || "",
              });
              closeModal();
              showToast("Vídeo atualizado!", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao atualizar vídeo.", "error");
            }
          });
        },
      });
    }

    renderSortableVideos();

    mount.querySelector("#btn-admin-upload-video")?.addEventListener("click", () => {
      openVideoUploadModal({
        weekBosses: ctx.currentWeekBosses,
        bossDecks,
        decks,
        defaultBossId: rememberedBossIdForVideos || ctx.currentWeekBosses[0]?.id || "",
        defaultAuthor: currentUser.nickname,
        allowSupabaseUpload: Boolean(featureFlags?.enablePhaseVideosSupabase),
        allowYoutubeLink: Boolean(featureFlags?.enablePhaseVideosYoutube),
        onSubmitted: async () => {
          await refreshApp();
        },
      });
    });

    mount.querySelectorAll("[data-edit-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = videoMap.get(btn.dataset.editVideo);
        if (v) openEditVideoModal(v);
      });
    });

    mount.querySelectorAll("[data-del-lib-video]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const v = videoMap.get(btn.dataset.delLibVideo);
        if (!v || !window.confirm(`Excluir o vídeo "${v.title}"?`)) return;
        try {
          await repository.deleteBossVideo(v.id);
          showToast("Vídeo excluído.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao excluir vídeo.", "error");
        }
      });
    });

    mount.querySelector("#admin-link-video-boss-select")?.addEventListener("change", (e) => {
      rememberedBossIdForVideos = e.target.value;
      renderAdminPage(container, { currentUser, refreshApp });
    });

    mount.querySelector("#btn-add-video-link")?.addEventListener("click", () => {
      const id = addSelect.value;
      if (id && !workingVideoIds.includes(id)) {
        workingVideoIds.push(id);
        renderSortableVideos();
      }
    });

    mount.querySelector("#btn-save-video-order")?.addEventListener("click", async () => {
      if (!rememberedBossIdForVideos) return;
      try {
        await repository.setBossVideoLinks(rememberedBossIdForVideos, workingVideoIds);
        showToast("Ordem dos vídeos salva para este chefe.", "success");
        await refreshApp();
      } catch (err) {
        showToast(err.message || "Erro ao salvar vínculos dos vídeos.", "error");
      }
    });
    return;
  }

  // =========================================================================
  // ABA 2: APROVAÇÕES (SUGESTÕES DE DECKS + VÍDEOS DAS FASES + PONTUAÇÕES)
  // =========================================================================
  if (rememberedAdminTab === "approvals") {
    const recentReviewed = scoreEntries.filter((s) => s.status !== "pending").slice(0, 10);
    const reviewedSuggestions = deckSuggestions.filter((s) => s.status !== "pending").slice(0, 8);
    const approvedVideos = (bossVideos || []).filter((v) => v.status === "approved");
    const totalStorageBytes = (bossVideos || [])
      .filter((v) => v.source_type === "upload" && v.file_size_bytes)
      .reduce((sum, v) => sum + Number(v.file_size_bytes || 0), 0);

    mount.innerHTML = `
      <div class="page-section">
        <!-- Sugestões de Decks enviadas pelos jogadores -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Sugestões de Decks Pendentes (${pendingDeckSuggestions.length})</h2>
              <p class="card-muted">Ao aprovar, o deck é criado e vinculado automaticamente aos decks recomendados do chefe escolhido.</p>
            </div>
          </div>

          ${
            pendingDeckSuggestions.length === 0
              ? `<div class="empty-state">Nenhuma sugestão de deck aguardando aprovação.</div>`
              : `
            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              ${pendingDeckSuggestions
                .map((sug) => {
                  const boss = bossMap.get(sug.boss_id);
                  const week = boss ? weekMap.get(boss.week_id) : null;
                  const meta = boss ? bossMeta(boss.boss_key) : null;
                  return `
                  <article class="deck-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:0.65rem;">
                      <div>
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem; margin-bottom:0.25rem;">
                          <span class="badge badge-fire">
                            ${boss ? `Fase ${boss.order} · ` : ""}${
                    meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "Chefe"
                  }
                          </span>
                          ${week ? `<span class="badge badge-neutral">${escapeHtml(week.label)}</span>` : ""}
                          <span class="badge ${tierBadgeClass(sug.tier)}">${tierLabel(sug.tier)}</span>
                          <span class="badge ${difficultyBadgeClass(sug.difficulty)}">${difficultyLabel(
                    sug.difficulty
                  )}</span>
                        </div>
                        <h3 style="font-size:1.02rem;">${escapeHtml(sug.name)}</h3>
                        <p class="card-muted" style="font-size:0.78rem;">
                          Sugerido por <strong>${escapeHtml(sug.author || "Jogador")}</strong>
                          ${sug.source_note ? ` · ${escapeHtml(sug.source_note)}` : ""}
                        </p>
                      </div>

                      <div class="btn-group">
                        <button type="button" class="btn btn-green btn-sm" data-approve-sug="${escapeHtml(
                          sug.id
                        )}">${icon("check", 14)} Aprovar e Publicar</button>
                        <button type="button" class="btn btn-danger btn-sm" data-reject-sug="${escapeHtml(
                          sug.id
                        )}">${icon("x", 14)} Rejeitar</button>
                      </div>
                    </div>

                    ${renderDeckNineRow(sug, cardMap, captainMap)}

                    ${
                      sug.strategy
                        ? `<p style="font-size:0.83rem;"><strong>Estratégia:</strong> <span class="card-muted">${escapeHtml(
                            sug.strategy
                          )}</span></p>`
                        : ""
                    }
                    ${
                      sug.how_to_play
                        ? `<p style="font-size:0.83rem;"><strong>Como jogar:</strong> <span class="card-muted">${escapeHtml(
                            sug.how_to_play
                          )}</span></p>`
                        : ""
                    }
                  </article>
                `;
                })
                .join("")}
            </div>
          `
          }

          ${
            reviewedSuggestions.length > 0
              ? `
            <details style="margin-top:0.85rem;">
              <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
                Histórico de sugestões revisadas (${reviewedSuggestions.length})
              </summary>
              <div style="display:flex; flex-direction:column; gap:0.45rem; margin-top:0.55rem;">
                ${reviewedSuggestions
                  .map((s) => {
                    const b = bossMap.get(s.boss_id);
                    const m = b ? bossMeta(b.boss_key) : null;
                    return `
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.45rem 0.65rem; border:1px solid var(--border-subtle); border-radius:var(--radius-sm);">
                      <div style="font-size:0.82rem;">
                        <strong>${escapeHtml(s.name)}</strong>
                        <span class="card-muted"> · ${m ? `${m.emblem} ${escapeHtml(m.name)}` : ""} · por ${escapeHtml(
                      s.author || "Jogador"
                    )}</span>
                      </div>
                      <div style="display:flex; align-items:center; gap:0.45rem;">
                        <span class="badge ${scoreStatusBadgeClass(s.status)}">${scoreStatusLabel(
                      s.status
                    )}</span>
                        <button type="button" class="btn btn-ghost btn-sm" data-del-sug="${escapeHtml(
                          s.id
                        )}">Remover</button>
                      </div>
                    </div>
                  `;
                  })
                  .join("")}
              </div>
            </details>
          `
              : ""
          }
        </div>

        <!-- Vídeos das Fases Pendentes & Gestão de Storage -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vídeos das Fases Pendentes (${pendingBossVideos.length})</h2>
              <p class="card-muted">
                ${
                  featureFlags.enablePhaseVideos
                    ? `Assista à prévia antes de aprovar. Armazenamento usado no Storage: <strong>${
                        formatFileSize(totalStorageBytes) || "0 KB"
                      }</strong> (limite gratuito: 1 GB).`
                    : "O recurso Vídeos das Fases está desabilitado nas Feature Flags (aba Configurações)."
                }
              </p>
            </div>
          </div>

          ${
            pendingBossVideos.length === 0
              ? `<div class="empty-state">Nenhum vídeo aguardando aprovação.</div>`
              : `
            <div class="video-grid">
              ${pendingBossVideos
                .map((v) => {
                  const boss = bossMap.get(v.boss_id);
                  const week = boss ? weekMap.get(boss.week_id) : null;
                  const meta = boss ? bossMeta(boss.boss_key) : null;
                  const usedDeck = v.deck_id ? deckMap.get(v.deck_id) : null;
                  const ytEmbed = v.source_type === "youtube" ? parseYoutubeEmbedUrl(v.video_url) : null;
                  const safeUrl = sanitizeUrl(v.video_url);
                  return `
                  <article class="video-card">
                    <div class="video-player-wrap">
                      ${
                        ytEmbed
                          ? `<iframe src="${escapeHtml(ytEmbed)}" title="${escapeHtml(v.title)}" loading="lazy" allowfullscreen></iframe>`
                          : safeUrl
                          ? `<video controls preload="metadata" playsinline src="${escapeHtml(safeUrl)}"></video>`
                          : `<div class="empty-state" style="padding:1rem;">Prévia indisponível.</div>`
                      }
                    </div>
                    <div style="display:flex; flex-direction:column; gap:0.35rem;">
                      <div style="display:flex; flex-wrap:wrap; gap:0.35rem; align-items:center;">
                        <span class="badge badge-fire">
                          ${boss ? `Fase ${boss.order} · ` : ""}${
                    meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "Chefe"
                  }
                        </span>
                        ${week ? `<span class="badge badge-neutral">${escapeHtml(week.label)}</span>` : ""}
                        <span class="badge ${v.source_type === "youtube" ? "badge-fire" : "badge-info"}">
                          ${v.source_type === "youtube" ? "YouTube" : formatFileSize(v.file_size_bytes) || "Upload"}
                        </span>
                      </div>
                      <strong>${escapeHtml(v.title)}</strong>
                      <div class="card-muted" style="font-size:0.78rem;">
                        Por <strong>${escapeHtml(v.author || "Jogador")}</strong>
                        ${usedDeck ? ` · Deck: ${escapeHtml(usedDeck.name)}` : ""}
                        ${v.points_k !== null && v.points_k !== undefined ? ` · ${formatPointsK(v.points_k)}` : ""}
                      </div>
                      ${v.notes ? `<p class="card-muted" style="font-size:0.79rem;">${escapeHtml(v.notes)}</p>` : ""}
                      <div class="btn-group" style="margin-top:0.25rem;">
                        <button type="button" class="btn btn-green btn-sm" data-approve-video="${escapeHtml(v.id)}">
                          ${icon("check", 14)} Aprovar e Publicar
                        </button>
                        <button type="button" class="btn btn-danger btn-sm" data-reject-video="${escapeHtml(v.id)}">
                          ${icon("x", 14)} Rejeitar e Apagar
                        </button>
                      </div>
                    </div>
                  </article>
                `;
                })
                .join("")}
            </div>
          `
          }

          ${
            approvedVideos.length > 0
              ? `
            <details style="margin-top:0.85rem;">
              <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
                Vídeos publicados no painel (${approvedVideos.length}) — clique para gerenciar ou liberar Storage
              </summary>
              <div style="display:flex; flex-direction:column; gap:0.45rem; margin-top:0.55rem;">
                ${approvedVideos
                  .map((v) => {
                    const b = bossMap.get(v.boss_id);
                    const m = b ? bossMeta(b.boss_key) : null;
                    return `
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.45rem 0.65rem; border:1px solid var(--border-subtle); border-radius:var(--radius-sm);">
                      <div style="font-size:0.82rem;">
                        <strong>${escapeHtml(v.title)}</strong>
                        <span class="card-muted">
                          · ${m ? `${m.emblem} ${escapeHtml(m.name)}` : ""}
                          · ${v.source_type === "youtube" ? "YouTube" : formatFileSize(v.file_size_bytes) || "Upload"}
                          · por ${escapeHtml(v.author || "Jogador")}
                        </span>
                      </div>
                      <button type="button" class="btn btn-danger btn-sm" data-del-admin-video="${escapeHtml(v.id)}">Excluir</button>
                    </div>
                  `;
                  })
                  .join("")}
              </div>
            </details>
          `
              : ""
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pontuações Pendentes (${pendingEntries.length})</h2>
              <p class="card-muted">
                ${
                  featureFlags.enableScores
                    ? 'Ajuste o valor em K (ex.: "64" ou "64000") antes de aprovar ou rejeitar.'
                    : "O recurso Lançar Pontos está desabilitado nas Feature Flags (aba Configurações)."
                }
              </p>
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

    mount.querySelectorAll("[data-approve-sug]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await repository.reviewDeckSuggestion(btn.dataset.approveSug, "approved");
          showToast("Deck aprovado e publicado nos recomendados do chefe!", "success");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao aprovar sugestão.", "error");
        }
      });
    });

    mount.querySelectorAll("[data-reject-sug]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await repository.reviewDeckSuggestion(btn.dataset.rejectSug, "rejected");
          showToast("Sugestão de deck rejeitada.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao rejeitar sugestão.", "error");
        }
      });
    });

    mount.querySelectorAll("[data-del-sug]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await repository.deleteDeckSuggestion(btn.dataset.delSug);
        showToast("Registro removido.", "info");
        await refreshApp();
      });
    });

    mount.querySelectorAll("[data-approve-video]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await repository.reviewBossVideo(btn.dataset.approveVideo, "approved");
          showToast("Vídeo aprovado e publicado na fase!", "success");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao aprovar vídeo.", "error");
        }
      });
    });

    mount.querySelectorAll("[data-reject-video]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm("Rejeitar e apagar este vídeo do servidor?")) return;
        try {
          await repository.deleteBossVideo(btn.dataset.rejectVideo);
          showToast("Vídeo rejeitado e removido.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao remover vídeo.", "error");
        }
      });
    });

    mount.querySelectorAll("[data-del-admin-video]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm("Excluir este vídeo publicado e liberar espaço no Storage?")) return;
        try {
          await repository.deleteBossVideo(btn.dataset.delAdminVideo);
          showToast("Vídeo excluído.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao excluir vídeo.", "error");
        }
      });
    });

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
  // ABA 3: SEMANAS & CHEFES (COM CATÁLOGO DE CHEFES REUTILIZÁVEL POR FASE)
  // =========================================================================
  if (rememberedAdminTab === "weeks") {
    const selectedWeekBosses = bosses
      .filter((b) => b.week_id === rememberedWeekId)
      .sort((a, b) => a.order - b.order);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Semanas da Corrida</h2>
              <p class="card-muted">Defina os chefes das Fases 1, 2 e 3 usando o catálogo de chefes cadastrados.</p>
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-new-boss-catalog">${icon(
                "plus",
                14
              )} Novo Chefe</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-week">${icon(
                "plus",
                14
              )} Nova Semana</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table" style="min-width:560px;">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Ciclo</th>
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
                    <div>
                      <span class="badge badge-neutral mono" style="font-size:0.68rem; margin-bottom:0.2rem;">Fase ${b.order}</span>
                      <div><strong>${m.emblem} ${escapeHtml(m.name)}</strong></div>
                    </div>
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

        <!-- Catálogo de Chefes cadastrados (permite adicionar ou remover chefes) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Catálogo de Chefes (${bossCatalog.length})</h2>
              <p class="card-muted">Chefes disponíveis para selecionar nas Fases 1, 2 e 3. Chefes não vinculados a nenhuma semana podem ser removidos.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-new-boss-catalog-2">${icon(
              "plus",
              14
            )} Novo Chefe</button>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.55rem;">
            ${bossCatalog
              .map((bc) => {
                const inUseCount = bosses.filter((b) => b.boss_key === bc.boss_key).length;
                return `
                <div style="display:flex; align-items:center; gap:0.5rem; padding:0.45rem 0.65rem; background:var(--surface-2); border:1px solid var(--border-subtle); border-radius:var(--radius-sm);">
                  <span>${escapeHtml(bc.emblem || "👹")} <strong>${escapeHtml(bc.name)}</strong></span>
                  ${
                    inUseCount > 0
                      ? `<span class="badge badge-neutral" style="font-size:0.68rem;">em ${inUseCount} fase${
                          inUseCount === 1 ? "" : "s"
                        }</span>`
                      : ""
                  }
                  <button
                    type="button"
                    class="btn btn-danger btn-icon"
                    style="min-width:26px; height:26px; padding:0.2rem;"
                    data-del-boss-catalog="${escapeHtml(bc.boss_key)}"
                    title="Remover ${escapeHtml(bc.name)}"
                    aria-label="Remover ${escapeHtml(bc.name)}"
                  >${icon("x", 13)}</button>
                </div>
              `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;

    function buildBossOptionsHtml(list, selectedKey) {
      return list
        .map(
          (bc) => `
        <option value="${escapeHtml(bc.boss_key)}" ${
            bc.boss_key === selectedKey ? "selected" : ""
          }>${escapeHtml(bc.emblem || "👹")} ${escapeHtml(bc.name)}</option>
      `
        )
        .join("");
    }

    function openBossCatalogModal() {
      openModal({
        title: "Cadastrar Novo Chefe no Catálogo",
        bodyHtml: `
          <form id="boss-catalog-form" class="form-grid">
            <div class="form-grid cols-2">
              <div class="field">
                <label for="bc-name">Nome do chefe *</label>
                <input id="bc-name" name="name" class="input" required placeholder="Ex.: Rei Escaravelho" />
              </div>
              <div class="field">
                <label for="bc-emblem">Ícone / Emoji</label>
                <input id="bc-emblem" name="emblem" class="input" value="👹" maxlength="6" />
              </div>
            </div>
            <div class="field">
              <label for="bc-how">Dica padrão de como vencer (opcional)</label>
              <textarea id="bc-how" name="default_how_to_win" class="textarea" placeholder="Estratégia geral contra este chefe…"></textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Cadastrar Chefe</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#boss-catalog-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              await repository.upsertBossCatalog({
                name: f.name.value,
                emblem: f.emblem.value || "👹",
                default_how_to_win: f.default_how_to_win.value || "",
              });
              closeModal();
              showToast("Chefe cadastrado no catálogo!", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao cadastrar chefe.", "error");
            }
          });
        },
      });
    }

    function openWeekModal(week = null) {
      const nowIso = new Date().toISOString();
      const plus7d = new Date(Date.now() + 7 * 86400000).toISOString();
      const existingWeekBosses = week
        ? bosses.filter((b) => b.week_id === week.id).sort((a, b) => a.order - b.order)
        : [];
      let localCatalog = [...bossCatalog];
      const def1 = existingWeekBosses[0]?.boss_key || localCatalog[0]?.boss_key || "capn_beetlejuice";
      const def2 = existingWeekBosses[1]?.boss_key || localCatalog[1]?.boss_key || "queen_wasp";
      const def3 = existingWeekBosses[2]?.boss_key || localCatalog[2]?.boss_key || "golden_beetle";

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

            <!-- Seleção de Chefe por Fase (Fase 1, Fase 2, Fase 3) -->
            <div class="form-grid cols-3">
              <div class="field">
                <label for="wk-boss-1">Chefe — Fase 1 *</label>
                <select id="wk-boss-1" name="boss_1" class="select" required>
                  ${buildBossOptionsHtml(localCatalog, def1)}
                </select>
              </div>
              <div class="field">
                <label for="wk-boss-2">Chefe — Fase 2 *</label>
                <select id="wk-boss-2" name="boss_2" class="select" required>
                  ${buildBossOptionsHtml(localCatalog, def2)}
                </select>
              </div>
              <div class="field">
                <label for="wk-boss-3">Chefe — Fase 3 *</label>
                <select id="wk-boss-3" name="boss_3" class="select" required>
                  ${buildBossOptionsHtml(localCatalog, def3)}
                </select>
              </div>
            </div>

            <details id="wk-inline-boss-details">
              <summary style="cursor:pointer; font-size:0.82rem; color:var(--brand-green-bright);">
                + Chefe não está na lista? Cadastrar novo boss agora
              </summary>
              <div class="toolbar" style="margin-top:0.5rem;">
                <input id="wk-new-boss-name" type="text" class="input" style="flex:1 1 160px;" placeholder="Nome do novo chefe…" />
                <input id="wk-new-boss-emblem" type="text" class="input" style="width:64px; text-align:center;" value="👹" maxlength="6" />
                <button type="button" class="btn btn-green btn-sm" id="btn-wk-add-boss">Cadastrar</button>
              </div>
            </details>

            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#btn-wk-add-boss")?.addEventListener("click", async () => {
            const nameInput = dialog.querySelector("#wk-new-boss-name");
            const emblemInput = dialog.querySelector("#wk-new-boss-emblem");
            const name = (nameInput?.value || "").trim();
            if (!name) {
              showToast("Digite o nome do novo chefe.", "warning");
              return;
            }
            try {
              const created = await repository.upsertBossCatalog({
                name,
                emblem: (emblemInput?.value || "👹").trim() || "👹",
                default_how_to_win: "",
              });
              localCatalog = [...localCatalog, created].sort((a, b) =>
                a.name.localeCompare(b.name)
              );
              ["#wk-boss-1", "#wk-boss-2", "#wk-boss-3"].forEach((selId) => {
                const sel = dialog.querySelector(selId);
                if (!sel) return;
                const currentVal = sel.value;
                sel.innerHTML = buildBossOptionsHtml(localCatalog, currentVal);
              });
              nameInput.value = "";
              showToast(`Chefe "${created.name}" adicionado à lista!`, "success");
            } catch (err) {
              showToast(err.message || "Erro ao cadastrar chefe.", "error");
            }
          });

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
              boss_keys: [f.boss_1.value, f.boss_2.value, f.boss_3.value],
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
      let localCatalog = [...bossCatalog];
      openModal({
        title: `Editar Chefe — Fase ${boss.order}`,
        bodyHtml: `
          <form id="boss-modal-form" class="form-grid">
            <div class="field">
              <label for="bs-boss-key">Chefe desta fase *</label>
              <select id="bs-boss-key" name="boss_key" class="select" required>
                ${buildBossOptionsHtml(localCatalog, boss.boss_key)}
              </select>
            </div>
            <details>
              <summary style="cursor:pointer; font-size:0.82rem; color:var(--brand-green-bright);">
                + Cadastrar novo chefe no catálogo
              </summary>
              <div class="toolbar" style="margin-top:0.5rem;">
                <input id="bs-new-boss-name" type="text" class="input" style="flex:1 1 160px;" placeholder="Nome do novo chefe…" />
                <input id="bs-new-boss-emblem" type="text" class="input" style="width:64px; text-align:center;" value="👹" maxlength="6" />
                <button type="button" class="btn btn-green btn-sm" id="btn-bs-add-boss">Cadastrar</button>
              </div>
            </details>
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
          dialog.querySelector("#btn-bs-add-boss")?.addEventListener("click", async () => {
            const nameInput = dialog.querySelector("#bs-new-boss-name");
            const emblemInput = dialog.querySelector("#bs-new-boss-emblem");
            const name = (nameInput?.value || "").trim();
            if (!name) {
              showToast("Digite o nome do novo chefe.", "warning");
              return;
            }
            try {
              const created = await repository.upsertBossCatalog({
                name,
                emblem: (emblemInput?.value || "👹").trim() || "👹",
                default_how_to_win: "",
              });
              localCatalog = [...localCatalog, created].sort((a, b) =>
                a.name.localeCompare(b.name)
              );
              const sel = dialog.querySelector("#bs-boss-key");
              if (sel) sel.innerHTML = buildBossOptionsHtml(localCatalog, created.boss_key);
              nameInput.value = "";
              showToast(`Chefe "${created.name}" criado e selecionado!`, "success");
            } catch (err) {
              showToast(err.message || "Erro ao cadastrar chefe.", "error");
            }
          });

          dialog.querySelector("#boss-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            await repository.upsertBoss({
              id: boss.id,
              boss_key: f.boss_key.value,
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

    mount.querySelector("#btn-new-boss-catalog")?.addEventListener("click", () => openBossCatalogModal());
    mount.querySelector("#btn-new-boss-catalog-2")?.addEventListener("click", () => openBossCatalogModal());
    mount.querySelectorAll("[data-del-boss-catalog]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.delBossCatalog;
        const bc = bossCatalog.find((b) => b.boss_key === key);
        if (!bc || !window.confirm(`Remover o chefe "${bc.name}" do catálogo?`)) return;
        try {
          await repository.deleteBossCatalog(key);
          showToast(`Chefe "${bc.name}" removido do catálogo.`, "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Não foi possível remover o chefe.", "error", 4500);
        }
      });
    });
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
                  <th>Senha de acesso</th>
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
                    <td style="font-size:0.8rem;">
                      ${
                        p.has_password
                          ? `<span class="badge badge-green">Senha definida</span>`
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
                          p.has_password
                            ? `<button type="button" class="btn btn-ghost btn-sm" data-reset-password="${escapeHtml(
                                p.id
                              )}">Limpar senha</button>`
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
            try {
              await repository.upsertPlayer({
                id: player?.id,
                nickname: f.nickname.value,
                email: player?.email || null,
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
    mount.querySelectorAll("[data-reset-password]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pl = playerMap.get(btn.dataset.resetPassword);
        if (
          !pl ||
          !window.confirm(
            `Limpar a senha de "${pl.nickname}"? No próximo login, o jogador poderá definir uma nova senha.`
          )
        ) {
          return;
        }
        try {
          await repository.resetPlayerPassword(pl.id);
          showToast(`Senha de ${pl.nickname} limpa!`, "info");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao limpar senha.", "error");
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
  // ABA 5: CONFIGURAÇÕES, FEATURE FLAGS & CÓPIA DE SEGURANÇA
  // =========================================================================
  mount.innerHTML = `
    <div class="page-section">
      <!-- Feature Flags do Painel -->
      <div class="card card-hero">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon("shield", 16)} Recursos do Painel (Feature Flags)</h2>
            <p class="card-muted">Ative ou desative módulos do clube a qualquer momento. Por padrão o painel foca em Chefes da Semana, Decks e Sugestões.</p>
          </div>
        </div>

        <form id="feature-flags-form" class="form-grid">
          <label class="filter-pill" style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; cursor:pointer;">
            <div>
              <strong>Login do jogador com senha</strong>
              <div class="card-muted" style="font-size:0.8rem;">
                Quando desabilitado, jogadores acessam direto os chefes e decks sem autenticação. Quando habilitado, cada jogador define sua senha no 1º acesso.
              </div>
            </div>
            <input type="checkbox" name="enable_player_auth" ${
              featureFlags.enablePlayerAuth ? "checked" : ""
            } style="width:18px; height:18px; margin-top:0.15rem; accent-color:var(--brand-green);" />
          </label>

          <label class="filter-pill" style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; cursor:pointer;">
            <div>
              <strong>Ranking e Metas do Clube</strong>
              <div class="card-muted" style="font-size:0.8rem;">
                Exibe a aba de Ranking, detalhes dos jogadores e o painel de Metas do Clube.
              </div>
            </div>
            <input type="checkbox" name="enable_ranking" ${
              featureFlags.enableRanking ? "checked" : ""
            } style="width:18px; height:18px; margin-top:0.15rem; accent-color:var(--brand-green);" />
          </label>

          <label class="filter-pill" style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; cursor:pointer;">
            <div>
              <strong>Lançar pontos</strong>
              <div class="card-muted" style="font-size:0.8rem;">
                Habilita o envio de pontuações pelos jogadores e a revisão de pontos pendentes.
              </div>
            </div>
            <input type="checkbox" name="enable_scores" ${
              featureFlags.enableScores ? "checked" : ""
            } style="width:18px; height:18px; margin-top:0.15rem; accent-color:var(--brand-green);" />
          </label>

          <label class="filter-pill" style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; cursor:pointer;">
            <div>
              <strong>Vídeos das Fases — Upload no Supabase (até 25 MB)</strong>
              <div class="card-muted" style="font-size:0.8rem;">
                Permite aos jogadores subir arquivos de vídeo (.mp4/.webm/.mov até 25 MB) direto para o Supabase Storage (cota gratuita: 1 GB) com aprovação do Admin.
              </div>
            </div>
            <input type="checkbox" name="enable_phase_videos_supabase" ${
              featureFlags.enablePhaseVideosSupabase ? "checked" : ""
            } style="width:18px; height:18px; margin-top:0.15rem; accent-color:var(--brand-green);" />
          </label>

          <label class="filter-pill" style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; cursor:pointer;">
            <div>
              <strong>Vídeos das Fases — Upload automático no YouTube (embutido)</strong>
              <div class="card-muted" style="font-size:0.8rem;">
                Permite aos jogadores subir arquivos de vídeo (tamanho ilimitado) direto para o canal do YouTube via API (sem gastar Storage), rodando embutido na fase após aprovação do Admin.
              </div>
            </div>
            <input type="checkbox" name="enable_phase_videos_youtube" ${
              featureFlags.enablePhaseVideosYoutube ? "checked" : ""
            } style="width:18px; height:18px; margin-top:0.15rem; accent-color:var(--brand-green);" />
          </label>

          <div>
            <button type="submit" class="btn btn-primary btn-sm">${icon("check", 14)} Salvar Feature Flags</button>
          </div>
        </form>
      </div>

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

  mount.querySelector("#feature-flags-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      const supVid = Boolean(f.enable_phase_videos_supabase.checked);
      const ytVid = Boolean(f.enable_phase_videos_youtube.checked);
      await repository.updateClubSettings({
        enable_player_auth: Boolean(f.enable_player_auth.checked),
        enable_ranking: Boolean(f.enable_ranking.checked),
        enable_scores: Boolean(f.enable_scores.checked),
        enable_phase_videos_supabase: supVid,
        enable_phase_videos_youtube: ytVid,
        enable_phase_videos: supVid || ytVid,
      });
      showToast("Feature Flags atualizadas com sucesso!", "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Erro ao salvar Feature Flags.", "error");
    }
  });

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
