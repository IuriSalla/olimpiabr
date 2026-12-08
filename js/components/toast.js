/**
 * Componente de notificações (Toasts) acessível via aria-live.
 */

import { escapeHtml } from "../utils/sanitize.js";
import { icon } from "./icons.js";

const ICON_BY_TYPE = {
  success: "check",
  error: "x",
  warning: "alert",
  info: "flame",
};

/**
 * Exibe uma mensagem toast temporária.
 * @param {string} message
 * @param {'success'|'error'|'warning'|'info'} [type='info']
 * @param {number} [durationMs=3600]
 */
export function showToast(message, type = "info", durationMs = 3600) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.innerHTML = `
    <span style="display:inline-flex; flex-shrink:0;">${icon(ICON_BY_TYPE[type] || "flame", 16)}</span>
    <span>${escapeHtml(message)}</span>
    <button type="button" class="toast-close" aria-label="Fechar notificação">&times;</button>
  `;

  const remove = () => {
    if (toast.isConnected) toast.remove();
  };

  toast.querySelector(".toast-close")?.addEventListener("click", remove);
  container.appendChild(toast);

  if (durationMs > 0) {
    setTimeout(remove, durationMs);
  }
}
