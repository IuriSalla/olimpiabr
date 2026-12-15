/**
 * Painel da Corrida do Clube — 100% Português (BR).
 * Uma aba por chefe com modificador, guia "Como vencer", decks por categoria
 * com 9 cartas agrupadas por custo (3/5/8) e % de votos.
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  difficultyBadgeClass,
  difficultyLabel,
  escapeHtml,
  formatCountdown,
  formatFileSize,
  formatPointsK,
  getWeekStatus,
  parseYoutubeEmbedUrl,
  sanitizeUrl,
  tierBadgeClass,
  tierLabel,
  weekStatusBadgeClass,
  weekStatusLabel,
} from "../utils/sanitize.js";
import { canVoteInWeek, isAdmin } from "../utils/permissions.js";
import { renderDeckNineRow } from "../components/cardChip.js";
import { openDeckBuilderModal } from "../components/deckBuilderModal.js";
import { openVideoUploadModal } from "../components/videoUploadModal.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

export async function renderRacePage(container, { currentUser, params, refreshApp }) {
  const ctx = await repository.getDashboardContext();
  const {
    weeks,
    bosses,
    decks,
    bossDecks,
    deckVotes,
    deckSuggestions,
    bossVideos,
    bossVideoLinks,
    cardCatalog,
    captains,
    currentWeek,
    featureFlags,
  } = ctx;

  if (weeks.length === 0) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state">
          <h2>Nenhuma semana cadastrada</h2>
          <p class="card-muted">Crie uma semana da Corrida do Clube no painel Admin.</p>
        </div>
      </section>
    `;
    return;
  }

  let selectedWeekId = currentWeek ? currentWeek.id : weeks[0].id;
  let selectedBossIdOrKey = params?.bossKey || null;
  let selectedTier = "all";
  let selectedVideoFilter = "all";
  let timerId = null;

  const deckMap = new Map(decks.map((d) => [d.id, d]));
  const videoMap = new Map((bossVideos || []).map((v) => [v.id, v]));
  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const captainMap = new Map((captains || []).map((c) => [c.id, c]));
  const userIsAdmin = isAdmin(currentUser);

  function clearTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function renderView() {
    clearTimer();

    const week = weeks.find((w) => w.id === selectedWeekId) || weeks[0];
    const weekStatus = getWeekStatus(week);
    const weekBosses = bosses
      .filter((b) => b.week_id === week.id)
      .sort((a, b) => a.order - b.order);

    const activeBoss =
      weekBosses.find(
        (b) => b.id === selectedBossIdOrKey || b.boss_key === selectedBossIdOrKey
      ) ||
      weekBosses[0] ||
      null;
    if (activeBoss) selectedBossIdOrKey = activeBoss.id;

    const pendingSuggestionsForBoss = activeBoss
      ? (deckSuggestions || []).filter(
          (s) => s.boss_id === activeBoss.id && s.status === "pending"
        )
      : [];

    const showPhaseVideos = Boolean(featureFlags?.enablePhaseVideos);
    const approvedVideosForBoss =
      showPhaseVideos && activeBoss
        ? (bossVideoLinks || [])
            .filter((vl) => vl.boss_id === activeBoss.id)
            .sort((a, b) => a.priority - b.priority)
            .map((vl) => videoMap.get(vl.video_id))
            .filter((v) => Boolean(v) && v.status === "approved")
        : [];
    const pendingVideosForBoss =
      showPhaseVideos && activeBoss
        ? (bossVideos || []).filter(
            (v) => v.boss_id === activeBoss.id && v.status === "pending"
          )
        : [];

    // Filtros espelhados dos Decks: Todos + cada deck com vídeo aprovado nesta fase
    const videoDeckFilterOptions = [];
    const seenVideoDeckIds = new Set();
    approvedVideosForBoss.forEach((v) => {
      if (v.deck_id && !seenVideoDeckIds.has(v.deck_id) && deckMap.has(v.deck_id)) {
        seenVideoDeckIds.add(v.deck_id);
        videoDeckFilterOptions.push({ id: v.deck_id, label: deckMap.get(v.deck_id).name });
      }
    });
    if (
      selectedVideoFilter !== "all" &&
      !videoDeckFilterOptions.some((o) => o.id === selectedVideoFilter)
    ) {
      selectedVideoFilter = "all";
    }
    const filteredVideosForBoss =
      selectedVideoFilter === "all"
        ? approvedVideosForBoss
        : approvedVideosForBoss.filter((v) => v.deck_id === selectedVideoFilter);

    const linkedDecks = activeBoss
      ? bossDecks
          .filter((bd) => bd.boss_id === activeBoss.id)
          .sort((a, b) => a.priority - b.priority)
          .map((bd) => ({ ...bd, deck: deckMap.get(bd.deck_id) }))
          .filter((item) => Boolean(item.deck))
      : [];

    const filteredDecks =
      selectedTier === "all"
        ? linkedDecks
        : linkedDecks.filter((item) => item.deck.tier === selectedTier);

    const bossVotes = activeBoss
      ? deckVotes.filter((v) => v.boss_id === activeBoss.id)
      : [];
    const totalVotes = bossVotes.length;
    const myVote = currentUser
      ? bossVotes.find((v) => v.player_id === currentUser.id)
      : null;

    const showClubVotes = Boolean(featureFlags?.enablePlayerAuth);
    const userCanVote = showClubVotes && !userIsAdmin && canVoteInWeek(currentUser, week);
    const activeMeta = activeBoss ? bossMeta(activeBoss.boss_key) : null;

    container.innerHTML = `
      <section class="page-section">
        <div class="page-header">
          <div>
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem; margin-bottom:0.25rem;">
              <span class="badge ${weekStatusBadgeClass(weekStatus)}">${weekStatusLabel(
      weekStatus
    )}</span>
              ${
                weekStatus === "active"
                  ? `<span class="countdown-box" id="race-week-countdown" style="padding:0.2rem 0.55rem; font-size:0.75rem;">${icon(
                      "clock",
                      13
                    )} <span>${formatCountdown(week.end_at)}</span></span>`
                  : ""
              }
            </div>
            <h1 class="page-title">Corrida do Clube</h1>
          </div>

          ${
            weeks.length > 1
              ? `
            <div style="min-width:200px;">
              <label for="race-week-select" class="sr-only">Semana</label>
              <select id="race-week-select" class="select">
                ${weeks
                  .map(
                    (w) => `
                  <option value="${escapeHtml(w.id)}" ${w.id === week.id ? "selected" : ""}>
                    ${escapeHtml(w.label)}
                  </option>
                `
                  )
                  .join("")}
              </select>
            </div>
          `
              : ""
          }
        </div>

        <!-- 3 Abas de Chefe (Fase 1, Fase 2, Fase 3) -->
        <div class="tabs" role="tablist" aria-label="Chefes da semana">
          ${weekBosses
            .map((b) => {
              const m = bossMeta(b.boss_key);
              const isSelected = activeBoss && b.id === activeBoss.id;
              return `
              <button
                type="button"
                role="tab"
                aria-selected="${isSelected ? "true" : "false"}"
                class="tab-btn ${isSelected ? "is-active" : ""}"
                data-boss-tab="${escapeHtml(b.id)}"
              >
                <span class="badge badge-neutral mono" style="font-size:0.68rem;">F${b.order}</span>
                <span aria-hidden="true">${m.emblem}</span>
                <span>${escapeHtml(m.name)}</span>
              </button>
            `;
            })
            .join("")}
        </div>

        ${
          activeBoss
            ? `
          <div class="card card-hero">
            <div class="card-header" style="margin-bottom:0.65rem;">
              <div>
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem; margin-bottom:0.3rem;">
                  <span class="badge badge-neutral">Fase ${activeBoss.order}</span>
                  <span class="badge badge-fire">Modificador da Semana</span>
                </div>
                <h2 style="font-size:1.28rem;">${activeMeta.emblem} ${escapeHtml(
                activeMeta.name
              )} — ${escapeHtml(activeBoss.modifier_name)}</h2>
              </div>
              <div class="btn-group">
                ${
                  showPhaseVideos
                    ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-upload-video-hero">
                        ${icon("upload", 14)} Enviar Vídeo
                      </button>`
                    : ""
                }
                ${
                  userIsAdmin
                    ? `<a href="#/admin" class="btn btn-secondary btn-sm">Gerenciar no Admin</a>`
                    : `
                  <button type="button" class="btn btn-primary btn-sm" id="btn-suggest-deck-hero">
                    ${icon("plus", 14)} Sugerir Deck
                  </button>
                  ${
                    featureFlags?.enableScores
                      ? `<a href="#/player" class="btn btn-secondary btn-sm">Enviar pontuação</a>`
                      : ""
                  }
                `
                }
              </div>
            </div>

            <div class="modifier-box" style="margin-bottom:0.8rem;">
              <strong>Regra:</strong> ${escapeHtml(activeBoss.modifier_text)}
            </div>

            <div style="font-size:0.86rem;">
              <strong>Como vencer:</strong>
              <span class="card-muted">${escapeHtml(
                activeBoss.how_to_win || "Sem guia cadastrado."
              )}</span>
            </div>

            <hr class="divider" style="margin:0.85rem 0 0.65rem;" />
            <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
              <span class="badge badge-neutral">Quebre o escudo do chefe</span>
              <span class="badge badge-neutral">Proteja a vida do Capitão</span>
              <span class="badge badge-neutral">Truque da onda 9</span>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Decks Recomendados (${filteredDecks.length})</h3>
                <p class="card-muted">
                  3 custo 3 · 3 custo 5 · 3 custo 8
                  ${showClubVotes && totalVotes > 0 ? ` · ${totalVotes} voto${totalVotes === 1 ? "" : "s"}` : ""}
                  ${
                    pendingSuggestionsForBoss.length > 0
                      ? ` · ${pendingSuggestionsForBoss.length} sugestão${
                          pendingSuggestionsForBoss.length === 1 ? "" : "ões"
                        } em análise`
                      : ""
                  }
                </p>
              </div>

              ${
                linkedDecks.length > 0
                  ? `
                <div class="tabs" role="tablist" aria-label="Filtrar por categoria">
                  ${[
                    { id: "all", label: "Todos" },
                    { id: "iniciante", label: "Iniciante" },
                    { id: "intermediario", label: "Intermediário" },
                    { id: "avancado", label: "Avançado" },
                  ]
                    .map(
                      (t) => `
                    <button
                      type="button"
                      class="tab-btn ${selectedTier === t.id ? "is-active" : ""}"
                      data-tier-filter="${t.id}"
                    >${t.label}</button>
                  `
                    )
                    .join("")}
                </div>
              `
                  : ""
              }
            </div>

            ${
              filteredDecks.length === 0
                ? `
              <div class="empty-state">
                <p>Nenhum deck montado para ${escapeHtml(activeMeta.name)} ainda.</p>
                ${
                  userIsAdmin
                    ? `<a href="#/admin" class="btn btn-primary btn-sm">${icon(
                        "plus",
                        14
                      )} Montar deck no Admin</a>`
                    : `<button type="button" class="btn btn-primary btn-sm" id="btn-suggest-deck-empty">${icon(
                        "plus",
                        14
                      )} Sugerir primeiro deck para este chefe</button>`
                }
              </div>
            `
                : `
              <div style="display:flex; flex-direction:column; gap:1rem;">
                ${filteredDecks
                  .map(({ deck, priority }) => {
                    const count = bossVotes.filter((v) => v.deck_id === deck.id).length;
                    const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                    const isMyVote = myVote && myVote.deck_id === deck.id;
                    const deckVideoCount = showPhaseVideos
                      ? approvedVideosForBoss.filter((v) => v.deck_id === deck.id).length
                      : 0;

                    return `
                    <article class="deck-card ${isMyVote ? "is-voted" : ""}">
                      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:0.6rem;">
                        <div>
                          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem; margin-bottom:0.2rem;">
                            <span class="mono" style="font-size:0.72rem; font-weight:700; color:var(--brand-fire-bright);">#${priority}</span>
                            <span class="badge ${tierBadgeClass(deck.tier)}">${tierLabel(
                      deck.tier
                    )}</span>
                            <span class="badge ${difficultyBadgeClass(
                              deck.difficulty
                            )}">${difficultyLabel(deck.difficulty)}</span>
                            ${
                              deckVideoCount > 0
                                ? `<button type="button" class="badge badge-info" style="cursor:pointer; border:none;" data-jump-deck-videos="${escapeHtml(
                                    deck.id
                                  )}" title="Ver vídeos deste deck">🎬 ${deckVideoCount} vídeo${
                                    deckVideoCount === 1 ? "" : "s"
                                  }</button>`
                                : ""
                            }
                          </div>
                          <h4 style="font-size:1.05rem;">${escapeHtml(deck.name)}</h4>
                        </div>

                        ${
                          userCanVote
                            ? `
                          <button
                            type="button"
                            class="btn btn-sm ${isMyVote ? "btn-green" : "btn-secondary"}"
                            data-vote-deck="${escapeHtml(deck.id)}"
                          >
                            ${
                              isMyVote
                                ? `${icon("check", 14)} Seu voto`
                                : myVote
                                ? "Trocar voto"
                                : "Votar que usei"
                            }
                          </button>
                        `
                            : ""
                        }
                      </div>

                      ${renderDeckNineRow(deck, cardMap, captainMap)}

                      <p style="font-size:0.84rem;">
                        <strong>Estratégia:</strong>
                        <span class="card-muted">${escapeHtml(deck.strategy)}</span>
                      </p>
                      ${
                        deck.how_to_play
                          ? `<p style="font-size:0.84rem;"><strong>Como jogar:</strong> <span class="card-muted">${escapeHtml(
                              deck.how_to_play
                            )}</span></p>`
                          : ""
                      }

                      ${
                        deck.author || deck.source_note || showClubVotes
                          ? `
                        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.75rem;">
                          <span class="card-muted" style="font-size:0.76rem;">
                            ${deck.author ? `Por ${escapeHtml(deck.author)}` : ""}
                            ${deck.source_note ? ` · ${escapeHtml(deck.source_note)}` : ""}
                          </span>

                          ${
                            showClubVotes
                              ? `
                            <div style="min-width:180px; flex:0 1 220px;">
                              <div style="display:flex; justify-content:space-between; font-size:0.76rem; margin-bottom:0.2rem;">
                                <span class="card-muted">Uso no clube</span>
                                <strong class="mono">${pct}% (${count})</strong>
                              </div>
                              <div class="progress-track">
                                <div class="progress-fill" style="width:${pct}%;"></div>
                              </div>
                            </div>
                          `
                              : ""
                          }
                        </div>
                      `
                          : ""
                      }
                    </article>
                  `;
                  })
                  .join("")}
              </div>
            `
            }
          </div>

          ${
            showPhaseVideos
              ? `
            <div class="card" id="boss-videos-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Vídeos Recomendados (${filteredVideosForBoss.length})</h3>
                  <p class="card-muted">
                    ${
                      [
                        featureFlags?.enablePhaseVideosSupabase ? "Upload até 25 MB" : null,
                        featureFlags?.enablePhaseVideosYoutube ? "YouTube / Shorts" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Jogadas da fase"
                    }
                    ${
                      pendingVideosForBoss.length > 0
                        ? ` · ${pendingVideosForBoss.length} vídeo${
                            pendingVideosForBoss.length === 1 ? "" : "s"
                          } em análise`
                        : ""
                    }
                  </p>
                </div>

                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;">
                  ${
                    videoDeckFilterOptions.length > 0
                      ? `
                    <div class="tabs" role="tablist" aria-label="Filtrar vídeos por deck">
                      <button
                        type="button"
                        class="tab-btn ${selectedVideoFilter === "all" ? "is-active" : ""}"
                        data-video-filter="all"
                      >Todos</button>
                      ${videoDeckFilterOptions
                        .map(
                          (opt) => `
                        <button
                          type="button"
                          class="tab-btn ${selectedVideoFilter === opt.id ? "is-active" : ""}"
                          data-video-filter="${escapeHtml(opt.id)}"
                        >${escapeHtml(opt.label)}</button>
                      `
                        )
                        .join("")}
                    </div>
                  `
                      : ""
                  }
                  <button type="button" class="btn btn-primary btn-sm" id="btn-upload-video-section">
                    ${icon("upload", 14)} Enviar Vídeo
                  </button>
                </div>
              </div>

              ${
                filteredVideosForBoss.length === 0
                  ? `
                <div class="empty-state">
                  <p>Nenhum vídeo publicado para ${escapeHtml(activeMeta.name)} ainda.</p>
                  <button type="button" class="btn btn-primary btn-sm" id="btn-upload-video-empty">
                    ${icon("upload", 14)} Enviar primeiro vídeo desta fase
                  </button>
                </div>
              `
                  : `
                <div style="display:flex; flex-direction:column; gap:1rem;">
                  ${filteredVideosForBoss
                    .map((v, idx) => {
                      const usedDeck = v.deck_id ? deckMap.get(v.deck_id) : null;
                      const ytEmbed =
                        v.source_type === "youtube" ? parseYoutubeEmbedUrl(v.video_url) : null;
                      const safeUrl = sanitizeUrl(v.video_url);

                      return `
                      <article class="deck-card">
                        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:0.6rem;">
                          <div>
                            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.4rem; margin-bottom:0.2rem;">
                              <span class="mono" style="font-size:0.72rem; font-weight:700; color:var(--brand-fire-bright);">#${
                                idx + 1
                              }</span>
                              ${
                                usedDeck
                                  ? `<span class="badge badge-neutral">Deck: ${escapeHtml(
                                      usedDeck.name
                                    )}</span>`
                                  : ""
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
                            <h4 style="font-size:1.05rem;">${escapeHtml(v.title)}</h4>
                          </div>

                          <div class="btn-group">
                            ${
                              v.source_type === "upload" && safeUrl
                                ? `<a href="${escapeHtml(
                                    safeUrl
                                  )}" download class="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer">${icon(
                                    "download",
                                    13
                                  )} Baixar vídeo</a>`
                                : safeUrl
                                ? `<a href="${escapeHtml(
                                    safeUrl
                                  )}" class="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer">${icon(
                                    "link",
                                    13
                                  )} Abrir no YouTube</a>`
                                : ""
                            }
                            ${
                              userIsAdmin
                                ? `<button type="button" class="btn btn-danger btn-sm" data-del-video="${escapeHtml(
                                    v.id
                                  )}">Excluir</button>`
                                : ""
                            }
                          </div>
                        </div>

                        <div class="video-player-stage">
                          ${
                            ytEmbed
                              ? `<iframe
                                  src="${escapeHtml(ytEmbed)}"
                                  title="${escapeHtml(v.title)}"
                                  loading="lazy"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowfullscreen
                                ></iframe>`
                              : safeUrl
                              ? `<video controls preload="metadata" playsinline src="${escapeHtml(
                                  safeUrl
                                )}"></video>`
                              : `<div class="empty-state" style="padding:1rem;">Vídeo indisponível.</div>`
                          }
                        </div>

                        ${
                          v.notes
                            ? `<p style="font-size:0.84rem;"><strong>Observações:</strong> <span class="card-muted">${escapeHtml(
                                v.notes
                              )}</span></p>`
                            : ""
                        }

                        ${
                          v.author
                            ? `<span class="card-muted" style="font-size:0.76rem;">Por ${escapeHtml(
                                v.author
                              )}</span>`
                            : ""
                        }
                      </article>
                    `;
                    })
                    .join("")}
                </div>
              `
              }
            </div>
          `
              : ""
          }
        `
            : ""
        }
      </section>
    `;

    container.querySelector("#race-week-select")?.addEventListener("change", (e) => {
      selectedWeekId = e.target.value;
      renderView();
    });

    container.querySelectorAll("[data-boss-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedBossIdOrKey = btn.dataset.bossTab;
        renderView();
      });
    });

    function triggerSuggestDeck() {
      if (!activeBoss) return;
      openDeckBuilderModal({
        mode: "suggestion",
        cardCatalog,
        captains,
        weekBosses,
        defaultBossId: activeBoss.id,
        defaultAuthor: currentUser?.nickname || "",
        onSubmit: async (payload) => {
          await repository.submitDeckSuggestion(payload);
          showToast(
            "Sugestão de deck enviada! Assim que o Admin aprovar, aparecerá nos decks recomendados.",
            "success",
            4500
          );
          await refreshApp();
        },
      });
    }

    container.querySelector("#btn-suggest-deck-hero")?.addEventListener("click", triggerSuggestDeck);
    container.querySelector("#btn-suggest-deck-empty")?.addEventListener("click", triggerSuggestDeck);

    function triggerUploadVideo() {
      if (!activeBoss) return;
      openVideoUploadModal({
        weekBosses,
        bossDecks,
        decks,
        defaultBossId: activeBoss.id,
        defaultAuthor: currentUser?.nickname || "",
        allowSupabaseUpload: Boolean(featureFlags?.enablePhaseVideosSupabase),
        allowYoutubeLink: Boolean(featureFlags?.enablePhaseVideosYoutube),
        onSubmitted: async () => {
          await refreshApp();
        },
      });
    }

    container.querySelector("#btn-upload-video-hero")?.addEventListener("click", triggerUploadVideo);
    container.querySelector("#btn-upload-video-section")?.addEventListener("click", triggerUploadVideo);
    container.querySelector("#btn-upload-video-empty")?.addEventListener("click", triggerUploadVideo);

    container.querySelectorAll("[data-del-video]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm("Excluir este vídeo permanentemente?")) return;
        try {
          await repository.deleteBossVideo(btn.dataset.delVideo);
          showToast("Vídeo removido.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao remover vídeo.", "error");
        }
      });
    });

    container.querySelectorAll("[data-tier-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedTier = btn.dataset.tierFilter;
        renderView();
      });
    });

    container.querySelectorAll("[data-video-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedVideoFilter = btn.dataset.videoFilter;
        renderView();
      });
    });

    container.querySelectorAll("[data-jump-deck-videos]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedVideoFilter = btn.dataset.jumpDeckVideos;
        renderView();
        document.getElementById("boss-videos-card")?.scrollIntoView({ behavior: "smooth" });
      });
    });

    container.querySelectorAll("[data-vote-deck]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!currentUser || !activeBoss) return;
        await repository.castVote({
          player_id: currentUser.id,
          boss_id: activeBoss.id,
          deck_id: btn.dataset.voteDeck,
        });
        showToast("Voto salvo.", "success");
        await refreshApp();
      });
    });

    if (weekStatus === "active") {
      timerId = setInterval(() => {
        const span = document.querySelector("#race-week-countdown span");
        if (span) span.textContent = formatCountdown(week.end_at);
      }, 1000);
    }
  }

  renderView();

  return () => {
    clearTimer();
  };
}
