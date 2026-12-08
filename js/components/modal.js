/**
 * Modal acessível com fechamento via tecla Escape ou clique fora.
 */

import { escapeHtml } from "../utils/sanitize.js";

let activeCleanup = null;

export function closeModal() {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.hidden = true;
  root.innerHTML = "";
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

/**
 * Abre um modal com conteúdo HTML já sanitizado pelo chamador.
 * @param {{ title: string, bodyHtml: string, onMount?: (dialogEl: HTMLElement) => void }} options
 */
export function openModal({ title, bodyHtml, onMount }) {
  closeModal();

  const root = document.getElementById("modal-root");
  if (!root) return;

  const prevFocused = document.activeElement;

  root.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
      <div class="modal-header">
        <h2 id="modal-title-heading" style="font-size: 1.15rem;">${escapeHtml(title)}</h2>
        <button type="button" class="btn btn-ghost btn-icon" data-close-modal aria-label="Fechar modal">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;

  root.hidden = false;

  const dialog = root.querySelector(".modal-dialog");

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
    }
  };

  const onBackdropClick = (e) => {
    if (e.target === root) {
      closeModal();
    }
  };

  root.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeModal);
  });

  document.addEventListener("keydown", onKeyDown);
  root.addEventListener("click", onBackdropClick);

  activeCleanup = () => {
    document.removeEventListener("keydown", onKeyDown);
    root.removeEventListener("click", onBackdropClick);
    if (prevFocused && typeof prevFocused.focus === "function") {
      prevFocused.focus();
    }
  };

  if (typeof onMount === "function" && dialog) {
    onMount(dialog);
  }

  // Foca o primeiro campo ou botão dentro do modal
  const focusable = dialog?.querySelector(
    'input:not([type="hidden"]), select, textarea, button:not([data-close-modal])'
  );
  if (focusable) focusable.focus();
}
