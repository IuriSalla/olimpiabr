/**
 * Página 5 — Painel do Jogador (layout enxuto com histórico em abas).
 */

import { repository } from "../data/repository.js";
import {
  difficultyBadgeClass,
  difficultyLabel,
  escapeHtml,
  formatCountdown,
  formatDateTime,
  formatNumber,
  getPhaseStatus,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
} from "../utils/sanitize.js";
import { canSubmitOwnScore, canVoteInPhase } from "../utils/permissions.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedHistoryTab = "scores";

export async function renderPlayerPanelPage(container, { currentUser, refreshApp }) {
  if (!currentUser) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state">
          <h2>Nenhum jogador selecionado</h2>
          <p class="card-muted">Escolha um perfil no topo da página.</p>
        </div>
      </section>
    `;
    return;
  }

  const ctx = await repository.getDashboardContext();
  const {
    currentWar,
    currentWarPhases,
    activePhase,
    decks,
    phaseDecks,
    scoreEntries,
    deckVotes,
    phases,
    wars,
    minPointsGoal,
    playerStats,
  } = ctx;

  const myStats = playerStats.find((p) => p.id === currentUser.id) || currentUser;
  const phaseMap = new Map(phases.map((p) => [p.id, p]));
  const warMap = new Map(wars.map((w) => [w.id, w]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  const myScores = scoreEntries.filter((s) => s.player_id === currentUser.id);
  const myVotes = deckVotes
    .filter((v) => v.player_id === currentUser.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const submitPhases = currentWarPhases.filter((ph) => getPhaseStatus(ph) !== "upcoming");
  const defaultPhaseId =
    (activePhase && getPhaseStatus(activePhase) === "active" ? activePhase.id : null) ||
    submitPhases[submitPhases.length - 1]?.id ||
    "";

  const livePhase = currentWarPhases.find((ph) => getPhaseStatus(ph) === "active") || null;
  const livePhaseDecks = livePhase
    ? phaseDecks
        .filter((pd) => pd.phase_id === livePhase.id)
        .sort((a, b) => a.priority - b.priority)
        .map((pd) => deckMap.get(pd.deck_id))
        .filter(Boolean)
    : [];
  const allVoteOptions = livePhaseDecks.length > 0 ? livePhaseDecks : decks;
  const myLiveVote = livePhase
    ? deckVotes.find((v) => v.player_id === currentUser.id && v.phase_id === livePhase.id)
    : null;

  const canSubmit = canSubmitOwnScore(currentUser, currentUser.id);
  const canVote = canVoteInPhase(currentUser, livePhase);

  const existingPending = myScores.find(
    (s) => s.phase_id === defaultPhaseId && s.status === "pending"
  );

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem; margin-bottom:0.3rem;">
            <span class="badge ${roleBadgeClass(currentUser.role)}">${roleLabel(
    currentUser.role
  )}</span>
            ${
              !currentUser.active
                ? `<span class="badge badge-neutral">Inativo</span>`
                : myStats.belowGoal
                ? `<span class="badge badge-danger">${formatNumber(
                    myStats.currentWarPoints
                  )} / ${formatNumber(minPointsGoal)} pts</span>`
                : `<span class="badge badge-green">Na meta · ${formatNumber(
                    myStats.currentWarPoints
                  )} pts</span>`
            }
          </div>
          <h1 class="page-title">${escapeHtml(currentUser.nickname)}</h1>
        </div>
        <a href="#/players/${encodeURIComponent(currentUser.id)}" class="btn btn-secondary btn-sm">
          ${icon("chart", 14)} Meu gráfico
        </a>
      </div>

      ${
        !currentUser.active
          ? `
        <div class="alert alert-warning" role="alert">
          <span>Sua conta está inativa. Solicite reativação a um Admin para lançar pontos ou votar.</span>
        </div>
      `
          : ""
      }

      <div class="grid-2">
        <!-- Formulário de pontuação -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Enviar Pontuação</h2>
            <span class="badge badge-warning">Aprovação pendente</span>
          </div>
          ${
            !currentWar || submitPhases.length === 0
              ? `<div class="empty-state">Nenhuma fase aberta para lançamento.</div>`
              : `
            <form id="player-score-form" class="form-grid" novalidate>
              <div class="field">
                <label for="score-phase">Fase</label>
                <select id="score-phase" name="phase_id" class="select" ${
                  !canSubmit ? "disabled" : ""
                } required>
                  ${submitPhases
                    .map((ph) => {
                      const st = getPhaseStatus(ph);
                      const tag = st === "active" ? " · Ativa" : "";
                      return `<option value="${escapeHtml(ph.id)}" ${
                        ph.id === defaultPhaseId ? "selected" : ""
                      }>${escapeHtml(ph.name)}${tag}</option>`;
                    })
                    .join("")}
                </select>
                <span id="score-phase-status-hint" class="field-hint"></span>
              </div>

              <div class="field">
                <label for="score-points">Pontuação na fase *</label>
                <input
                  id="score-points"
                  name="points"
                  type="number"
                  min="0"
                  max="999999"
                  step="1"
                  required
                  class="input mono"
                  placeholder="Ex.: 1150"
                  value="${existingPending ? escapeHtml(existingPending.points) : ""}"
                  ${!canSubmit ? "disabled" : ""}
                />
              </div>

              <div class="field">
                <label for="score-note">Observação (opcional)</label>
                <input
                  id="score-note"
                  name="note"
                  type="text"
                  maxlength="180"
                  class="input"
                  placeholder="Ex.: Partidas da manhã concluídas"
                  value="${existingPending ? escapeHtml(existingPending.note) : ""}"
                  ${!canSubmit ? "disabled" : ""}
                />
              </div>

              <div class="field">
                <label for="score-proof">URL do print (opcional)</label>
                <input
                  id="score-proof"
                  name="proof_url"
                  type="url"
                  class="input"
                  placeholder="https://..."
                  value="${existingPending?.proof_url ? escapeHtml(existingPending.proof_url) : ""}"
                  ${!canSubmit ? "disabled" : ""}
                />
              </div>

              <button type="submit" class="btn btn-primary" ${!canSubmit ? "disabled" : ""}>
                Enviar para aprovação
              </button>
            </form>
          `
          }
        </div>

        <!-- Votação de deck -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Deck Usado na Fase Ativa</h2>
              <p class="card-muted">${
                livePhase ? escapeHtml(livePhase.name) : "Sem fase ativa"
              }</p>
            </div>
            ${
              livePhase
                ? `<span class="countdown-box" id="player-panel-countdown" style="font-size:0.76rem;">${icon(
                    "clock",
                    13
                  )} <span>${formatCountdown(livePhase.end_at)}</span></span>`
                : ""
            }
          </div>

          ${
            !livePhase
              ? `<div class="empty-state">Votação liberada apenas durante fases ativas.</div>`
              : `
            <div style="display:flex; flex-direction:column; gap:0.6rem;">
              ${allVoteOptions
                .map((deck) => {
                  const selected = myLiveVote && myLiveVote.deck_id === deck.id;
                  return `
                  <div class="deck-card ${selected ? "is-voted" : ""}" style="padding:0.85rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                      <strong style="font-size:0.92rem;">${escapeHtml(deck.name)}</strong>
                      <span class="badge ${difficultyBadgeClass(
                        deck.difficulty
                      )}">${difficultyLabel(deck.difficulty)}</span>
                    </div>
                    <div class="plant-chips">
                      ${deck.cards
                        .map((c) => `<span class="plant-chip">${escapeHtml(c)}</span>`)
                        .join("")}
                    </div>
                    <button
                      type="button"
                      class="btn btn-sm ${selected ? "btn-green" : "btn-secondary"}"
                      data-cast-vote="${escapeHtml(deck.id)}"
                      ${!canVote ? "disabled" : ""}
                    >
                      ${
                        selected
                          ? `${icon("check", 14)} Seu voto atual`
                          : myLiveVote
                          ? "Trocar para este deck"
                          : "Votar neste deck"
                      }
                    </button>
                  </div>
                `;
                })
                .join("")}
            </div>
          `
          }
        </div>
      </div>

      <!-- Histórico unificado em abas (mais limpo no mobile) -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Meu Histórico</h2>
          <div class="tabs" role="tablist">
            <button type="button" role="tab" class="tab-btn ${
              rememberedHistoryTab === "scores" ? "is-active" : ""
            }" data-history-tab="scores">
              Pontuações <span class="badge badge-neutral">${myScores.length}</span>
            </button>
            <button type="button" role="tab" class="tab-btn ${
              rememberedHistoryTab === "votes" ? "is-active" : ""
            }" data-history-tab="votes">
              Votos <span class="badge badge-neutral">${myVotes.length}</span>
            </button>
          </div>
        </div>

        <div id="player-history-mount"></div>
      </div>
    </section>
  `;

  function renderHistoryTab() {
    const mount = container.querySelector("#player-history-mount");
    if (!mount) return;

    if (rememberedHistoryTab === "scores") {
      if (myScores.length === 0) {
        mount.innerHTML = `<div class="empty-state">Nenhuma pontuação enviada ainda.</div>`;
        return;
      }
      mount.innerHTML = `
        <div class="table-wrap">
          <table class="data-table" style="min-width:520px;">
            <thead>
              <tr>
                <th>Fase</th>
                <th>Pontos</th>
                <th>Status</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              ${myScores
                .map((s) => {
                  const ph = phaseMap.get(s.phase_id);
                  const safeProof = sanitizeUrl(s.proof_url);
                  return `
                  <tr>
                    <td>
                      <strong>${escapeHtml(ph ? ph.name : "Fase removida")}</strong>
                      ${
                        s.note || safeProof
                          ? `<div class="card-muted" style="font-size:0.76rem;">
                              ${escapeHtml(s.note || "")}
                              ${
                                safeProof
                                  ? ` · <a href="${escapeHtml(
                                      safeProof
                                    )}" target="_blank" rel="noopener noreferrer">Print</a>`
                                  : ""
                              }
                            </div>`
                          : ""
                      }
                    </td>
                    <td class="mono" style="font-weight:700;">${formatNumber(s.points)}</td>
                    <td><span class="badge ${scoreStatusBadgeClass(s.status)}">${scoreStatusLabel(
                    s.status
                  )}</span></td>
                    <td class="mono card-muted" style="font-size:0.78rem;">${formatDateTime(
                      s.created_at
                    )}</td>
                  </tr>
                `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (myVotes.length === 0) {
      mount.innerHTML = `<div class="empty-state">Nenhum voto registrado ainda.</div>`;
      return;
    }

    mount.innerHTML = `
      <ul class="rank-list">
        ${myVotes
          .map((v) => {
            const ph = phaseMap.get(v.phase_id);
            const w = ph ? warMap.get(ph.war_id) : null;
            const dk = deckMap.get(v.deck_id);
            return `
            <li class="rank-item">
              <div>
                <strong>${escapeHtml(dk ? dk.name : "Deck removido")}</strong>
                <div class="card-muted" style="font-size:0.78rem;">
                  ${escapeHtml(ph ? ph.name : "Fase removida")}${
              w ? ` · ${escapeHtml(w.name)}` : ""
            }
                </div>
              </div>
              <span class="mono card-muted" style="font-size:0.76rem;">${formatDateTime(
                v.created_at
              )}</span>
            </li>
          `;
          })
          .join("")}
      </ul>
    `;
  }

  renderHistoryTab();

  container.querySelectorAll("[data-history-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rememberedHistoryTab = btn.dataset.historyTab;
      container.querySelectorAll("[data-history-tab]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.historyTab === rememberedHistoryTab);
      });
      renderHistoryTab();
    });
  });

  const phaseSelect = container.querySelector("#score-phase");
  const hintEl = container.querySelector("#score-phase-status-hint");
  function updatePhaseHint() {
    if (!phaseSelect || !hintEl) return;
    const pid = phaseSelect.value;
    const approved = myScores.find((s) => s.phase_id === pid && s.status === "approved");
    const pending = myScores.find((s) => s.phase_id === pid && s.status === "pending");
    const parts = [];
    if (approved) parts.push(`Aprovado: ${formatNumber(approved.points)} pts`);
    if (pending) parts.push(`Pendente: ${formatNumber(pending.points)} pts`);
    hintEl.textContent = parts.length ? parts.join(" · ") : "Sem pontuação enviada nesta fase.";
  }
  phaseSelect?.addEventListener("change", updatePhaseHint);
  updatePhaseHint();

  container.querySelector("#player-score-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canSubmit) {
      showToast("Sua conta precisa estar ativa para enviar pontuações.", "error");
      return;
    }
    const form = e.currentTarget;
    const phaseId = form.phase_id.value;
    const pointsRaw = form.points.value;
    const note = form.note.value.trim();
    const proofRaw = form.proof_url.value.trim();

    if (pointsRaw === "" || Number.isNaN(Number(pointsRaw)) || Number(pointsRaw) < 0) {
      showToast("Digite uma pontuação válida (número inteiro ≥ 0).", "error");
      form.points.focus();
      return;
    }

    let safeProof = null;
    if (proofRaw) {
      safeProof = sanitizeUrl(proofRaw);
      if (!safeProof) {
        showToast("URL inválida. Use um endereço http:// ou https://.", "error");
        form.proof_url.focus();
        return;
      }
    }

    try {
      await repository.upsertScore({
        player_id: currentUser.id,
        phase_id: phaseId,
        points: Number(pointsRaw),
        note,
        proof_url: safeProof,
      });
      showToast("Pontuação enviada para aprovação.", "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Falha ao enviar pontuação.", "error");
    }
  });

  container.querySelectorAll("[data-cast-vote]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!canVote || !livePhase) {
        showToast("Votação disponível apenas durante fases ativas.", "warning");
        return;
      }
      try {
        await repository.castVote({
          player_id: currentUser.id,
          phase_id: livePhase.id,
          deck_id: btn.dataset.castVote,
        });
        showToast("Voto de deck salvo.", "success");
        await refreshApp();
      } catch (err) {
        showToast(err.message || "Erro ao salvar voto.", "error");
      }
    });
  });

  let timerId = null;
  if (livePhase) {
    timerId = setInterval(() => {
      const span = document.querySelector("#player-panel-countdown span");
      if (span) span.textContent = formatCountdown(livePhase.end_at);
    }, 1000);
  }

  return () => {
    if (timerId) clearInterval(timerId);
  };
}
