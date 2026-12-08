/**
 * Tela de Login limpa [Jogador | Admin].
 * - Jogador: escolhe ou informa o apelido e entra direto no painel enxuto.
 * - Admin: 1 conta administrativa protegida por senha (validada via repository.verifyAdminPassword).
 */

import { repository } from "../data/repository.js";
import { isAdmin } from "../utils/permissions.js";
import { escapeHtml } from "../utils/sanitize.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let loginTab = "player";

export async function renderLoginPage(container, { onLoggedIn }) {
  const players = await repository.getPlayers();
  const activeAdmins = players.filter((p) => isAdmin(p));
  const activeMembers = players.filter((p) => !isAdmin(p) && p.active);

  function render() {
    container.innerHTML = `
      <section class="login-shell">
        <div class="login-card">
          <div class="login-brand">
            <span class="brand-emblem" style="width:44px; height:44px; border-radius:12px;">
              ${icon("flame", 22)}
            </span>
            <h1 style="font-size:1.45rem;">Olímpia BR</h1>
            <p class="card-muted">Corrida do Clube · Plants on Fire</p>
          </div>

          <div class="login-mode-tabs" role="tablist" aria-label="Tipo de acesso">
            <button
              type="button"
              role="tab"
              aria-selected="${loginTab === "player" ? "true" : "false"}"
              class="login-mode-btn ${loginTab === "player" ? "is-active" : ""}"
              data-login-tab="player"
            >
              Jogador
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${loginTab === "admin" ? "true" : "false"}"
              class="login-mode-btn ${loginTab === "admin" ? "is-active" : ""}"
              data-login-tab="admin"
            >
              Admin
            </button>
          </div>

          ${
            loginTab === "player"
              ? `
            <form id="player-login-form" class="form-grid">
              ${
                activeMembers.length > 0
                  ? `
                <div class="field">
                  <label for="login-player-select">Escolha seu apelido</label>
                  <select id="login-player-select" name="player_id" class="select">
                    ${activeMembers
                      .map(
                        (m) =>
                          `<option value="${escapeHtml(m.id)}">${escapeHtml(m.nickname)}</option>`
                      )
                      .join("")}
                    <option value="__new__">+ Entrar com outro apelido…</option>
                  </select>
                </div>
              `
                  : ""
              }

              <div class="field" id="new-nick-wrap" ${activeMembers.length > 0 ? "hidden" : ""}>
                <label for="login-new-nick">Seu apelido no jogo</label>
                <input
                  id="login-new-nick"
                  name="new_nickname"
                  type="text"
                  maxlength="28"
                  class="input"
                  placeholder="Digite seu apelido…"
                />
              </div>

              <button type="submit" class="btn btn-primary" style="width:100%;">
                Entrar como Jogador
              </button>
            </form>
          `
              : `
            <form id="admin-login-form" class="form-grid">
              ${
                activeAdmins.length > 1
                  ? `
                <div class="field">
                  <label for="login-admin-select">Conta administrativa</label>
                  <select id="login-admin-select" name="admin_id" class="select">
                    ${activeAdmins
                      .map(
                        (a) =>
                          `<option value="${escapeHtml(a.id)}">${escapeHtml(a.nickname)}</option>`
                      )
                      .join("")}
                  </select>
                </div>
              `
                  : activeAdmins.length === 1
                  ? `
                <input type="hidden" name="admin_id" value="${escapeHtml(activeAdmins[0].id)}" />
                <div class="rank-item" style="justify-content:flex-start; gap:0.6rem;">
                  ${icon("shield", 16)}
                  <div>
                    <strong>${escapeHtml(activeAdmins[0].nickname)}</strong>
                    <div class="card-muted" style="font-size:0.74rem;">Administrador do clube</div>
                  </div>
                </div>
              `
                  : `<div class="alert alert-danger">Nenhum administrador ativo cadastrado.</div>`
              }

              <div class="field">
                <label for="login-admin-password">Senha de Admin</label>
                <input
                  id="login-admin-password"
                  name="password"
                  type="password"
                  required
                  autocomplete="current-password"
                  class="input"
                  placeholder="Digite a senha de admin…"
                />
              </div>

              <button type="submit" class="btn btn-primary" style="width:100%;" ${
                activeAdmins.length === 0 ? "disabled" : ""
              }>
                Entrar como Admin
              </button>
            </form>
          `
          }
        </div>
      </section>
    `;

    container.querySelectorAll("[data-login-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        loginTab = btn.dataset.loginTab;
        render();
      });
    });

    const selectEl = container.querySelector("#login-player-select");
    const newWrap = container.querySelector("#new-nick-wrap");
    selectEl?.addEventListener("change", () => {
      if (newWrap) newWrap.hidden = selectEl.value !== "__new__";
    });

    container.querySelector("#player-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const selected = f.player_id ? f.player_id.value : "__new__";

      try {
        let targetId = selected;
        if (selected === "__new__") {
          const nick = (f.new_nickname?.value || "").trim();
          if (!nick) {
            showToast("Digite seu apelido para entrar.", "error");
            f.new_nickname?.focus();
            return;
          }
          const existing = players.find(
            (p) => p.nickname.toLowerCase() === nick.toLowerCase()
          );
          if (existing) {
            targetId = existing.id;
          } else {
            const created = await repository.upsertPlayer({
              nickname: nick,
              role: "membro",
              trophies: 550,
              account_power_pct: 200,
              active: true,
            });
            targetId = created.id;
          }
        }

        await repository.setCurrentSessionPlayerId(targetId);
        showToast("Bem-vindo ao painel do clube!", "success", 2200);
        await onLoggedIn("player");
      } catch (err) {
        showToast(err.message || "Não foi possível entrar.", "error");
      }
    });

    container.querySelector("#admin-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const adminId = f.admin_id?.value;
      const password = f.password?.value || "";

      if (!adminId) return;

      try {
        const ok = await repository.verifyAdminPassword(password);
        if (!ok) {
          showToast("Senha de administrador incorreta.", "error");
          f.password.value = "";
          f.password.focus();
          return;
        }
        await repository.setCurrentSessionPlayerId(adminId);
        showToast("Sessão administrativa iniciada.", "success", 2200);
        await onLoggedIn("admin");
      } catch (err) {
        showToast(err.message || "Erro ao validar senha.", "error");
      }
    });
  }

  render();
}
