/**
 * Página 6 — Painel do Jogador (Corrida do Clube).
 * - Enviar pontuação por chefe (aceita "47" ou "47000" -> 47K, deck usado, nota de HP, URL print).
 * - Votar no deck usado por chefe (1 voto por chefe, editável enquanto a semana estiver ativa).
 * - Histórico próprio em abas (Pontuações | Votos).
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatCountdown,
  formatDateTime,
  formatPointsK,
  getWeekStatus,
  parsePointsK,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
  tierBadgeClass,
  tierLabel,
} from "../utils/sanitize.js";
import { canSubmitOwnScore, canVoteInWeek } from "../utils/permissions.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedHistoryTab = "scores";
let rememberedVoteBossKey = "capn_beetlejuice";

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
    currentWeek,
    currentWeekBosses,
    decks,
    bossDecks,
    scoreEntries,
    deckVotes,
    bosses,
    weeks,
    minWeekPointsK,
    playerStats,
  } = ctx;

  const myStats = playerStats.find((p) => p.id === currentUser.id) || currentUser;
  const bossMap = new Map(bosses.map((b) => [b.id, b]));
  const weekMap = new Map(weeks.map((w) => [w.id, w]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  const myScores = scoreEntries.filter((s) => s.player_id === currentUser.id);
  const myVotes = deckVotes
    .filter((v) => v.player_id === currentUser.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const weekStatus = getWeekStatus(currentWeek);
  const canSubmit = canSubmitOwnScore(currentUser, currentUser.id) && Boolean(currentWeek);
  const canVote = canVoteInWeek(currentUser, currentWeek);

  const selectedVoteBoss =
    currentWeekBosses.find((b) => b.boss_key === rememberedVoteBossKey) ||
    currentWeekBosses[0] ||
    null;

  const voteBossDecks = selectedVoteBoss
    ? bossDecks
        .filter((bd) => bd.boss_id === selectedVoteBoss.id)
        .sort((a, b) => a.priority - b.priority)
        .map((bd) => deckMap.get(bd.deck_id))
        .filter(Boolean)
    : [];
  const voteOptions = voteBossDecks.length ? voteBossDecks : decks;

  const myCurrentVote = selectedVoteBoss
    ? deckVotes.find((v) => v.player_id === currentUser.id && v.boss_id === selectedVoteBoss.id)
    : null;

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem; margin-bottom:0.25rem;">
            <span class="badge ${roleBadgeClass(currentUser.role)}">${roleLabel(
    currentUser.role
  )}</span>
            <span class="badge badge-neutral mono">Power ${currentUser.account_power_pct}%</span>
            ${
              !currentUser.active
                ? `<span class="badge badge-neutral">Inativo</span>`
                : myStats.belowGoal
                ? `<span class="badge badge-danger">${formatPointsK(
                    myStats.currentWeekTotalK
                  )} / ${formatPointsK(minWeekPointsK)}</span>`
                : `<span class="badge badge-green">Na meta · ${formatPointsK(
                    myStats.currentWeekTotalK
                  )}</span>`
            }
          </div>
          <h1 class="page-title">${escapeHtml(currentUser.nickname)}</h1>
        </div>

        <a href="#/players/${encodeURIComponent(currentUser.id)}" class="btn btn-secondary btn-sm">
          ${icon("chart", 14)} Minha evolução
        </a>
      </div>

      ${
        !currentUser.active
          ? `<div class="alert alert-warning" role="alert">Sua conta está inativa. Peça a um Admin para reativá-la antes de lançar pontos ou votar.</div>`
          : ""
      }

      <div class="grid-2">
        <!-- Formulário de Pontuação por Chefe -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Enviar Pontuação</h2>
            <span class="badge badge-warning">Aprovação pendente</span>
          </div>

          ${
            !currentWeek || currentWeekBosses.length === 0
              ? `<div class="empty-state">Nenhuma semana ativa da Corrida no momento.</div>`
              : `
            <form id="player-score-form" class="form-grid" novalidate>
              <div class="field">
                <label for="score-boss">Chefe (${escapeHtml(currentWeek.label)})</label>
                <select id="score-boss" name="boss_id" class="select" ${
                  !canSubmit ? "disabled" : ""
                } required>
                  ${currentWeekBosses
                    .map((b) => {
                      const m = bossMeta(b.boss_key);
                      return `<option value="${escapeHtml(b.id)}">${m.emblem} ${escapeHtml(
                        m.name
                      )} — ${escapeHtml(b.modifier_name)}</option>`;
                    })
                    .join("")}
                </select>
                <span id="score-boss-hint" class="field-hint"></span>
              </div>

              <div class="form-grid cols-2">
                <div class="field">
                  <label for="score-points-k">Pontuação (em K ou valor cheio) *</label>
                  <input
                    id="score-points-k"
                    name="points_k"
                    type="text"
                    inputmode="decimal"
                    required
                    class="input mono"
                    placeholder="Ex.: 62 ou 62000"
                    ${!canSubmit ? "disabled" : ""}
                  />
                  <span id="score-points-preview" class="field-hint">Aceita "47", "47,5" ou "47000" (= 47K).</span>
                </div>

                <div class="field">
                  <label for="score-deck">Deck utilizado</label>
                  <select id="score-deck" name="deck_id" class="select" ${
                    !canSubmit ? "disabled" : ""
                  }>
                    <option value="">Outro / não listado</option>
                    ${decks
                      .map(
                        (d) =>
                          `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${tierLabel(
                            d.tier
                          )})</option>`
                      )
                      .join("")}
                  </select>
                </div>
              </div>

              <div class="form-grid cols-2">
                <div class="field">
                  <label for="score-hp-note">Vida perdida do Capitão (opcional)</label>
                  <input
                    id="score-hp-note"
                    name="hp_lost_note"
                    type="text"
                    maxlength="100"
                    class="input"
                    placeholder="Ex.: 0 HP perdido / truque onda 9"
                    ${!canSubmit ? "disabled" : ""}
                  />
                </div>

                <div class="field">
                  <label for="score-proof">URL do print (opcional)</label>
                  <input
                    id="score-proof"
                    name="screenshot_url"
                    type="url"
                    class="input"
                    placeholder="https://..."
                    ${!canSubmit ? "disabled" : ""}
                  />
                </div>
              </div>

              <div class="field">
                <label for="score-note">Observação (opcional)</label>
                <input
                  id="score-note"
                  name="note"
                  type="text"
                  maxlength="180"
                  class="input"
                  placeholder="Ex.: Fated Gift veio ATK + economia na rodada 4"
                  ${!canSubmit ? "disabled" : ""}
                />
              </div>

              <button type="submit" class="btn btn-primary" ${!canSubmit ? "disabled" : ""}>
                Enviar pontuação para aprovação
              </button>
            </form>
          `
          }
        </div>

        <!-- Votação de Deck por Chefe -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Votar no Deck Usado</h2>
              <p class="card-muted">1 voto por chefe · editável enquanto a semana estiver ativa</p>
            </div>
            ${
              currentWeek && weekStatus === "active"
                ? `<span class="countdown-box" id="player-week-countdown" style="font-size:0.75rem;">${icon(
                    "clock",
                    13
                  )} <span>${formatCountdown(currentWeek.end_at)}</span></span>`
                : ""
            }
          </div>

          ${
            !selectedVoteBoss
              ? `<div class="empty-state">Sem chefes ativos no momento.</div>`
              : `
            <div class="tabs" role="tablist" style="margin-bottom:0.85rem;">
              ${currentWeekBosses
                .map((b) => {
                  const m = bossMeta(b.boss_key);
                  const active = b.id === selectedVoteBoss.id;
                  const hasVoted = deckVotes.some(
                    (v) => v.player_id === currentUser.id && v.boss_id === b.id
                  );
                  return `
                  <button type="button" class="tab-btn ${
                    active ? "is-active" : ""
                  }" data-vote-boss-tab="${escapeHtml(b.boss_key)}">
                    <span>${m.shortName}</span>
                    ${hasVoted ? `<span style="color:var(--brand-green-bright);">✓</span>` : ""}
                  </button>
                `;
                })
                .join("")}
            </div>

            <div style="display:flex; flex-direction:column; gap:0.55rem;">
              ${voteOptions
                .map((d) => {
                  const isSelected = myCurrentVote && myCurrentVote.deck_id === d.id;
                  return `
                  <div class="deck-card ${isSelected ? "is-voted" : ""}" style="padding:0.8rem;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                      <div>
                        <strong style="font-size:0.9rem;">${escapeHtml(d.name)}</strong>
                        <div style="margin-top:0.2rem;">
                          <span class="badge ${tierBadgeClass(d.tier)}">${tierLabel(d.tier)}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        class="btn btn-sm ${isSelected ? "btn-green" : "btn-secondary"}"
                        data-cast-vote="${escapeHtml(d.id)}"
                        ${!canVote ? "disabled" : ""}
                      >
                        ${isSelected ? `${icon("check", 14)} Votado` : "Votar"}
                      </button>
                    </div>
                  </div>
                `;
                })
                .join("")}
            </div>
          `
          }
        </div>
      </div>

      <!-- Histórico próprio em abas -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Meu Histórico</h2>
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${
              rememberedHistoryTab === "scores" ? "is-active" : ""
            }" data-history-tab="scores">
              Pontuações <span class="badge badge-neutral">${myScores.length}</span>
            </button>
            <button type="button" class="tab-btn ${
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

  function renderHistory() {
    const mount = container.querySelector("#player-history-mount");
    if (!mount) return;

    if (rememberedHistoryTab === "scores") {
      if (!myScores.length) {
        mount.innerHTML = `<div class="empty-state">Nenhuma pontuação enviada ainda.</div>`;
        return;
      }
      mount.innerHTML = `
        <div class="table-wrap">
          <table class="data-table" style="min-width:540px;">
            <thead>
              <tr>
                <th>Semana / Chefe</th>
                <th>Pontos</th>
                <th>Deck</th>
                <th>Status</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              ${myScores
                .map((s) => {
                  const boss = bossMap.get(s.boss_id);
                  const week = boss ? weekMap.get(boss.week_id) : null;
                  const meta = boss ? bossMeta(boss.boss_key) : null;
                  const deck = s.deck_id ? deckMap.get(s.deck_id) : null;
                  const safeUrl = sanitizeUrl(s.screenshot_url);
                  return `
                  <tr>
                    <td>
                      <strong>${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"}</strong>
                      <div class="card-muted" style="font-size:0.75rem;">
                        ${escapeHtml(week ? week.label : "")}
                        ${s.hp_lost_note ? ` · ${escapeHtml(s.hp_lost_note)}` : ""}
                        ${
                          safeUrl
                            ? ` · <a href="${escapeHtml(
                                safeUrl
                              )}" target="_blank" rel="noopener noreferrer">Print</a>`
                            : ""
                        }
                      </div>
                    </td>
                    <td class="mono" style="font-weight:700;">${formatPointsK(s.points_k)}</td>
                    <td class="card-muted">${escapeHtml(deck ? deck.name : "—")}</td>
                    <td><span class="badge ${scoreStatusBadgeClass(s.status)}">${scoreStatusLabel(
                    s.status
                  )}</span></td>
                    <td class="mono card-muted" style="font-size:0.76rem;">${formatDateTime(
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

    if (!myVotes.length) {
      mount.innerHTML = `<div class="empty-state">Nenhum voto registrado ainda.</div>`;
      return;
    }

    mount.innerHTML = `
      <ul class="rank-list">
        ${myVotes
          .map((v) => {
            const boss = bossMap.get(v.boss_id);
            const week = boss ? weekMap.get(boss.week_id) : null;
            const meta = boss ? bossMeta(boss.boss_key) : null;
            const deck = deckMap.get(v.deck_id);
            return `
            <li class="rank-item">
              <div>
                <strong>${escapeHtml(deck ? deck.name : "Deck removido")}</strong>
                <div class="card-muted" style="font-size:0.78rem;">
                  ${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"} · ${escapeHtml(
              week ? week.label : ""
            )}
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

  renderHistory();

  // Preview instantâneo de pontos em K ("47000" -> "47K")
  const pointsInput = container.querySelector("#score-points-k");
  const pointsPreview = container.querySelector("#score-points-preview");
  pointsInput?.addEventListener("input", () => {
    const val = pointsInput.value.trim();
    if (!val) {
      pointsPreview.textContent = 'Aceita "47", "47,5" ou "47000" (= 47K).';
      return;
    }
    const parsed = parsePointsK(val);
    pointsPreview.textContent =
      parsed === null
        ? "Valor inválido — digite um número positivo."
        : `Será registrado como ${formatPointsK(parsed)}.`;
  });

  // Dica da melhor pontuação existente para o chefe selecionado
  const bossSelect = container.querySelector("#score-boss");
  const bossHint = container.querySelector("#score-boss-hint");
  function updateBossHint() {
    if (!bossSelect || !bossHint) return;
    const bid = bossSelect.value;
    const approved = myScores
      .filter((s) => s.boss_id === bid && s.status === "approved")
      .sort((a, b) => b.points_k - a.points_k)[0];
    const pending = myScores.find((s) => s.boss_id === bid && s.status === "pending");
    const parts = [];
    if (approved) parts.push(`Melhor aprovado: ${formatPointsK(approved.points_k)}`);
    if (pending) parts.push(`Pendente: ${formatPointsK(pending.points_k)}`);
    bossHint.textContent = parts.length ? parts.join(" · ") : "Sem pontuação enviada neste chefe.";
  }
  bossSelect?.addEventListener("change", updateBossHint);
  updateBossHint();

  container.querySelector("#player-score-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canSubmit) {
      showToast("Sua conta precisa estar ativa para enviar pontuações.", "error");
      return;
    }
    const f = e.currentTarget;
    const parsedK = parsePointsK(f.points_k.value);
    if (parsedK === null) {
      showToast('Pontuação inválida. Ex.: "62" ou "62000".', "error");
      f.points_k.focus();
      return;
    }

    const proofRaw = f.screenshot_url.value.trim();
    let safeProof = null;
    if (proofRaw) {
      safeProof = sanitizeUrl(proofRaw);
      if (!safeProof) {
        showToast("URL do print inválida. Use http:// ou https://.", "error");
        f.screenshot_url.focus();
        return;
      }
    }

    try {
      await repository.upsertScore({
        player_id: currentUser.id,
        boss_id: f.boss_id.value,
        points_k: parsedK,
        deck_id: f.deck_id.value || null,
        hp_lost_note: f.hp_lost_note.value,
        note: f.note.value,
        screenshot_url: safeProof,
      });
      showToast(`Pontuação ${formatPointsK(parsedK)} enviada para aprovação.`, "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Erro ao enviar pontuação.", "error");
    }
  });

  container.querySelectorAll("[data-vote-boss-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rememberedVoteBossKey = btn.dataset.voteBossTab;
      renderPlayerPanelPage(container, { currentUser, refreshApp });
    });
  });

  container.querySelectorAll("[data-cast-vote]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!canVote || !selectedVoteBoss) {
        showToast("A votação fica aberta apenas enquanto a semana estiver ativa.", "warning");
        return;
      }
      try {
        await repository.castVote({
          player_id: currentUser.id,
          boss_id: selectedVoteBoss.id,
          deck_id: btn.dataset.castVote,
        });
        showToast("Voto de deck salvo.", "success");
        await refreshApp();
      } catch (err) {
        showToast(err.message || "Erro ao salvar voto.", "error");
      }
    });
  });

  container.querySelectorAll("[data-history-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rememberedHistoryTab = btn.dataset.historyTab;
      container.querySelectorAll("[data-history-tab]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.historyTab === rememberedHistoryTab);
      });
      renderHistory();
    });
  });

  let timerId = null;
  if (currentWeek && weekStatus === "active") {
    timerId = setInterval(() => {
      const span = document.querySelector("#player-week-countdown span");
      if (span) span.textContent = formatCountdown(currentWeek.end_at);
    }, 1000);
  }

  return () => {
    if (timerId) clearInterval(timerId);
  };
}
