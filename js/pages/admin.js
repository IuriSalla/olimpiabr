/**
 * Página 5 — Painel de Administração (3 admins base com acesso total igual).
 * Abas:
 *  1) Aprovações (pontuações em K pendentes: editar, aprovar, rejeitar)
 *  2) Semanas & Chefes (CRUD de semanas + editar modificador e "como vencer" dos 3 chefes)
 *  3) Decks (CRUD com seletor visual 3/3/3 do catálogo de 79 cartas + vínculo deck-chefe com drag-and-drop)
 *  4) Jogadores (CRUD com Power % e troféus + 3 admins base)
 *  5) Config & Backup (campos configuráveis do clube + JSON/CSV + restaurar demo)
 */

import { repository } from "../data/repository.js";
import { isAdmin } from "../utils/permissions.js";
import {
  bossMeta,
  cardRoleEmoji,
  csvEscape,
  difficultyBadgeClass,
  difficultyLabel,
  downloadFile,
  escapeHtml,
  formatDateTime,
  formatNumber,
  formatPointsK,
  fromDatetimeLocalValue,
  getWeekStatus,
  parsePointsK,
  roleBadgeClass,
  roleLabel,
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
import { renderDeckNineRow } from "../components/cardChip.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let rememberedAdminTab = "approvals";
let rememberedWeekId = null;
let rememberedBossIdForDecks = null;

export async function renderAdminPage(container, { currentUser, refreshApp }) {
  if (!isAdmin(currentUser)) {
    container.innerHTML = `
      <section class="page-section">
        <div class="card empty-state" style="padding:2.75rem 1.25rem;">
          <div style="color:var(--brand-fire-bright);">${icon("lock", 34)}</div>
          <h2>Acesso Restrito à Liderança</h2>
          <p class="card-muted" style="max-width:440px;">
            O painel administrativo é exclusivo para os administradores do clube.
            Para testar no mock, selecione <strong>IuriSalla</strong>, <strong>Admin_02</strong> ou <strong>Admin_03</strong> no topo.
          </p>
          <a href="#/home" class="btn btn-secondary">${icon("arrowLeft", 15)} Voltar ao início</a>
        </div>
      </section>
    `;
    return;
  }

  const ctx = await repository.getDashboardContext();
  const {
    clubSettings,
    cardCatalog,
    players,
    playerStats,
    weeks,
    bosses,
    decks,
    bossDecks,
    scoreEntries,
    pendingEntries,
  } = ctx;

  const cardMap = new Map(cardCatalog.map((c) => [c.id, c]));
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const weekMap = new Map(weeks.map((w) => [w.id, w]));
  const bossMap = new Map(bosses.map((b) => [b.id, b]));
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  if (!rememberedWeekId || !weeks.some((w) => w.id === rememberedWeekId)) {
    rememberedWeekId = ctx.currentWeek?.id || weeks[0]?.id || null;
  }
  if (!rememberedBossIdForDecks || !bosses.some((b) => b.id === rememberedBossIdForDecks)) {
    rememberedBossIdForDecks =
      ctx.currentWeekBosses[0]?.id || bosses[0]?.id || null;
  }

  const adminUsers = players.filter((p) => isAdmin(p));

  const tabs = [
    { id: "approvals", label: "Aprovações", count: pendingEntries.length },
    { id: "weeks", label: "Semanas & Chefes", count: weeks.length },
    { id: "decks", label: "Decks", count: decks.length },
    { id: "players", label: "Jogadores", count: players.length },
    { id: "backup", label: "Config & Backup", count: null },
  ];

  container.innerHTML = `
    <section class="page-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Administração</h1>
          <p class="page-subtitle">
            Conectado como <strong>${escapeHtml(currentUser.nickname)}</strong> · ${adminUsers.length} admins com acesso total igual.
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
  // ABA 1: APROVAÇÕES (EM K)
  // =========================================================================
  if (rememberedAdminTab === "approvals") {
    const recentReviewed = scoreEntries.filter((s) => s.status !== "pending").slice(0, 10);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pontuações Pendentes (${pendingEntries.length})</h2>
              <p class="card-muted">Edite o valor em K (aceita "64" ou "64000") antes de aprovar ou rejeitar.</p>
            </div>
          </div>

          ${
            pendingEntries.length === 0
              ? `<div class="empty-state">Nenhuma pontuação pendente no momento.</div>`
              : `
            <div style="display:flex; flex-direction:column; gap:0.65rem;">
              ${pendingEntries
                .map((entry) => {
                  const pl = playerMap.get(entry.player_id);
                  const boss = bossMap.get(entry.boss_id);
                  const week = boss ? weekMap.get(boss.week_id) : null;
                  const meta = boss ? bossMeta(boss.boss_key) : null;
                  const deck = entry.deck_id ? deckMap.get(entry.deck_id) : null;
                  const safeUrl = sanitizeUrl(entry.screenshot_url);
                  return `
                  <div class="deck-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:0.75rem; align-items:center;">
                      <div>
                        <strong>${escapeHtml(pl ? pl.nickname : "—")}</strong>
                        <span class="card-muted mono" style="font-size:0.76rem;"> · Power ${
                          pl ? pl.account_power_pct : 0
                        }%</span>
                        <div class="card-muted" style="font-size:0.8rem;">
                          ${meta ? `${meta.emblem} ${escapeHtml(meta.name)}` : "—"} · ${escapeHtml(
                    week ? week.label : ""
                  )} ${deck ? `· Deck: ${escapeHtml(deck.name)}` : ""}
                        </div>
                        ${
                          entry.hp_lost_note || entry.note || safeUrl
                            ? `<div class="card-muted" style="font-size:0.79rem; margin-top:0.2rem;">
                                ${escapeHtml(
                                  [entry.hp_lost_note, entry.note].filter(Boolean).join(" · ")
                                )}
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
                          style="width:110px;"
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

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Últimas Revisões</h2>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Jogador</th>
                  <th>Chefe</th>
                  <th>Pontos</th>
                  <th>Status</th>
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
      </div>
    `;

    mount.querySelectorAll("[data-approve-entry]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.approveEntry;
        const input = mount.querySelector(`[data-points-input="${CSS.escape(id)}"]`);
        const parsedK = parsePointsK(input?.value);
        if (parsedK === null) {
          showToast('Valor inválido. Ex.: "62" ou "62000".', "error");
          return;
        }
        try {
          await repository.reviewScore(id, {
            status: "approved",
            points_k: parsedK,
            reviewed_by: currentUser.id,
          });
          showToast(`Pontuação ${formatPointsK(parsedK)} aprovada.`, "success");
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
  // ABA 2: SEMANAS & CHEFES
  // =========================================================================
  if (rememberedAdminTab === "weeks") {
    const selectedWeekBosses = bosses
      .filter((b) => b.week_id === rememberedWeekId)
      .sort((a, b) => a.order - b.order);

    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Semanas da Corrida</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-week">${icon(
              "plus",
              14
            )} Nova Semana</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Ciclo (Terça a Terça)</th>
                  <th>Meta (K)</th>
                  <th>Status</th>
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
                      <td class="mono">${formatPointsK(w.min_points_k || 150)}</td>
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
                    <strong>${m.emblem} ${escapeHtml(m.name)}</strong>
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
      </div>
    `;

    function openWeekModal(week = null) {
      const nowIso = new Date().toISOString();
      const plus7d = new Date(Date.now() + 7 * 86400000).toISOString();
      openModal({
        title: week ? "Editar Semana" : "Nova Semana da Corrida",
        bodyHtml: `
          <form id="week-modal-form" class="form-grid">
            <div class="field">
              <label for="wk-label">Rótulo da semana *</label>
              <input id="wk-label" name="label" class="input" required value="${escapeHtml(
                week?.label || ""
              )}" placeholder="Semana 17/11–24/11" />
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="wk-start">Início (Terça) *</label>
                <input id="wk-start" name="start_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  week?.start_at || nowIso
                )}" />
              </div>
              <div class="field">
                <label for="wk-end">Fim (Próx. Terça) *</label>
                <input id="wk-end" name="end_at" type="datetime-local" class="input" required value="${toDatetimeLocalValue(
                  week?.end_at || plus7d
                )}" />
              </div>
            </div>
            <div class="form-grid cols-2">
              <div class="field">
                <label for="wk-status">Status</label>
                <select id="wk-status" name="status" class="select">
                  <option value="active" ${week?.status === "active" ? "selected" : ""}>Ativa</option>
                  <option value="upcoming" ${!week || week.status === "upcoming" ? "selected" : ""}>Agendada</option>
                  <option value="finished" ${week?.status === "finished" ? "selected" : ""}>Encerrada</option>
                </select>
              </div>
              <div class="field">
                <label for="wk-min">Meta semanal (em K)</label>
                <input id="wk-min" name="min_points_k" type="number" min="0" step="5" class="input mono" value="${escapeHtml(
                  week?.min_points_k ?? clubSettings.default_min_week_points_k ?? 150
                )}" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar Semana</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#week-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const startIso = fromDatetimeLocalValue(f.start_at.value);
            const endIso = fromDatetimeLocalValue(f.end_at.value);
            if (!startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
              showToast("A data final deve ser posterior ao início.", "error");
              return;
            }
            try {
              const saved = await repository.upsertWeek({
                id: week?.id,
                label: f.label.value,
                start_at: startIso,
                end_at: endIso,
                status: f.status.value,
                min_points_k: Number(f.min_points_k.value) || 150,
              });
              rememberedWeekId = saved.id;
              closeModal();
              showToast("Semana salva (3 chefes criados automaticamente).", "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar semana.", "error");
            }
          });
        },
      });
    }

    function openBossModal(boss) {
      const m = bossMeta(boss.boss_key);
      openModal({
        title: `Editar ${m.name}`,
        bodyHtml: `
          <form id="boss-modal-form" class="form-grid">
            <div class="field">
              <label for="bs-mod-name">Nome do modificador *</label>
              <input id="bs-mod-name" name="modifier_name" class="input" required value="${escapeHtml(
                boss.modifier_name
              )}" placeholder="Ex.: Chrono Conversion" />
            </div>
            <div class="field">
              <label for="bs-mod-text">Texto da regra semanal *</label>
              <textarea id="bs-mod-text" name="modifier_text" class="textarea" required>${escapeHtml(
                boss.modifier_text
              )}</textarea>
            </div>
            <div class="field">
              <label for="bs-how">Como vencer (guia editável do clube)</label>
              <textarea id="bs-how" name="how_to_win" class="textarea">${escapeHtml(
                boss.how_to_win || ""
              )}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-green">Salvar Chefe</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          dialog.querySelector("#boss-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              await repository.upsertBoss({
                id: boss.id,
                modifier_name: f.modifier_name.value,
                modifier_text: f.modifier_text.value,
                how_to_win: f.how_to_win.value,
              });
              closeModal();
              showToast(`Modificador de ${m.name} atualizado.`, "success");
              await refreshApp();
            } catch (err) {
              showToast(err.message || "Erro ao salvar chefe.", "error");
            }
          });
        },
      });
    }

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
        if (!w || !window.confirm(`Excluir "${w.label}" e todas as suas pontuações?`)) return;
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
  // ABA 3: DECKS (SELETOR VISUAL 3/3/3 + VÍNCULO DECK-CHEFE COM DRAG-AND-DROP)
  // =========================================================================
  if (rememberedAdminTab === "decks") {
    let workingDeckIds = bossDecks
      .filter((bd) => bd.boss_id === rememberedBossIdForDecks)
      .sort((a, b) => a.priority - b.priority)
      .map((bd) => bd.deck_id)
      .filter((id) => deckMap.has(id));

    mount.innerHTML = `
      <div class="page-section">
        <!-- Vínculo e prioridade por chefe -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Vincular Decks ao Chefe</h2>
              <p class="card-muted">Arraste ou use ↑ / ↓ para definir a prioridade exibida na Corrida.</p>
            </div>
            <select id="admin-link-boss-select" class="select" style="width:auto; min-width:260px;">
              ${bosses
                .map((b) => {
                  const w = weekMap.get(b.week_id);
                  const m = bossMeta(b.boss_key);
                  return `<option value="${escapeHtml(b.id)}" ${
                    b.id === rememberedBossIdForDecks ? "selected" : ""
                  }>${escapeHtml(w ? w.label : "")} · ${m.shortName} (${escapeHtml(
                    b.modifier_name
                  )})</option>`;
                })
                .join("")}
            </select>
          </div>

          <div class="toolbar" style="margin-bottom:0.85rem;">
            <select id="add-deck-to-boss-select" class="select" style="flex:1 1 240px;"></select>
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

        <!-- Biblioteca de Decks 3-5-8 -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Decks 3–5–8 (${decks.length})</h2>
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-deck">${icon(
              "plus",
              14
            )} Novo Deck</button>
          </div>

          <div style="display:flex; flex-direction:column; gap:0.9rem;">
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
                ${renderDeckNineRow(d, cardMap)}
                <p class="card-muted" style="font-size:0.82rem;">${escapeHtml(d.strategy)}</p>
              </div>
            `
              )
              .join("")}
          </div>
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
          ? `<option value="">Todos os decks já vinculados</option>`
          : available
              .map(
                (d) =>
                  `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${tierLabel(
                    d.tier
                  )})</option>`
              )
              .join("");

      if (!workingDeckIds.length) {
        sortableMount.innerHTML = `<div class="empty-state">Nenhum deck vinculado a este chefe.</div>`;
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
      showToast("Prioridade dos decks salva para este chefe.", "success");
      await refreshApp();
    });

    // Modal de CRUD de Deck com seletor visual por custo (3/3/3) do catálogo de 79 cartas
    function openDeckModal(deck = null) {
      const picked = {
        3: new Set(deck?.cards_cost3 || []),
        5: new Set(deck?.cards_cost5 || []),
        8: new Set(deck?.cards_cost8 || []),
      };
      let pickerCost = 3;
      let pickerSearch = "";

      openModal({
        title: deck ? `Editar Deck — ${deck.name}` : "Novo Deck (3 + 3 + 3)",
        bodyHtml: `
          <form id="deck-modal-form" class="form-grid">
            <div class="form-grid cols-3">
              <div class="field">
                <label for="dk-name">Nome *</label>
                <input id="dk-name" name="name" class="input" required value="${escapeHtml(
                  deck?.name || ""
                )}" />
              </div>
              <div class="field">
                <label for="dk-tier">Tier</label>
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

            <!-- Seletor de 9 cartas por custo -->
            <div class="field">
              <label>Cartas do Deck (selecione exatamente 3 de cada custo)</label>
              <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem;">
                <div class="tabs" role="tablist">
                  <button type="button" class="tab-btn is-active" data-picker-cost="3">Custo 3 (<span id="cnt-c3">0</span>/3)</button>
                  <button type="button" class="tab-btn" data-picker-cost="5">Custo 5 (<span id="cnt-c5">0</span>/3)</button>
                  <button type="button" class="tab-btn" data-picker-cost="8">Custo 8 (<span id="cnt-c8">0</span>/3)</button>
                </div>
                <input id="picker-search-input" type="search" class="input" style="max-width:210px;" placeholder="Filtrar carta…" />
              </div>
              <div id="picker-list-mount" class="picker-list"></div>
              <span id="picker-validation-msg" class="field-hint"></span>
            </div>

            <div class="field">
              <label for="dk-strategy">Estratégia *</label>
              <textarea id="dk-strategy" name="strategy" class="textarea" style="min-height:60px;" required>${escapeHtml(
                deck?.strategy || ""
              )}</textarea>
            </div>

            <div class="field">
              <label for="dk-howto">Como jogar (passo a passo)</label>
              <textarea id="dk-howto" name="how_to_play" class="textarea" style="min-height:60px;">${escapeHtml(
                deck?.how_to_play || ""
              )}</textarea>
            </div>

            <div class="form-grid cols-2">
              <div class="field">
                <label for="dk-author">Autor</label>
                <input id="dk-author" name="author" class="input" value="${escapeHtml(
                  deck?.author || currentUser.nickname
                )}" />
              </div>
              <div class="field">
                <label for="dk-source">Fonte / faixa de pontuação</label>
                <input id="dk-source" name="source_note" class="input" value="${escapeHtml(
                  deck?.source_note || ""
                )}" placeholder="Ex.: 60K–95K em contas 350%+" />
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
              <button type="submit" class="btn btn-primary">Salvar Deck</button>
            </div>
          </form>
        `,
        onMount(dialog) {
          const listMount = dialog.querySelector("#picker-list-mount");
          const valMsg = dialog.querySelector("#picker-validation-msg");

          function renderPicker() {
            dialog.querySelector("#cnt-c3").textContent = String(picked[3].size);
            dialog.querySelector("#cnt-c5").textContent = String(picked[5].size);
            dialog.querySelector("#cnt-c8").textContent = String(picked[8].size);

            const q = pickerSearch.trim().toLowerCase();
            const cards = cardCatalog.filter(
              (c) =>
                c.cost === pickerCost &&
                (!q ||
                  c.name.toLowerCase().includes(q) ||
                  c.ability_text.toLowerCase().includes(q))
            );

            listMount.innerHTML = cards
              .map((c) => {
                const isPicked = picked[pickerCost].has(c.id);
                return `
                <button type="button" class="picker-chip-btn ${
                  isPicked ? "is-picked" : ""
                }" data-toggle-card="${escapeHtml(c.id)}" title="${escapeHtml(c.ability_text)}">
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    ${cardRoleEmoji(c.tags)} ${escapeHtml(c.name)}
                  </span>
                  <span class="badge badge-rarity-${escapeHtml(c.rarity)}" style="padding:0.05rem 0.35rem;">${
                  c.rarity
                }</span>
                </button>
              `;
              })
              .join("");

            listMount.querySelectorAll("[data-toggle-card]").forEach((btn) => {
              btn.addEventListener("click", () => {
                const cardId = btn.dataset.toggleCard;
                const set = picked[pickerCost];
                if (set.has(cardId)) {
                  set.delete(cardId);
                } else {
                  if (set.size >= 3) {
                    showToast(`Você já escolheu 3 cartas de custo ${pickerCost}. Remova uma antes.`, "warning");
                    return;
                  }
                  set.add(cardId);
                }
                renderPicker();
              });
            });

            const check = validateDeckCards(
              [...picked[3]],
              [...picked[5]],
              [...picked[8]],
              cardCatalog
            );
            valMsg.textContent = check.valid ? "✓ Composição 3 + 3 + 3 válida." : check.error;
            valMsg.style.color = check.valid
              ? "var(--brand-green-bright)"
              : "var(--status-warning-text)";
          }

          dialog.querySelectorAll("[data-picker-cost]").forEach((tab) => {
            tab.addEventListener("click", () => {
              pickerCost = Number(tab.dataset.pickerCost);
              dialog.querySelectorAll("[data-picker-cost]").forEach((t) => {
                t.classList.toggle("is-active", Number(t.dataset.pickerCost) === pickerCost);
              });
              renderPicker();
            });
          });

          dialog.querySelector("#picker-search-input")?.addEventListener("input", (e) => {
            pickerSearch = e.target.value;
            renderPicker();
          });

          renderPicker();

          dialog.querySelector("#deck-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              await repository.upsertDeck({
                id: deck?.id,
                name: f.name.value,
                tier: f.tier.value,
                difficulty: f.difficulty.value,
                cards_cost3: [...picked[3]],
                cards_cost5: [...picked[5]],
                cards_cost8: [...picked[8]],
                strategy: f.strategy.value,
                how_to_play: f.how_to_play.value,
                author: f.author.value,
                source_note: f.source_note.value,
              });
              closeModal();
              showToast("Deck salvo com sucesso.", "success");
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
        if (!d || !window.confirm(`Excluir o deck "${d.name}"?`)) return;
        await repository.deleteDeck(d.id);
        showToast("Deck excluído.", "warning");
        await refreshApp();
      });
    });
    return;
  }

  // =========================================================================
  // ABA 4: JOGADORES (3 ADMINS BASE + POWER % + TROFÉUS)
  // =========================================================================
  if (rememberedAdminTab === "players") {
    mount.innerHTML = `
      <div class="page-section">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${icon("shield", 16)} Administradores Base (${adminUsers.length})</h2>
              <p class="card-muted">Mesmo nível de acesso administrativo total no painel.</p>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.55rem;">
            ${adminUsers
              .map(
                (a) => `
              <div class="deck-card" style="flex:1 1 200px; padding:0.75rem 0.9rem; flex-direction:row; align-items:center; justify-content:space-between;">
                <div>
                  <strong>${escapeHtml(a.nickname)}</strong>
                  <div class="card-muted mono" style="font-size:0.74rem;">Power ${a.account_power_pct}% · ${roleLabel(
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
            <h2 class="card-title">Membros do Clube (${players.length})</h2>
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
                  <th>Troféus</th>
                  <th>Power %</th>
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
                    <td class="mono">${formatNumber(p.trophies)}</td>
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
        </div>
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
            <div class="form-grid cols-3">
              <div class="field">
                <label for="pl-role">Cargo</label>
                <select id="pl-role" name="role" class="select">
                  <option value="membro" ${!player || player.role === "membro" ? "selected" : ""}>Membro</option>
                  <option value="co_lider" ${player?.role === "co_lider" ? "selected" : ""}>Co-líder (Admin)</option>
                  <option value="lider" ${player?.role === "lider" ? "selected" : ""}>Admin (Total)</option>
                </select>
              </div>
              <div class="field">
                <label for="pl-trophies">Troféus</label>
                <input id="pl-trophies" name="trophies" type="number" min="0" class="input mono" required value="${escapeHtml(
                  player?.trophies ?? 700
                )}" />
              </div>
              <div class="field">
                <label for="pl-power">Power da Conta (%)</label>
                <input id="pl-power" name="account_power_pct" type="number" min="100" max="5000" class="input mono" required value="${escapeHtml(
                  player?.account_power_pct ?? 280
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
          dialog.querySelector("#player-modal-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              await repository.upsertPlayer({
                id: player?.id,
                nickname: f.nickname.value,
                role: f.role.value,
                trophies: Number(f.trophies.value),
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
  // ABA 5: CONFIGURAÇÕES DO CLUBE & BACKUP (JSON / CSV)
  // =========================================================================
  mount.innerHTML = `
    <div class="page-section">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Parâmetros Configuráveis do Clube</h2>
            <p class="card-muted">Ajuste conforme as regras oficiais definidas com a liderança.</p>
          </div>
        </div>

        <form id="club-settings-form" class="form-grid">
          <div class="form-grid cols-3">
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
            <div class="field">
              <label for="cfg-min-k">Meta semanal padrão (K)</label>
              <input id="cfg-min-k" name="default_min_week_points_k" type="number" min="0" step="5" class="input mono" value="${escapeHtml(
                clubSettings.default_min_week_points_k
              )}" />
            </div>
          </div>

          <div class="field">
            <label for="cfg-rank-note">Regra de ranking do clube</label>
            <input id="cfg-rank-note" name="ranking_rule_note" class="input" value="${escapeHtml(
              clubSettings.ranking_rule_note || ""
            )}" />
          </div>

          <div>
            <button type="submit" class="btn btn-green btn-sm">Salvar configurações</button>
          </div>
        </form>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${icon("download", 16)} Exportar Dados</h2>
          </div>
          <p class="card-muted" style="margin-bottom:1rem;">
            Backup completo em JSON ou planilhas CSV para Excel/Google Sheets.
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
          <div class="field" style="margin-bottom:0.85rem;">
            <label for="import-json-file">Restaurar backup JSON</label>
            <input id="import-json-file" type="file" accept="application/json,.json" class="input" />
          </div>
          <button type="button" class="btn btn-danger btn-sm" id="btn-reset-demo">
            Restaurar dados iniciais
          </button>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#club-settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    await repository.updateClubSettings({
      member_limit: Number(f.member_limit.value) || 50,
      attempts_per_boss: Number(f.attempts_per_boss.value) || 3,
      default_min_week_points_k: Number(f.default_min_week_points_k.value) || 150,
      ranking_rule_note: f.ranking_rule_note.value.trim(),
    });
    showToast("Configurações do clube atualizadas.", "success");
    await refreshApp();
  });

  mount.querySelector("#btn-export-json")?.addEventListener("click", async () => {
    const data = await repository.exportAllData();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `olimpiabr-corrida-${stamp}.json`,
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
      "trophies",
      "account_power_pct",
      "active",
      "beetlejuice_k",
      "queen_wasp_k",
      "golden_beetle_k",
      "week_total_k",
      "accumulated_k",
      "last_update",
    ];
    const lines = [
      header.join(","),
      ...playerStats.map((p) =>
        [
          p.id,
          p.nickname,
          p.role,
          p.trophies,
          p.account_power_pct,
          p.active,
          p.bossScores.capn_beetlejuice,
          p.bossScores.queen_wasp,
          p.bossScores.golden_beetle,
          p.currentWeekTotalK,
          p.totalAccumulatedK,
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
      "week_label",
      "boss_name",
      "points_k",
      "deck_name",
      "hp_lost_note",
      "note",
      "screenshot_url",
      "status",
      "created_at",
    ];
    const lines = [
      header.join(","),
      ...scoreEntries.map((s) => {
        const pl = playerMap.get(s.player_id);
        const b = bossMap.get(s.boss_id);
        const w = b ? weekMap.get(b.week_id) : null;
        const m = b ? bossMeta(b.boss_key) : null;
        const dk = s.deck_id ? deckMap.get(s.deck_id) : null;
        return [
          s.id,
          pl?.nickname || "",
          w?.label || "",
          m?.name || "",
          s.points_k,
          dk?.name || "",
          s.hp_lost_note || "",
          s.note || "",
          s.screenshot_url || "",
          s.status,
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
      showToast(err.message || "JSON inválido.", "error");
    } finally {
      e.target.value = "";
    }
  });

  mount.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
    if (!window.confirm("Restaurar os 20 jogadores, 79 cartas, 3 semanas e 6 decks iniciais?")) {
      return;
    }
    await repository.resetDemoData();
    showToast("Dados iniciais restaurados.", "info");
    await refreshApp();
  });
}
