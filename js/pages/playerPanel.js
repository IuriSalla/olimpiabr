/**
 * Painel do Jogador — enxuto e direto ao ponto (mínimo de informação, máxima simplicidade):
 * 1) Enviar pontuação do chefe (valor em K + deck usado; observação/print recolhidos)
 * 2) Votar no deck usado no chefe (1 voto por chefe)
 * 3) Lista compacta dos próprios envios
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatDateTime,
  formatPointsK,
  getWeekStatus,
  parsePointsK,
  renderGoalBadgesHtml,
  renderThreeGoalBarsHtml,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
} from "../utils/sanitize.js";
import { canSubmitOwnScore, canVoteInWeek, isAdmin } from "../utils/permissions.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let selectedVoteBossKey = "capn_beetlejuice";

export async function renderPlayerPanelPage(container, { currentUser, refreshApp }) {
  if (!currentUser) return;

  if (isAdmin(currentUser)) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state" style="padding:2.5rem 1.25rem;">
          <div style="color:var(--brand-fire-bright);">${icon("shield", 32)}</div>
          <h2>Conta exclusiva de Administração</h2>
          <p class="card-muted" style="max-width:440px;">
            O perfil de Administrador serve apenas para gerenciar o painel (decks, aprovações, catálogo e metas).
            Para registrar e consultar suas próprias pontuações, saia e entre usando seu perfil de <strong>Jogador</strong>.
          </p>
          <a href="#/admin" class="btn btn-primary btn-sm">Ir para Administração</a>
        </div>
      </section>
    `;
    return;
  }

  const ctx = await repository.getDashboardContext();
  const {
    currentWeek,
    currentWeekBosses,
    generalGoals,
    decks,
    bossDecks,
    scoreEntries,
    deckVotes,
    bosses,
    playerStats,
  } = ctx;

  const myStats = playerStats.find((p) => p.id === currentUser.id) || currentUser;
  const bossMap = new Map(bosses.map((b) => [b.id, b]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  const myScores = scoreEntries.filter((s) => s.player_id === currentUser.id);
  const weekStatus = getWeekStatus(currentWeek);
  const canSubmit = canSubmitOwnScore(currentUser, currentUser.id) && Boolean(currentWeek);
  const canVote = canVoteInWeek(currentUser, currentWeek);

  const voteBoss =
    currentWeekBosses.find((b) => b.boss_key === selectedVoteBossKey) ||
    currentWeekBosses[0] ||
    null;

  const voteBossDecks = voteBoss
    ? bossDecks
        .filter((bd) => bd.boss_id === voteBoss.id)
        .sort((a, b) => a.priority - b.priority)
        .map((bd) => deckMap.get(bd.deck_id))
        .filter(Boolean)
    : [];
  const voteOptions = voteBossDecks.length ? voteBossDecks : decks;
  const myCurrentVote = voteBoss
    ? deckVotes.find((v) => v.player_id === currentUser.id && v.boss_id === voteBoss.id)
    : null;

  container.innerHTML = `
    <section class="page-section">
      <!-- Cabeçalho minimalista com metas batidas e % rumo à próxima meta -->
      <div class="page-header">
        <div style="width:100%; max-width:460px;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
            <h1 class="page-title">Olá, ${escapeHtml(currentUser.nickname)}</h1>
            ${renderGoalBadgesHtml(myStats.goalInfo)}
          </div>
          <p class="page-subtitle" style="margin-bottom:0.55rem;">
            ${escapeHtml(currentWeek ? currentWeek.label : "Corrida do Clube")} ·
            Total: <strong class="mono">${formatPointsK(myStats.currentWeekTotalK)}</strong>
          </p>
          ${renderThreeGoalBarsHtml(myStats.goalInfo, { showTargets: true })}
        </div>
      </div>

      ${
        !currentUser.active
          ? `<div class="alert alert-warning" role="alert">Conta inativa. Fale com a liderança para reativar.</div>`
          : ""
      }

      <div class="grid-2">
        <!-- 1. Enviar Pontuação (apenas o essencial) -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Registrar Pontuação</h2>
          </div>

          ${
            !currentWeek || currentWeekBosses.length === 0
              ? `<div class="empty-state">Nenhuma semana ativa no momento.</div>`
              : `
            <form id="player-score-form" class="form-grid" novalidate>
              <div class="field">
                <label for="score-boss">Chefe</label>
                <select id="score-boss" name="boss_id" class="select" ${
                  !canSubmit ? "disabled" : ""
                } required>
                  ${currentWeekBosses
                    .map((b) => {
                      const m = bossMeta(b.boss_key);
                      return `<option value="${escapeHtml(b.id)}">${m.emblem} ${escapeHtml(
                        m.name
                      )}</option>`;
                    })
                    .join("")}
                </select>
              </div>

              <div class="field">
                <label for="score-points-k">Pontuação *</label>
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
                <span id="score-points-preview" class="field-hint">Pode digitar "47" ou "47000" (= 47K).</span>
              </div>

              ${
                decks.length > 0
                  ? `
                <div class="field">
                  <label for="score-deck">Deck usado</label>
                  <select id="score-deck" name="deck_id" class="select" ${
                    !canSubmit ? "disabled" : ""
                  }>
                    <option value="">Outro</option>
                    ${decks
                      .map(
                        (d) =>
                          `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`
                      )
                      .join("")}
                  </select>
                </div>
              `
                  : `<input type="hidden" name="deck_id" value="" />`
              }

              <details>
                <summary style="cursor:pointer; font-size:0.82rem; color:var(--text-secondary);">
                  + Observação ou print (opcional)
                </summary>
                <div class="form-grid" style="margin-top:0.65rem;">
                  <div class="field">
                    <label for="score-note">Observação</label>
                    <input
                      id="score-note"
                      name="note"
                      type="text"
                      maxlength="160"
                      class="input"
                      placeholder="Ex.: sem perder vida / onda 9"
                      ${!canSubmit ? "disabled" : ""}
                    />
                  </div>
                  <div class="field">
                    <label for="score-proof">Link do print</label>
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
              </details>

              <button type="submit" class="btn btn-primary" ${!canSubmit ? "disabled" : ""}>
                Enviar pontuação
              </button>
            </form>
          `
          }
        </div>

        <!-- 2. Votar no Deck Usado -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Deck que Usei</h2>
            <span class="badge ${weekStatus === "active" ? "badge-green" : "badge-neutral"}">
              ${weekStatus === "active" ? "1 voto por chefe" : "Encerrada"}
            </span>
          </div>

          ${
            !voteBoss
              ? `<div class="empty-state">Sem chefes ativos.</div>`
              : `
            <div class="tabs" role="tablist" style="margin-bottom:0.8rem;">
              ${currentWeekBosses
                .map((b) => {
                  const m = bossMeta(b.boss_key);
                  const active = b.id === voteBoss.id;
                  const voted = deckVotes.some(
                    (v) => v.player_id === currentUser.id && v.boss_id === b.id
                  );
                  return `
                  <button type="button" class="tab-btn ${
                    active ? "is-active" : ""
                  }" data-vote-boss-tab="${escapeHtml(b.boss_key)}">
                    <span>${m.shortName}</span>
                    ${voted ? `<span style="color:var(--brand-green-bright);">✓</span>` : ""}
                  </button>
                `;
                })
                .join("")}
            </div>

            ${
              voteOptions.length === 0
                ? `<div class="empty-state" style="padding:1.25rem 0.5rem;">Nenhum deck cadastrado para este chefe ainda.</div>`
                : `
              <div style="display:flex; flex-direction:column; gap:0.5rem;">
                ${voteOptions
                  .map((d) => {
                    const isSelected = myCurrentVote && myCurrentVote.deck_id === d.id;
                    return `
                    <div class="rank-item ${isSelected ? "is-voted" : ""}" style="${
                      isSelected ? "border-color:var(--brand-fire);" : ""
                    }">
                      <strong style="font-size:0.88rem;">${escapeHtml(d.name)}</strong>
                      <button
                        type="button"
                        class="btn btn-sm ${isSelected ? "btn-green" : "btn-secondary"}"
                        data-cast-vote="${escapeHtml(d.id)}"
                        ${!canVote ? "disabled" : ""}
                      >
                        ${isSelected ? `${icon("check", 14)} Votado` : "Votar"}
                      </button>
                    </div>
                  `;
                  })
                  .join("")}
              </div>
            `
            }
          `
          }
        </div>
      </div>

      <!-- 3. Meus Envios (compacto) -->
      ${
        myScores.length > 0
          ? `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Meus Envios (${myScores.length})</h2>
          </div>
          <ul class="rank-list">
            ${myScores
              .slice(0, 8)
              .map((s) => {
                const boss = bossMap.get(s.boss_id);
                const meta = boss ? bossMeta(boss.boss_key) : null;
                return `
                <li class="rank-item">
                  <div>
                    <strong>${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"}</strong>
                    <div class="card-muted" style="font-size:0.75rem;">
                      ${formatDateTime(s.created_at)}${s.note ? ` · ${escapeHtml(s.note)}` : ""}
                    </div>
                  </div>
                  <div style="display:flex; align-items:center; gap:0.5rem;">
                    <strong class="mono">${formatPointsK(s.points_k)}</strong>
                    <span class="badge ${scoreStatusBadgeClass(s.status)}">${scoreStatusLabel(
                  s.status
                )}</span>
                  </div>
                </li>
              `;
              })
              .join("")}
          </ul>
        </div>
      `
          : ""
      }
    </section>
  `;

  const pointsInput = container.querySelector("#score-points-k");
  const pointsPreview = container.querySelector("#score-points-preview");
  pointsInput?.addEventListener("input", () => {
    const val = pointsInput.value.trim();
    if (!val) {
      pointsPreview.textContent = 'Pode digitar "47" ou "47000" (= 47K).';
      return;
    }
    const parsed = parsePointsK(val);
    pointsPreview.textContent =
      parsed === null ? "Valor inválido." : `Será enviado como ${formatPointsK(parsed)}.`;
  });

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

    const proofRaw = (f.screenshot_url?.value || "").trim();
    let safeProof = null;
    if (proofRaw) {
      safeProof = sanitizeUrl(proofRaw);
      if (!safeProof) {
        showToast("Link do print inválido. Use http:// ou https://.", "error");
        return;
      }
    }

    try {
      await repository.upsertScore({
        player_id: currentUser.id,
        boss_id: f.boss_id.value,
        points_k: parsedK,
        deck_id: f.deck_id?.value || null,
        hp_lost_note: "",
        note: f.note?.value || "",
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
      selectedVoteBossKey = btn.dataset.voteBossTab;
      renderPlayerPanelPage(container, { currentUser, refreshApp });
    });
  });

  container.querySelectorAll("[data-cast-vote]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!canVote || !voteBoss) {
        showToast("A votação fica aberta apenas enquanto a semana estiver ativa.", "warning");
        return;
      }
      try {
        await repository.castVote({
          player_id: currentUser.id,
          boss_id: voteBoss.id,
          deck_id: btn.dataset.castVote,
        });
        showToast("Voto salvo.", "success");
        await refreshApp();
      } catch (err) {
        showToast(err.message || "Erro ao votar.", "error");
      }
    });
  });
}
