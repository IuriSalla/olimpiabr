/**
 * Tela de Login limpa [Jogador | Admin].
 * - Jogador:
 *   1) Escolhe seu perfil e clica em "Entrar como Jogador".
 *   2) Se for o 1º acesso (sem e-mail vinculado), informa e confirma seu e-mail padrão.
 *   3) Recebe um código OTP no e-mail e digita o código/PIN para liberar a conta.
 * - Admin: conta administrativa protegida por senha.
 */

import { repository } from "../data/repository.js";
import { isAdmin } from "../utils/permissions.js";
import { escapeHtml, isValidEmail, maskEmail } from "../utils/sanitize.js";
import { showToast } from "../components/toast.js";
import { icon } from "../components/icons.js";

let loginTab = "player";

export async function renderLoginPage(container, { onLoggedIn }) {
  const players = await repository.getPlayers();
  const activeAdmins = players.filter((p) => isAdmin(p));
  const activeMembers = players.filter((p) => !isAdmin(p) && p.active);

  // Estado do fluxo de login do jogador: 'select' | 'setup_email' | 'verify_code'
  let playerStep = "select";
  let selectedPlayer = activeMembers[0] || null;
  let pendingEmail = "";
  let isFirstAccess = false;
  let resendCooldown = 0;
  let cooldownTimer = null;

  function clearCooldown() {
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
  }

  function startResendCooldown(seconds = 60) {
    clearCooldown();
    resendCooldown = seconds;
    cooldownTimer = setInterval(() => {
      resendCooldown = Math.max(0, resendCooldown - 1);
      const btn = container.querySelector("#btn-resend-otp");
      if (btn) {
        btn.disabled = resendCooldown > 0;
        btn.textContent =
          resendCooldown > 0 ? `Reenviar código (${resendCooldown}s)` : "Reenviar código";
      }
      if (resendCooldown <= 0) clearCooldown();
    }, 1000);
  }

  function renderPlayerContent() {
    if (activeMembers.length === 0) {
      return `<div class="empty-state" style="padding:1rem 0;">Nenhum jogador cadastrado ainda. Peça ao administrador para cadastrar seu perfil.</div>`;
    }

    if (playerStep === "setup_email" && selectedPlayer) {
      return `
        <form id="player-email-setup-form" class="form-grid">
          <div class="rank-item" style="justify-content:space-between;">
            <div>
              <strong>${escapeHtml(selectedPlayer.nickname)}</strong>
              <div class="card-muted" style="font-size:0.74rem;">Primeiro acesso · vincule seu e-mail</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-back-select">Trocar</button>
          </div>

          <div class="field">
            <label for="setup-email">Seu e-mail padrão *</label>
            <input
              id="setup-email"
              name="email"
              type="email"
              required
              autocomplete="email"
              class="input"
              placeholder="voce@email.com"
            />
          </div>

          <div class="field">
            <label for="setup-email-confirm">Confirme seu e-mail *</label>
            <input
              id="setup-email-confirm"
              name="email_confirm"
              type="email"
              required
              autocomplete="email"
              class="input"
              placeholder="Repita seu e-mail"
            />
            <span class="field-hint">Este e-mail será usado para receber seu código de acesso sempre que precisar entrar.</span>
          </div>

          <button type="submit" class="btn btn-primary" id="btn-send-first-otp" style="width:100%;">
            Enviar código para meu e-mail
          </button>
        </form>
      `;
    }

    if (playerStep === "verify_code" && selectedPlayer) {
      return `
        <form id="player-otp-verify-form" class="form-grid">
          <div class="rank-item" style="justify-content:space-between;">
            <div>
              <strong>${escapeHtml(selectedPlayer.nickname)}</strong>
              <div class="card-muted" style="font-size:0.74rem;">
                Código enviado para <strong>${escapeHtml(maskEmail(pendingEmail))}</strong>
              </div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-back-select">Voltar</button>
          </div>

          <div class="field">
            <label for="otp-code-input">Código / PIN recebido no e-mail *</label>
            <input
              id="otp-code-input"
              name="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="8"
              required
              class="input mono"
              style="text-align:center; font-size:1.3rem; letter-spacing:0.25em; font-weight:700;"
              placeholder="000000"
            />
            <span class="field-hint">
              ${
                isFirstAccess
                  ? "Verifique sua caixa de entrada ou spam. Ao confirmar, este e-mail ficará vinculado à sua conta."
                  : "Verifique sua caixa de entrada ou spam para pegar o código de acesso."
              }
            </span>
          </div>

          <button type="submit" class="btn btn-green" id="btn-confirm-otp" style="width:100%;">
            Confirmar código e entrar
          </button>

          <button
            type="button"
            class="btn btn-ghost btn-sm"
            id="btn-resend-otp"
            ${resendCooldown > 0 ? "disabled" : ""}
            style="width:100%;"
          >
            ${resendCooldown > 0 ? `Reenviar código (${resendCooldown}s)` : "Reenviar código"}
          </button>
        </form>
      `;
    }

    // Passo padrão: escolher perfil
    return `
      <form id="player-select-form" class="form-grid">
        <div class="field">
          <label for="login-player-select">Escolha seu perfil</label>
          <select id="login-player-select" name="player_id" class="select">
            ${activeMembers
              .map(
                (m) => `
              <option value="${escapeHtml(m.id)}" ${
                  selectedPlayer && m.id === selectedPlayer.id ? "selected" : ""
                }>${escapeHtml(m.nickname)}${m.email ? "" : " (1º acesso)"}</option>
            `
              )
              .join("")}
          </select>
        </div>

        <button type="submit" class="btn btn-primary" id="btn-player-continue" style="width:100%;">
          Entrar como Jogador
        </button>
      </form>
    `;
  }

  function render() {
    container.innerHTML = `
      <section class="login-shell">
        <div class="login-card">
          <div class="login-brand">
            <div class="clan-emblem-lg">
              <img src="./assets/clan-emblem.jpg" alt="Escudo do clã Olímpia BR" />
            </div>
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
              ? renderPlayerContent()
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
                    <div class="card-muted" style="font-size:0.74rem;">Administrador do painel</div>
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
        playerStep = "select";
        clearCooldown();
        render();
      });
    });

    container.querySelector("#btn-back-select")?.addEventListener("click", () => {
      playerStep = "select";
      pendingEmail = "";
      clearCooldown();
      render();
    });

    // Passo 1: Escolher perfil -> se não tem e-mail, pede e-mail; se já tem, envia código OTP
    container.querySelector("#player-select-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const targetId = e.currentTarget.player_id?.value;
      const found = activeMembers.find((m) => m.id === targetId);
      if (!found) return;
      selectedPlayer = found;

      if (!found.email) {
        isFirstAccess = true;
        playerStep = "setup_email";
        render();
        container.querySelector("#setup-email")?.focus();
        return;
      }

      const btn = container.querySelector("#btn-player-continue");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Enviando código…";
      }

      try {
        await repository.requestPlayerEmailOtp(found.email);
        isFirstAccess = false;
        pendingEmail = found.email;
        playerStep = "verify_code";
        startResendCooldown(60);
        showToast(`Código enviado para ${maskEmail(found.email)}!`, "success");
        render();
        container.querySelector("#otp-code-input")?.focus();
      } catch (err) {
        showToast(err.message || "Não foi possível enviar o código.", "error");
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Entrar como Jogador";
        }
      }
    });

    // Passo 2 (1º acesso): Informar e confirmar e-mail -> envia OTP
    container.querySelector("#player-email-setup-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const email1 = f.email.value.trim().toLowerCase();
      const email2 = f.email_confirm.value.trim().toLowerCase();

      if (!isValidEmail(email1)) {
        showToast("Digite um endereço de e-mail válido.", "error");
        f.email.focus();
        return;
      }
      if (email1 !== email2) {
        showToast("Os dois e-mails digitados não são iguais.", "error");
        f.email_confirm.focus();
        return;
      }

      const duplicate = players.find(
        (p) => p.id !== selectedPlayer.id && p.email && p.email.toLowerCase() === email1
      );
      if (duplicate) {
        showToast("Este e-mail já está em uso por outro jogador do clube.", "error");
        return;
      }

      const btn = container.querySelector("#btn-send-first-otp");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Enviando código…";
      }

      try {
        await repository.requestPlayerEmailOtp(email1);
        pendingEmail = email1;
        playerStep = "verify_code";
        startResendCooldown(60);
        showToast(`Código enviado para ${maskEmail(email1)}!`, "success");
        render();
        container.querySelector("#otp-code-input")?.focus();
      } catch (err) {
        showToast(err.message || "Falha ao enviar código de verificação.", "error");
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Enviar código para meu e-mail";
        }
      }
    });

    // Passo 3: Validar código OTP -> autentica e vincula o e-mail ao jogador
    container.querySelector("#player-otp-verify-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = e.currentTarget.code.value.trim();
      const btn = container.querySelector("#btn-confirm-otp");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Validando código…";
      }

      try {
        await repository.verifyPlayerEmailOtp({
          playerId: selectedPlayer.id,
          email: pendingEmail,
          code,
        });
        clearCooldown();
        showToast(`Bem-vindo, ${selectedPlayer.nickname}!`, "success", 2400);
        await onLoggedIn("player");
      } catch (err) {
        showToast(err.message || "Código inválido ou expirado.", "error");
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Confirmar código e entrar";
        }
      }
    });

    container.querySelector("#btn-resend-otp")?.addEventListener("click", async () => {
      if (resendCooldown > 0 || !pendingEmail) return;
      try {
        await repository.requestPlayerEmailOtp(pendingEmail);
        startResendCooldown(60);
        showToast(`Novo código enviado para ${maskEmail(pendingEmail)}!`, "info");
      } catch (err) {
        showToast(err.message || "Aguarde antes de reenviar.", "error");
      }
    });

    // Login Admin (senha)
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

  return () => {
    clearCooldown();
  };
}
