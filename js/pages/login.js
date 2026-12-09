/**
 * Tela Inicial / Acesso — Olímpia BR (100% Português BR).
 *
 * Comportamento guiado pela feature flag `enable_player_auth`:
 * - DESABILITADA (padrão): exibe dois botões diretos [Jogador] e [Administrador].
 *   Clicar em [Jogador] acessa imediatamente os Bosses da Semana e Decks (sem login).
 *   Clicar em [Administrador] abre o login de Admin (usuário padrão + senha).
 * - HABILITADA: [Jogador] exige escolha do perfil + senha definida no 1º acesso
 *   (Admin pode limpar a senha do jogador no painel para ele redefinir).
 */

import { repository } from "../data/repository.js";
import { escapeHtml } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

export async function renderLoginPage(container, { onLoggedIn }) {
  const [players, settings] = await Promise.all([
    repository.getPlayers(),
    repository.getClubSettings(),
  ]);

  const enablePlayerAuth = Boolean(settings.enable_player_auth);
  const memberPlayers = players.filter((p) => !isAdmin(p) && p.active);
  const adminPlayers = players.filter((p) => isAdmin(p) && p.active);
  const defaultAdmin = adminPlayers[0] || null;

  // 'choice' (modo livre: [Jogador] | [Administrador]), 'player' (quando auth ativa), 'admin'
  let activeMode = enablePlayerAuth ? "player" : "choice";
  // Fluxo interno quando enable_player_auth = true: 'select' | 'first_password' | 'enter_password'
  let playerStep = "select";
  let selectedPlayerId = memberPlayers[0]?.id || "";
  let isBusy = false;

  function getSelectedPlayer() {
    return memberPlayers.find((p) => p.id === selectedPlayerId) || null;
  }

  function renderAdminFormHtml() {
    return `
      <form id="login-admin-form" class="form-grid">
        <div class="alert alert-info" style="font-size:0.82rem;">
          ${icon("shield", 15)}
          <span>Acesso exclusivo da administração para gerenciar chefes, decks, aprovações e configurações.</span>
        </div>

        <div class="field">
          <label for="login-admin-select">Administrador</label>
          <select id="login-admin-select" name="player_id" class="select" required>
            ${
              adminPlayers.length === 0
                ? `<option value="">Nenhum administrador ativo</option>`
                : adminPlayers
                    .map(
                      (p) => `
                  <option value="${escapeHtml(p.id)}" ${
                        defaultAdmin && p.id === defaultAdmin.id ? "selected" : ""
                      }>
                    ${escapeHtml(p.nickname)} · Administrador do painel
                  </option>
                `
                    )
                    .join("")
            }
          </select>
        </div>

        <div class="field">
          <label for="login-admin-pass">Senha de administrador</label>
          <input
            id="login-admin-pass"
            name="password"
            type="password"
            class="input"
            required
            autocomplete="current-password"
            placeholder="Digite a senha de admin…"
          />
        </div>

        <button type="submit" class="btn btn-primary" style="width:100%;" ${
          adminPlayers.length === 0 ? "disabled" : ""
        }>
          ${icon("lock", 15)} Entrar como Administrador
        </button>

        ${
          !enablePlayerAuth
            ? `
          <button type="button" class="btn btn-ghost btn-sm" id="btn-back-choice" style="width:100%;">
            ${icon("arrowLeft", 14)} Voltar
          </button>
        `
            : ""
        }
      </form>
    `;
  }

  function renderPlayerAuthFlowHtml() {
    const selPlayer = getSelectedPlayer();

    if (playerStep === "first_password" && selPlayer) {
      return `
        <form id="login-player-first-pass-form" class="form-grid">
          <div class="alert alert-info" style="font-size:0.82rem;">
            ${icon("lock", 15)}
            <span>
              <strong>Primeiro acesso de ${escapeHtml(selPlayer.nickname)}:</strong>
              defina sua senha pessoal para proteger sua conta no clube.
            </span>
          </div>

          <div class="field">
            <label for="login-new-pass">Criar senha (mínimo 4 caracteres)</label>
            <input
              id="login-new-pass"
              name="password"
              type="password"
              minlength="4"
              class="input"
              required
              autocomplete="new-password"
              placeholder="Digite sua nova senha…"
            />
          </div>

          <div class="field">
            <label for="login-new-pass-confirm">Confirmar senha</label>
            <input
              id="login-new-pass-confirm"
              name="password_confirm"
              type="password"
              minlength="4"
              class="input"
              required
              autocomplete="new-password"
              placeholder="Repita sua senha…"
            />
          </div>

          <div style="display:flex; flex-direction:column; gap:0.5rem;">
            <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? "disabled" : ""}>
              ${icon("check", 15)} ${isBusy ? "Salvando senha…" : "Definir senha e entrar"}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-player-back" style="width:100%;">
              ${icon("arrowLeft", 14)} Trocar jogador
            </button>
          </div>
        </form>
      `;
    }

    if (playerStep === "enter_password" && selPlayer) {
      return `
        <form id="login-player-pass-form" class="form-grid">
          <div class="alert alert-info" style="font-size:0.82rem;">
            ${icon("user", 15)}
            <span>
              Entrando como <strong>${escapeHtml(selPlayer.nickname)}</strong>. Informe sua senha de acesso.
            </span>
          </div>

          <div class="field">
            <label for="login-player-pass">Sua senha</label>
            <input
              id="login-player-pass"
              name="password"
              type="password"
              class="input"
              required
              autocomplete="current-password"
              placeholder="Digite sua senha…"
            />
            <span class="field-hint">Esqueceu sua senha? Peça ao Administrador para limpar sua senha no painel.</span>
          </div>

          <div style="display:flex; flex-direction:column; gap:0.5rem;">
            <button type="submit" class="btn btn-primary" style="width:100%;" ${isBusy ? "disabled" : ""}>
              ${icon("lock", 15)} ${isBusy ? "Verificando…" : "Entrar como Jogador"}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-player-back" style="width:100%;">
              ${icon("arrowLeft", 14)} Trocar jogador
            </button>
          </div>
        </form>
      `;
    }

    return `
      <form id="login-player-select-form" class="form-grid">
        <div class="field">
          <label for="login-player-select">Selecione seu perfil</label>
          <select id="login-player-select" name="player_id" class="select" required>
            ${
              memberPlayers.length === 0
                ? `<option value="">Nenhum jogador cadastrado ainda</option>`
                : memberPlayers
                    .map(
                      (p) => `
                  <option value="${escapeHtml(p.id)}" ${
                        p.id === selectedPlayerId ? "selected" : ""
                      }>
                    ${escapeHtml(p.nickname)}${p.has_password ? "" : " (1º acesso)"}
                  </option>
                `
                    )
                    .join("")
            }
          </select>
        </div>

        <button
          type="submit"
          class="btn btn-primary"
          style="width:100%;"
          ${memberPlayers.length === 0 ? "disabled" : ""}
        >
          ${icon("arrowRight", 15)} Continuar
        </button>

        ${
          memberPlayers.length === 0
            ? `<p class="card-muted" style="font-size:0.8rem; text-align:center;">
                 Peça à liderança para cadastrar seu perfil na aba Admin → Jogadores.
               </p>`
            : ""
        }
      </form>
    `;
  }

  function renderView() {
    container.innerHTML = `
      <div class="login-shell">
        <section class="login-card">
          <div class="login-brand">
            <div class="clan-emblem-lg">
              <img src="./assets/clan-emblem.jpg" alt="Escudo Olímpia BR" />
            </div>
            <div>
              <h1 style="font-size:1.45rem; letter-spacing:-0.02em;">${escapeHtml(
                settings.club_name
              )}</h1>
              <p class="card-muted" style="font-size:0.84rem; margin-top:0.15rem;">
                Guerra de Clubes · Bosses da Semana & Decks
              </p>
            </div>
          </div>

          ${
            !enablePlayerAuth && activeMode === "choice"
              ? `
            <div style="display:flex; flex-direction:column; gap:0.75rem;">
              <p class="card-muted" style="font-size:0.85rem; text-align:center;">
                Escolha como deseja acessar o painel do clube:
              </p>
              <button
                type="button"
                id="btn-enter-guest-player"
                class="btn btn-primary"
                style="width:100%; padding:0.9rem 1.1rem; font-size:0.98rem;"
              >
                ${icon("user", 18)} Jogador
              </button>
              <button
                type="button"
                id="btn-open-admin-login"
                class="btn btn-secondary"
                style="width:100%; padding:0.85rem 1.1rem; font-size:0.94rem;"
              >
                ${icon("shield", 17)} Administrador
              </button>
              <p class="card-muted" style="font-size:0.76rem; text-align:center; margin-top:0.15rem;">
                Jogadores acessam direto os chefes da semana (Fases 1, 2 e 3), decks recomendados, catálogo e sugestões de decks.
              </p>
            </div>
          `
              : !enablePlayerAuth && activeMode === "admin"
              ? renderAdminFormHtml()
              : `
            <div class="role-switch" role="tablist" aria-label="Tipo de acesso">
              <button
                type="button"
                role="tab"
                class="role-switch-btn ${activeMode === "player" ? "is-active" : ""}"
                aria-selected="${activeMode === "player" ? "true" : "false"}"
                data-login-mode="player"
              >
                ${icon("user", 15)} Jogador
              </button>
              <button
                type="button"
                role="tab"
                class="role-switch-btn ${activeMode === "admin" ? "is-active" : ""}"
                aria-selected="${activeMode === "admin" ? "true" : "false"}"
                data-login-mode="admin"
              >
                ${icon("shield", 15)} Administrador
              </button>
            </div>

            ${activeMode === "player" ? renderPlayerAuthFlowHtml() : renderAdminFormHtml()}
          `
          }
        </section>
      </div>
    `;

    // Modo livre (enable_player_auth = false): botões diretos [Jogador] e [Administrador]
    container.querySelector("#btn-enter-guest-player")?.addEventListener("click", async () => {
      repository.setGuestPlayerMode(true);
      await onLoggedIn("guest");
    });

    container.querySelector("#btn-open-admin-login")?.addEventListener("click", () => {
      activeMode = "admin";
      renderView();
      container.querySelector("#login-admin-pass")?.focus();
    });

    container.querySelector("#btn-back-choice")?.addEventListener("click", () => {
      activeMode = "choice";
      renderView();
    });

    // Alternância [Jogador | Administrador] quando enable_player_auth = true
    container.querySelectorAll("[data-login-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeMode = btn.dataset.loginMode;
        playerStep = "select";
        renderView();
      });
    });

    container.querySelector("#btn-player-back")?.addEventListener("click", () => {
      playerStep = "select";
      renderView();
    });

    container.querySelector("#login-player-select")?.addEventListener("change", (e) => {
      selectedPlayerId = e.target.value;
    });

    // Etapa 1 (auth ativa): escolheu jogador
    container
      .querySelector("#login-player-select-form")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        selectedPlayerId = e.currentTarget.player_id.value;
        const player = getSelectedPlayer();
        if (!player) {
          showToast("Selecione um perfil de jogador.", "warning");
          return;
        }
        playerStep = player.has_password ? "enter_password" : "first_password";
        renderView();
        container
          .querySelector(player.has_password ? "#login-player-pass" : "#login-new-pass")
          ?.focus();
      });

    // Etapa 2a: 1º acesso -> definir senha
    container
      .querySelector("#login-player-first-pass-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const player = getSelectedPlayer();
        if (!player || isBusy) return;
        const pass = e.currentTarget.password.value.trim();
        const confirm = e.currentTarget.password_confirm.value.trim();
        if (pass.length < 4) {
          showToast("A senha precisa ter pelo menos 4 caracteres.", "error");
          return;
        }
        if (pass !== confirm) {
          showToast("As duas senhas não coincidem.", "error");
          return;
        }
        try {
          isBusy = true;
          renderView();
          await repository.setPlayerFirstPassword(player.id, pass);
          showToast(`Senha criada! Bem-vindo, ${player.nickname}!`, "success");
          await onLoggedIn("player");
        } catch (err) {
          showToast(err.message || "Erro ao definir senha.", "error");
          isBusy = false;
          renderView();
        }
      });

    // Etapa 2b: login com senha existente
    container
      .querySelector("#login-player-pass-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const player = getSelectedPlayer();
        if (!player || isBusy) return;
        const pass = e.currentTarget.password.value;
        try {
          isBusy = true;
          renderView();
          const ok = await repository.loginPlayerWithPassword(player.id, pass);
          if (!ok) {
            showToast("Senha incorreta. Tente novamente.", "error");
            isBusy = false;
            renderView();
            container.querySelector("#login-player-pass")?.focus();
            return;
          }
          showToast(`Bem-vindo, ${player.nickname}!`, "success");
          await onLoggedIn("player");
        } catch (err) {
          showToast(err.message || "Erro ao entrar.", "error");
          isBusy = false;
          renderView();
        }
      });

    // Login de Administrador (mantém usuário padrão e senha existente)
    container
      .querySelector("#login-admin-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const adminId = f.player_id.value;
        const pass = f.password.value;
        if (!adminId) return;

        const ok = await repository.verifyAdminPassword(pass);
        if (!ok) {
          showToast("Senha de administrador incorreta.", "error");
          f.password.focus();
          return;
        }
        repository.setGuestPlayerMode(false);
        await repository.setCurrentSessionPlayerId(adminId);
        const admin = adminPlayers.find((p) => p.id === adminId);
        showToast(`Acesso Admin liberado (${admin?.nickname || "Admin"}).`, "success");
        await onLoggedIn("admin");
      });
  }

  renderView();
}
