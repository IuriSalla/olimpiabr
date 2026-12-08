/**
 * Página 3 — Painel de Fases da Guerra & Decks Recomendados (clean UX).
 */

import { repository } from "../data/repository.js";
import {
  difficultyBadgeClass,
  difficultyLabel,
  escapeHtml,
  formatCountdown,
  formatDateTime,
  formatShortDate,
  getPhaseStatus,
  warStatusLabel,
} from "../utils/sanitize.js";
import { canVoteInPhase } from "../utils/permissions.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

export async function renderPhasesPage(container, { currentUser, refreshApp }) {
  const ctx = await repository.getDashboardContext();
  const { wars, phases, decks, phaseDecks, deckVotes, currentWar, activePhase } = ctx;

  if (wars.length === 0) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state">
          <h2>Nenhuma guerra cadastrada</h2>
          <p class="card-muted">Crie uma guerra no painel Admin para começar.</p>
        </div>
      </section>
    `;
    return;
  }

  let selectedWarId = currentWar ? currentWar.id : wars[0].id;
  let selectedPhaseId = activePhase ? activePhase.id : null;
  let countdownInterval = null;

  const deckMap = new Map(decks.map((d) => [d.id, d]));

  function clearCountdown() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function renderView() {
    clearCountdown();

    const warPhases = phases
      .filter((ph) => ph.war_id === selectedWarId)
      .sort((a, b) => a.order - b.order);

    if (!selectedPhaseId || !warPhases.some((ph) => ph.id === selectedPhaseId)) {
      const live = warPhases.find((ph) => getPhaseStatus(ph) === "active");
      const next = warPhases.find((ph) => getPhaseStatus(ph) === "upcoming");
      selectedPhaseId = (live || next || warPhases[0])?.id || null;
    }

    const currentPhase = warPhases.find((ph) => ph.id === selectedPhaseId) || null;
    const currentStatus = currentPhase ? getPhaseStatus(currentPhase) : null;

    const linked = currentPhase
      ? phaseDecks
          .filter((pd) => pd.phase_id === currentPhase.id)
          .sort((a, b) => a.priority - b.priority)
          .map((pd) => ({ ...pd, deck: deckMap.get(pd.deck_id) }))
          .filter((item) => Boolean(item.deck))
      : [];

    const phaseVotes = currentPhase
      ? deckVotes.filter((v) => v.phase_id === currentPhase.id)
      : [];
    const totalVotes = phaseVotes.length;
    const userVote = currentUser
      ? phaseVotes.find((v) => v.player_id === currentUser.id)
      : null;

    const userCanVote = canVoteInPhase(currentUser, currentPhase);

    container.innerHTML = `
      <section class="page-section">
        <div class="page-header">
          <div>
            <h1 class="page-title">Fases & Decks</h1>
            <p class="page-subtitle">Cronograma da guerra, decks recomendados e taxa de uso do clã.</p>
          </div>
          <div style="min-width:230px;">
            <label for="war-selector" class="sr-only">Selecionar guerra</label>
            <select id="war-selector" class="select">
              ${wars
                .map(
                  (w) => `
                <option value="${escapeHtml(w.id)}" ${w.id === selectedWarId ? "selected" : ""}>
                  ${escapeHtml(w.name)} (${warStatusLabel(w.status)})
                </option>
              `
                )
                .join("")}
            </select>
          </div>
        </div>

        ${
          warPhases.length === 0
            ? `<div class="card empty-state">Esta guerra ainda não possui fases.</div>`
            : `
          <div class="phase-pills" role="tablist" aria-label="Fases da guerra">
            ${warPhases
              .map((ph) => {
                const st = getPhaseStatus(ph);
                const isSelected = ph.id === selectedPhaseId;
                const badge =
                  st === "active"
                    ? `<span class="badge badge-fire">Ativa</span>`
                    : st === "upcoming"
                    ? `<span class="badge badge-info">Próxima</span>`
                    : `<span class="badge badge-neutral">Encerrada</span>`;
                return `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${isSelected ? "true" : "false"}"
                  class="phase-pill ${isSelected ? "is-selected" : ""} ${
                  st === "active" ? "is-live" : ""
                }"
                  data-phase-id="${escapeHtml(ph.id)}"
                >
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem;">
                    <span class="mono" style="font-size:0.72rem; color:var(--text-muted);">FASE ${
                      ph.order
                    }</span>
                    ${badge}
                  </div>
                  <strong style="font-size:0.9rem; color:var(--text-primary);">${escapeHtml(
                    ph.name.replace(/^Fase \d+\s*[—-]\s*/i, "")
                  )}</strong>
                  <span class="mono" style="font-size:0.74rem; color:var(--text-muted);">
                    ${formatShortDate(ph.start_at)} – ${formatShortDate(ph.end_at)}
                  </span>
                </button>
              `;
              })
              .join("")}
          </div>
        `
        }

        ${
          currentPhase
            ? `
          <div class="card ${currentStatus === "active" ? "card-hero" : ""}">
            <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:0.85rem;">
              <div style="max-width:680px;">
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem; margin-bottom:0.35rem;">
                  <span class="badge ${
                    currentStatus === "active"
                      ? "badge-fire"
                      : currentStatus === "upcoming"
                      ? "badge-info"
                      : "badge-neutral"
                  }">
                    ${
                      currentStatus === "active"
                        ? "Fase ativa"
                        : currentStatus === "upcoming"
                        ? "Próxima fase"
                        : "Encerrada"
                    }
                  </span>
                  <span class="card-muted mono" style="font-size:0.78rem;">
                    ${formatDateTime(currentPhase.start_at)} → ${formatDateTime(
                currentPhase.end_at
              )}
                  </span>
                </div>
                <h2 style="font-size:1.25rem; margin-bottom:0.35rem;">${escapeHtml(
                  currentPhase.name
                )}</h2>
                <p class="card-muted">${escapeHtml(
                  currentPhase.objective || "Sem objetivo informado."
                )}</p>
              </div>

              ${
                currentStatus === "active" || currentStatus === "upcoming"
                  ? `
                <div class="countdown-box" id="phase-detail-countdown">
                  ${icon("clock", 14)}
                  <span>${formatCountdown(
                    currentStatus === "active" ? currentPhase.end_at : currentPhase.start_at
                  )}</span>
                </div>
              `
                  : ""
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Decks Recomendados</h3>
                <p class="card-muted">${totalVotes} voto${
              totalVotes === 1 ? "" : "s"
            } registrado${totalVotes === 1 ? "" : "s"} nesta fase</p>
              </div>
              <span class="badge ${currentStatus === "active" ? "badge-green" : "badge-neutral"}">
                ${currentStatus === "active" ? "Votação aberta" : "Votação fechada"}
              </span>
            </div>

            ${
              linked.length === 0
                ? `<div class="empty-state">Nenhum deck vinculado a esta fase ainda.</div>`
                : `
              <div class="grid-2">
                ${linked
                  .map(({ deck, priority }) => {
                    const count = phaseVotes.filter((v) => v.deck_id === deck.id).length;
                    const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                    const isMyVote = userVote && userVote.deck_id === deck.id;
                    return `
                    <article class="deck-card ${isMyVote ? "is-voted" : ""}">
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
                        <div>
                          <span class="mono" style="font-size:0.72rem; color:var(--brand-fire-bright); font-weight:700;">
                            #${priority} RECOMENDADO
                          </span>
                          <h4 style="font-size:1rem; margin-top:0.15rem;">${escapeHtml(
                            deck.name
                          )}</h4>
                        </div>
                        <span class="badge ${difficultyBadgeClass(
                          deck.difficulty
                        )}">${difficultyLabel(deck.difficulty)}</span>
                      </div>

                      <div class="plant-chips" aria-label="Cartas do deck">
                        ${deck.cards
                          .map((c) => `<span class="plant-chip">${escapeHtml(c)}</span>`)
                          .join("")}
                      </div>

                      <p style="font-size:0.84rem; color:var(--text-primary);">${escapeHtml(
                        deck.strategy
                      )}</p>
                      ${
                        deck.notes
                          ? `<p class="card-muted" style="font-size:0.8rem;">${escapeHtml(
                              deck.notes
                            )}</p>`
                          : ""
                      }

                      <div style="margin-top:auto; padding-top:0.45rem; display:flex; flex-direction:column; gap:0.45rem;">
                        <div style="display:flex; justify-content:space-between; font-size:0.78rem;">
                          <span class="card-muted">Uso no clã</span>
                          <strong class="mono">${pct}% (${count})</strong>
                        </div>
                        <div class="progress-track">
                          <div class="progress-fill" style="width:${pct}%;"></div>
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
                                ? `${icon("check", 14)} Seu voto atual`
                                : userVote
                                ? "Trocar voto para este deck"
                                : "Votar neste deck"
                            }
                          </button>
                        `
                            : isMyVote
                            ? `<span class="badge badge-green" style="align-self:flex-start;">${icon(
                                "check",
                                12
                              )} Seu voto</span>`
                            : ""
                        }
                      </div>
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
      </section>
    `;

    container.querySelector("#war-selector")?.addEventListener("change", (e) => {
      selectedWarId = e.target.value;
      selectedPhaseId = null;
      renderView();
    });

    container.querySelectorAll("[data-phase-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedPhaseId = btn.dataset.phaseId;
        renderView();
      });
    });

    container.querySelectorAll("[data-vote-deck]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!currentUser || !currentPhase) return;
        try {
          await repository.castVote({
            player_id: currentUser.id,
            phase_id: currentPhase.id,
            deck_id: btn.dataset.voteDeck,
          });
          showToast("Voto de deck atualizado.", "success");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao registrar voto.", "error");
        }
      });
    });

    if (currentPhase && (currentStatus === "active" || currentStatus === "upcoming")) {
      const targetIso =
        currentStatus === "active" ? currentPhase.end_at : currentPhase.start_at;
      countdownInterval = setInterval(() => {
        const span = document.querySelector("#phase-detail-countdown span");
        if (span) span.textContent = formatCountdown(targetIso);
      }, 1000);
    }
  }

  renderView();

  return () => {
    clearCountdown();
  };
}
