/**
 * Página 4 — Painel de Administração (Líder / Co-líder).
 * Interface limpa com 3 administradores base de mesmo nível de acesso.
 */

import { repository } from "../data/repository.js";
import { isAdmin } from "../utils/permissions.js";
import {
  csvEscape,
  difficultyBadgeClass,
  difficultyLabel,
  downloadFile,
  escapeHtml,
  formatDateTime,
  formatNumber,
  fromDatetimeLocalValue,
  roleBadgeClass,
  roleLabel,
  sanitizeUrl,
  scoreStatusBadgeClass,
  scoreStatusLabel,
  toDatetimeLocalValue,
  warStatusBadgeClass,
  warStatusLabel,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedAdminTab = "approvals";
let rememberedWarIdForPhases = null;
let rememberedPhaseIdForDecks = null;

export async function renderAdminPage(container, { currentUser, refreshApp }) {
  if (!isAdmin(currentUser)) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state" style="padding:2.75rem 1.25rem;">
          <div style="color:var(--brand-fire-bright);">${icon("lock", 34)}</div>
          <h2>Acesso Restrito</h2>
          <p class="card-muted" style="max-width:440px;">
            Esta área é exclusiva para administradores do clã.
            Para testar no mock, selecione <strong>IuriSalla</strong>, <strong>Admin_02</strong> ou <strong>Admin_03</strong> no menu do topo.
          </p>
          <a href="#/home" class="btn btn-secondary">${icon("arrowLeft", 15)} Voltar ao início</a>
        </div>
      </section>
    `;
    return;
  }

  const ctx = await repository.getDashboardContext();
  const { players, playerStats, wars, phases, decks, phaseDecks, scoreEntries, pendingEntries } = ctx;

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const phaseMap = new Map(phases.map((ph) => [ph.id, ph]));
  const warMap = new Map(wars.map((w) => [w.id, w]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  if (!rememberedWarIdForPhases || !wars.some((w) => w.id === rememberedWarIdForPhases)) {
    rememberedWarIdForPhases = ctx.currentWar?.id || wars[0]?.id || null;
  }
  if (!rememberedPhaseIdForDecks || !phases.some((ph) => ph.id === rememberedPhaseIdForDecks)) {
    rememberedPhaseIdForDecks = ctx.activePhase?.id || phases[0]?.id || null;
  }

  const adminUsers = players.filter((p) => isAdmin(p));

  const tabs = [
    { id: "approvals", label: "Aprovações", count: pendingEntries.length },
    { id: "wars", label: "Guerras & Fases", count: wars.length },
    { id: "decks", label: "Decks", count: decks.length },
    { id: "players", label: "Jogadores", count: players.length },
    { id: "backup", label: "Backup", count: null },
  ];

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Administração</h1>
          <p class="page-subtitle">
            Conectado como <strong>${escapeHtml(currentUser.nickname)}</strong> · ${adminUsers.length} administradores com acesso total.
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
  // ABA 1: APROVAÇÕES
  // =========================================================================
  if (rememberedAdminTab === "approvals") {
    const recentReviewed = scoreEntries.filter((s) => s.status !== "pending").slice(0, 10);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Fila de Aprovação (${pendingEntries.length})</h2>
          </div>

          ${
            pendingEntries.length === 0
              ? `<div class="empty-state">Nenhuma pontuação pendente no momento.</div>`
              : `
            <div style="display:flex; flex-direction:column; gap:0.65rem;">
              ${pendingEntries
                .map((entry) => {
                  const pl = playerMap.get(entry.player_id);
                  const ph = phaseMap.get(entry.phase_id);
                  const safeProof = sanitizeUrl(entry.proof_url);
                  return `
                  <div class="deck-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:0.75rem; align-items:center;">
                      <div>
                        <strong>${escapeHtml(pl ? pl.nickname : "Jogador removido")}</strong>
                        <div class="card-muted" style="font-size:0.8rem;">
                          ${escapeHtml(ph ? ph.name : "Fase removida")} · ${formatDateTime(
                    entry.created_at
                  )}
                        </div>
                        ${
                          entry.note || safeProof
                            ? `<div class="card-muted" style="font-size:0.8rem; margin-top:0.2rem;">
                                ${escapeHtml(entry.note || "")}
                                ${
                                  safeProof
                                    ? ` · <a href="${escapeHtml(
                                        safeProof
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
                        <label class="sr-only" for="edit-pts-${escapeHtml(entry.id)}">Pontos</label>
                        <input
                          id="edit-pts-${escapeHtml(entry.id)}"
                          type="number"
                          min="0"
                          step="1"
                          class="input mono"
                          style="width:115px;"
                          value="${escapeHtml(entry.points)}"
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

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Últimas Revisões</h2>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Jogador</th>
                  <th>Fase</th>
                  <th>Pontos</th>
                  <th>Status</th>
                  <th>Revisor</th>
                </tr>
              </thead>
              <tbody>
                ${recentReviewed
                  .map((s) => {
                    const pl = playerMap.get(s.player_id);
                    const ph = phaseMap.get(s.phase_id);
                    const rev = s.reviewed_by ? playerMap.get(s.reviewed_by) : null;
                    return `
                    <tr>
                      <td><strong>${escapeHtml(pl ? pl.nickname : "—")}</strong></td>
                      <td>${escapeHtml(ph ? ph.name : "—")}</td>
                      <td class="mono">${formatNumber(s.points)}</td>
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
      </div>
    `;

    mount.querySelectorAll("[data-approve-entry]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.approveEntry;
        const input = mount.querySelector(`[data-points-input="${CSS.escape(id)}"]`);
        const pts = Number(input?.value);
        if (!Number.isFinite(pts) || pts < 0) {
          showToast("Valor de pontuação inválido.", "error");
          return;
        }
        try {
          await repository.reviewScore(id, {
            status: "approved",
            points: pts,
            reviewed_by: currentUser.id,
          });
          showToast("Pontuação aprovada.", "success");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao aprovar.", "error");
        }
      });
    });

    mount.querySelectorAll("[data-reject-entry]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await repository.reviewScore(btn.dataset.rejectEntry, {
            status: "rejected",
            reviewed_by: currentUser.id,
          });
          showToast("Pontuação rejeitada.", "warning");
          await refreshApp();
        } catch (err) {
          showToast(err.message || "Erro ao rejeitar.", "error");
        }
      });
    });
    return;
  }

  // =========================================================================
  // ABA 2: GUERRAS & FASES
  // =========================================================================
  if (rememberedAdminTab === "wars") {
    const selectedWarPhases = phases
      .filter((ph) => ph.war_id === rememberedWarIdForPhases)
      .sort((a, b) => a.order - b.order);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Guerras</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-war">${icon(
              "plus",
              14
            )} Nova Guerra</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Período</th>
                  <th>Meta</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${wars
                  .map(
                    (w) => `
                  <tr>
                    <td><strong>${escapeHtml(w.name)}</strong></td>
                    <td class="mono card-muted" style="font-size:0.78rem;">
                      ${formatDateTime(w.start_at)} → ${formatDateTime(w.end_at)}
                    </td>
                    <td class="mono">${formatNumber(w.min_points_goal || 2500)}</td>
                    <td><span class="badge ${warStatusBadgeClass(w.status)}">${warStatusLabel(
                      w.status
                    )}</span></td>
                    <td>
                      <div class="btn-group">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-war="${escapeHtml(
                          w.id
                        )}">Editar</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-war="${escapeHtml(
                          w.id
                        )}">Excluir</button>
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.65rem;">
              <h2 class="card-title">Fases</h2>
              <select id="admin-phases-war-select" class="select" style="width:auto; min-width:220px;">
                ${wars
                  .map(
                    (w) => `
                  <option value="${escapeHtml(w.id)}" ${
                      w.id === rememberedWarIdForPhases ? "selected" : ""
                    }>${escapeHtml(w.name)}</option>
                `
                  )
                  .join("")}
              </select>
            </div>
            <button type="button" class="btn btn-green btn-sm" id="btn-new-phase" ${
              !rememberedWarIdForPhases ? "disabled" : ""
            }>${icon("plus", 14)} Nova Fase</button>
          </div>

          ${
            selectedWarPhases.length === 0
              ? `<div class="empty-state">Nenhuma fase cadastrada nesta guerra.</div>`
              : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nome</th>
                    <th>Janela</th>
                    <th>Objetivo</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${selectedWarPhases
                    .map(
                      (ph) => `
                    <tr>
                      <td class="mono">${ph.order}</td>
                      <td><strong>${escapeHtml(ph.name)}</strong></td>
                      <td class="mono card-muted" style="font-size:0.78rem;">
                        ${formatDateTime(ph.start_at)}<br/>→ ${formatDateTime(ph.end_at)}
                      </td>
                      <td class="card-muted" style="max-width:260px;">${escapeHtml(
                        ph.objective || "—"
                      )}</td>
                      <td>
                        <div class="btn-group">
                          <button type="button" class="btn btn-secondary btn-sm" data-edit-phase="${escapeHtml(
                            ph.id
                          )}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-del-phase="${escapeHtml(
                            ph.id
                          )}">Excluir</button>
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
      </div>
    `;

    function openWarModal(war = null) {
      const nowIso = new Date().toISOString();
      const plus7d = new Date(Date.now() + 7 * 86400000).toISOString();
      openModal({
        title: war ? "Editar Guerra" : "Nova Guerra",
        bodyHtml: `
          <form id="war-modal-form" class="form-grid">
            <div class="field">
              <label for="war-name">Nome *</label>
              <input id="war-name" name="name" class="input" required value="${escapeHtml(
                war?.name || ""
              )}" placeholder="Guerra #13 — Jardim Vulcânico" />
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="war-start">Início *</label>
                <input id="war-start" name="start_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  war?.start_at || nowIso
                )}" />
              </div>
              <div class="field">
                <label for="war-end">Término *</label>
                <input id="war-end" name="end_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  war?.end_at || plus7d
                )}" />
              </div>
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="war-status">Status</label>
                <select id="war-status" name="status" class="select">
                  <option value="active" ${war?.status === "active" ? "selected" : ""}>Em andamento</option>
                  <option value="upcoming" ${!war || war.status === "upcoming" ? "selected" : ""}>Agendada</option>
                  <option value="finished" ${war?.status === "finished" ? "selected" : ""}>Encerrada</option>
                </select>
              </div>
              <div class="field">
                <label for="war-goal">Meta mínima (pts)</label>
                <input id="war-goal" name="min_points_goal" type="number" min="0" class="input mono" value="${escapeHtml(
                  war?.min_points_goal ?? 2500
                )}" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#war-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const startIso = fromDatetimeLocalValue(f.start_at.value);
            const endIso = fromDatetimeLocalValue(f.end_at.value);
            if (!startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
              showToast("A data de término deve ser posterior ao início.", "error");
              return;
            }
            try {
              const saved = await repository.upsertWar({
                id: war?.id,
                name: f.name.value,
                start_at: startIso,
                end_at: endIso,
                status: f.status.value,
                min_points_goal: Number(f.min_points_goal.value) || 2500,
              });
              rememberedWarIdForPhases = saved.id;
              closeModal();
              showToast("Guerra salva.", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar guerra.", "error");
            }
          });
        },
      });
    }

    function openPhaseModal(phase = null) {
      const nowIso = new Date().toISOString();
      const plus2d = new Date(Date.now() + 2 * 86400000).toISOString();
      openModal({
        title: phase ? "Editar Fase" : "Nova Fase",
        bodyHtml: `
          <form id="phase-modal-form" class="form-grid">
            <div class="form-grid cols-2">
              <div class="field">
                <label for="ph-name">Nome *</label>
                <input id="ph-name" name="name" class="input" required value="${escapeHtml(
                  phase?.name || ""
                )}" placeholder="Fase 5 — Retomada Solar" />
              </div>
              <div class="field">
                <label for="ph-order">Ordem</label>
                <input id="ph-order" name="order" type="number" min="1" class="input mono" value="${escapeHtml(
                  phase?.order ?? selectedWarPhases.length + 1
                )}" />
              </div>
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="ph-start">Início *</label>
                <input id="ph-start" name="start_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  phase?.start_at || nowIso
                )}" />
              </div>
              <div class="field">
                <label for="ph-end">Término *</label>
                <input id="ph-end" name="end_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  phase?.end_at || plus2d
                )}" />
              </div>
            </div>
            <div class="field">
              <label for="ph-obj">Objetivo</label>
              <textarea id="ph-obj" name="objective" class="textarea">${escapeHtml(
                phase?.objective || ""
              )}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-green">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#phase-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const startIso = fromDatetimeLocalValue(f.start_at.value);
            const endIso = fromDatetimeLocalValue(f.end_at.value);
            if (!startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
              showToast("O término deve ser posterior ao início.", "error");
              return;
            }
            try {
              await repository.upsertPhase({
                id: phase?.id,
                war_id: phase?.war_id || rememberedWarIdForPhases,
                name: f.name.value,
                order: Number(f.order.value) || 1,
                start_at: startIso,
                end_at: endIso,
                objective: f.objective.value,
              });
              closeModal();
              showToast("Fase salva.", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar fase.", "error");
            }
          });
        },
      });
    }

    mount.querySelector("#btn-new-war")?.addEventListener("click", () => openWarModal());
    mount.querySelector("#btn-new-phase")?.addEventListener("click", () => openPhaseModal());
    mount.querySelector("#admin-phases-war-select")?.addEventListener("change", (e) => {
      rememberedWarIdForPhases = e.target.value;
      renderAdminPage(container, { currentUser, refreshApp });
    });

    mount.querySelectorAll("[data-edit-war]").forEach((btn) => {
      btn.addEventListener("click", () => openWarModal(warMap.get(btn.dataset.editWar)));
    });
    mount.querySelectorAll("[data-del-war]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const w = warMap.get(btn.dataset.delWar);
        if (!w || !window.confirm(`Excluir "${w.name}" e suas fases?`)) return;
        await repository.deleteWar(w.id);
        showToast("Guerra excluída.", "warning");
        await refreshApp();
      });
    });

    mount.querySelectorAll("[data-edit-phase]").forEach((btn) => {
      btn.addEventListener("click", () => openPhaseModal(phaseMap.get(btn.dataset.editPhase)));
    });
    mount.querySelectorAll("[data-del-phase]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ph = phaseMap.get(btn.dataset.delPhase);
        if (!ph || !window.confirm(`Excluir "${ph.name}"?`)) return;
        await repository.deletePhase(ph.id);
        showToast("Fase excluída.", "warning");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 3: DECKS & VÍNCULOS
  // =========================================================================
  if (rememberedAdminTab === "decks") {
    let workingDeckIds = phaseDecks
      .filter((pd) => pd.phase_id === rememberedPhaseIdForDecks)
      .sort((a, b) => a.priority - b.priority)
      .map((pd) => pd.deck_id)
      .filter((id) => deckMap.has(id));

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Prioridade de Decks por Fase</h2>
              <p class="card-muted">Arraste ou use ↑ / ↓ para ordenar a prioridade.</p>
            </div>
            <select id="admin-link-phase-select" class="select" style="width:auto; min-width:250px;">
              ${phases
                .map((ph) => {
                  const w = warMap.get(ph.war_id);
                  return `<option value="${escapeHtml(ph.id)}" ${
                    ph.id === rememberedPhaseIdForDecks ? "selected" : ""
                  }>${escapeHtml(w ? w.name.split("—")[0].trim() : "")} · ${escapeHtml(
                    ph.name
                  )}</option>`;
                })
                .join("")}
            </select>
          </div>

          <div class="toolbar" style="margin-bottom:0.9rem;">
            <select id="add-deck-to-phase-select" class="select" style="flex:1 1 240px;"></select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-add-deck-link">${icon(
              "plus",
              14
            )} Vincular</button>
            <button type="button" class="btn btn-green btn-sm" id="btn-save-deck-order">${icon(
              "check",
              14
            )} Salvar ordem</button>
          </div>

          <div id="sortable-decks-mount" class="sortable-list"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Biblioteca de Decks (${decks.length})</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-deck">${icon(
              "plus",
              14
            )} Novo Deck</button>
          </div>
          <div class="grid-2">
            ${decks
              .map(
                (d) => `
              <div class="deck-card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
                  <strong>${escapeHtml(d.name)}</strong>
                  <span class="badge ${difficultyBadgeClass(d.difficulty)}">${difficultyLabel(
                  d.difficulty
                )}</span>
                </div>
                <div class="plant-chips">
                  ${d.cards.map((c) => `<span class="plant-chip">${escapeHtml(c)}</span>`).join("")}
                </div>
                <p class="card-muted" style="font-size:0.82rem;">${escapeHtml(d.strategy)}</p>
                <div class="btn-group" style="margin-top:auto;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-deck="${escapeHtml(
                    d.id
                  )}">Editar</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-deck="${escapeHtml(
                    d.id
                  )}">Excluir</button>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    const sortableMount = mount.querySelector("#sortable-decks-mount");
    const addSelect = mount.querySelector("#add-deck-to-phase-select");
    let dragSrcIndex = null;

    function renderSortableDecks() {
      const available = decks.filter((d) => !workingDeckIds.includes(d.id));
      addSelect.innerHTML =
        available.length === 0
          ? `<option value="">Todos os decks já vinculados</option>`
          : available
              .map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`)
              .join("");

      if (workingDeckIds.length === 0) {
        sortableMount.innerHTML = `<div class="empty-state">Nenhum deck vinculado a esta fase.</div>`;
        return;
      }

      sortableMount.innerHTML = workingDeckIds
        .map((id, idx) => {
          const d = deckMap.get(id);
          return `
          <div class="sortable-item" draggable="true" data-drag-idx="${idx}">
            <div style="display:flex; align-items:center; gap:0.65rem; min-width:0;">
              <span class="drag-handle">${icon("grip", 16)}</span>
              <span class="badge badge-fire mono">#${idx + 1}</span>
              <div style="min-width:0;">
                <strong>${escapeHtml(d.name)}</strong>
                <div class="card-muted" style="font-size:0.76rem;">${escapeHtml(
                  d.cards.join(" · ")
                )}</div>
              </div>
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

    mount.querySelector("#admin-link-phase-select")?.addEventListener("change", (e) => {
      rememberedPhaseIdForDecks = e.target.value;
      renderAdminPage(container, { currentUser, refreshApp });
    });

    mount.querySelector("#btn-add-deck-link")?.addEventListener("click", () => {
      const deckId = addSelect.value;
      if (deckId && !workingDeckIds.includes(deckId)) {
        workingDeckIds.push(deckId);
        renderSortableDecks();
      }
    });

    mount.querySelector("#btn-save-deck-order")?.addEventListener("click", async () => {
      if (!rememberedPhaseIdForDecks) return;
      await repository.setPhaseDecks(rememberedPhaseIdForDecks, workingDeckIds);
      showToast("Prioridade dos decks salva.", "success");
      await refreshApp();
    });

    function openDeckModal(deck = null) {
      openModal({
        title: deck ? "Editar Deck" : "Novo Deck",
        bodyHtml: `
          <form id="deck-modal-form" class="form-grid">
            <div class="form-grid cols-2">
              <div class="field">
                <label for="dk-name">Nome *</label>
                <input id="dk-name" name="name" class="input" required value="${escapeHtml(
                  deck?.name || ""
                )}" />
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
            <div class="field">
              <label for="dk-cards">Cartas (separadas por vírgula) *</label>
              <input id="dk-cards" name="cards" class="input" required value="${escapeHtml(
                deck ? deck.cards.join(", ") : ""
              )}" />
            </div>
            <div class="field">
              <label for="dk-strategy">Estratégia *</label>
              <textarea id="dk-strategy" name="strategy" class="textarea" required>${escapeHtml(
                deck?.strategy || ""
              )}</textarea>
            </div>
            <div class="field">
              <label for="dk-notes">Observações</label>
              <textarea id="dk-notes" name="notes" class="textarea" style="min-height:60px;">${escapeHtml(
                deck?.notes || ""
              )}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#deck-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const cards = f.cards.value
              .split(",")
              .map((c) => c.trim())
              .filter(Boolean);
            if (!cards.length) {
              showToast("Informe ao menos uma carta.", "error");
              return;
            }
            try {
              await repository.upsertDeck({
                id: deck?.id,
                name: f.name.value,
                difficulty: f.difficulty.value,
                cards,
                strategy: f.strategy.value,
                notes: f.notes.value,
              });
              closeModal();
              showToast("Deck salvo.", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar deck.", "error");
            }
          });
        },
      });
    }

    mount.querySelector("#btn-new-deck")?.addEventListener("click", () => openDeckModal());
    mount.querySelectorAll("[data-edit-deck]").forEach((btn) => {
      btn.addEventListener("click", () => openDeckModal(deckMap.get(btn.dataset.editDeck)));
    });
    mount.querySelectorAll("[data-del-deck]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const d = deckMap.get(btn.dataset.delDeck);
        if (!d || !window.confirm(`Excluir "${d.name}"?`)) return;
        await repository.deleteDeck(d.id);
        showToast("Deck excluído.", "warning");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 4: JOGADORES (com destaque limpo para os 3 Admins base)
  // =========================================================================
  if (rememberedAdminTab === "players") {
    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${icon("shield", 16)} Administradores do Painel (${adminUsers.length})</h2>
              <p class="card-muted">Todos os administradores abaixo possuem o mesmo nível de acesso total.</p>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.55rem;">
            ${adminUsers
              .map(
                (a) => `
              <div class="deck-card" style="flex:1 1 200px; padding:0.75rem 0.9rem; flex-direction:row; align-items:center; justify-content:space-between;">
                <div>
                  <strong>${escapeHtml(a.nickname)}</strong>
                  <div class="card-muted" style="font-size:0.75rem;">Acesso total · ${roleLabel(
                    a.role
                  )}</div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" data-edit-player="${escapeHtml(
                  a.id
                )}">Editar</button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Todos os Jogadores (${players.length})</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-player">${icon(
              "plus",
              14
            )} Novo Jogador</button>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Apelido</th>
                  <th>Cargo</th>
                  <th>Nível</th>
                  <th>Troféus</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${players
                  .map(
                    (p) => `
                  <tr class="${p.active ? "" : "row-inactive"}">
                    <td><strong>${escapeHtml(p.nickname)}</strong></td>
                    <td><span class="badge ${roleBadgeClass(p.role)}">${roleLabel(p.role)}</span></td>
                    <td class="mono">${formatNumber(p.level)}</td>
                    <td class="mono">${formatNumber(p.trophies)}</td>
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
                        <button type="button" class="btn ${
                          p.active ? "btn-danger" : "btn-green"
                        } btn-sm" data-toggle-player="${escapeHtml(p.id)}" data-next-active="${
                      p.active ? "false" : "true"
                    }">
                          ${p.active ? "Desativar" : "Ativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    function openPlayerModal(player = null) {
      openModal({
        title: player ? `Editar ${player.nickname}` : "Novo Jogador",
        bodyHtml: `
          <form id="player-modal-form" class="form-grid">
            <div class="field">
              <label for="pl-nick">Apelido *</label>
              <input id="pl-nick" name="nickname" class="input" required value="${escapeHtml(
                player?.nickname || ""
              )}" />
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="pl-role">Nível de acesso</label>
                <select id="pl-role" name="role" class="select">
                  <option value="membro" ${!player || player.role === "membro" ? "selected" : ""}>Membro</option>
                  <option value="co_lider" ${player?.role === "co_lider" ? "selected" : ""}>Co-líder (Admin)</option>
                  <option value="lider" ${player?.role === "lider" ? "selected" : ""}>Admin (Acesso Total)</option>
                </select>
              </div>
              <div class="field">
                <label for="pl-level">Nível</label>
                <input id="pl-level" name="level" type="number" min="1" max="200" class="input mono" required value="${escapeHtml(
                  player?.level ?? 30
                )}" />
              </div>
            </div>
            <div class="field">
              <label for="pl-trophies">Troféus</label>
              <input id="pl-trophies" name="trophies" type="number" min="0" class="input mono" required value="${escapeHtml(
                player?.trophies ?? 4000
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
                role: f.role.value,
                level: Number(f.level.value),
                trophies: Number(f.trophies.value),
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
  // ABA 5: BACKUP
  // =========================================================================
  mount.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${icon("download", 16)} Exportar Dados</h2>
        </div>
        <p class="card-muted" style="margin-bottom:1rem;">
          Exporte um backup completo em JSON ou tabelas CSV para planilhas.
        </p>
        <div class="btn-group">
          <button type="button" class="btn btn-primary btn-sm" id="btn-export-json">Backup JSON</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-players-csv">CSV Jogadores</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-scores-csv">CSV Pontuações</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Importar & Restauração</h2>
        </div>
        <div class="field" style="margin-bottom:0.9rem;">
          <label for="import-json-file">Restaurar backup JSON</label>
          <input id="import-json-file" type="file" accept="application/json,.json" class="input" />
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="btn-reset-demo">
          Restaurar dados iniciais
        </button>
      </div>
    </div>
  `;

  mount.querySelector("#btn-export-json")?.addEventListener("click", async () => {
    const data = await repository.exportAllData();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `olimpiabr-backup-${stamp}.json`,
      JSON.stringify(data, null, 2),
      "application/json;charset=utf-8"
    );
    showToast("Backup JSON exportado.", "success");
  });

  mount.querySelector("#btn-export-players-csv")?.addEventListener("click", () => {
    const header = [
      "id",
      "nickname",
      "role",
      "level",
      "trophies",
      "active",
      "current_war_points",
      "total_points",
      "last_update",
    ];
    const lines = [
      header.join(","),
      ...playerStats.map((p) =>
        [
          p.id,
          p.nickname,
          p.role,
          p.level,
          p.trophies,
          p.active,
          p.currentWarPoints,
          p.totalPoints,
          p.lastUpdate,
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];
    downloadFile("olimpiabr-jogadores.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast("CSV de jogadores exportado.", "success");
  });

  mount.querySelector("#btn-export-scores-csv")?.addEventListener("click", () => {
    const header = [
      "id",
      "player_nickname",
      "war_name",
      "phase_name",
      "points",
      "status",
      "note",
      "proof_url",
      "created_at",
    ];
    const lines = [
      header.join(","),
      ...scoreEntries.map((s) => {
        const pl = playerMap.get(s.player_id);
        const ph = phaseMap.get(s.phase_id);
        const w = ph ? warMap.get(ph.war_id) : null;
        return [
          s.id,
          pl?.nickname || "",
          w?.name || "",
          ph?.name || "",
          s.points,
          s.status,
          s.note || "",
          s.proof_url || "",
          s.created_at,
        ]
          .map(csvEscape)
          .join(",");
      }),
    ];
    downloadFile("olimpiabr-pontuacoes.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast("CSV de pontuações exportado.", "success");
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
      showToast("Backup importado.", "success");
      await refreshApp();
    } catch (err) {
      showToast(err.message || "Arquivo JSON inválido.", "error");
    } finally {
      e.target.value = "";
    }
  });

  mount.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
    if (!window.confirm("Restaurar os dados iniciais de demonstração?")) return;
    await repository.resetDemoData();
    showToast("Dados iniciais restaurados.", "info");
    await refreshApp();
  });
}
