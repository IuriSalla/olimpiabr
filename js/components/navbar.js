/**
 * Cabeçalho limpo + navegação mobile inferior + seletor agrupado de sessão mock.
 */

import { escapeHtml, roleLabel } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "./icons.js";

const NAV_ITEMS = [
  { route: "home", label: "Início", iconName: "home" },
  { route: "players", label: "Jogadores", iconName: "users" },
  { route: "phases", label: "Fases", iconName: "layers" },
  { route: "player", label: "Meu Painel", iconName: "user" },
  { route: "admin", label: "Admin", iconName: "shield", isAdminTab: true },
];

export function renderNavigation({
  activeRoute,
  players,
  currentUser,
  pendingCount = 0,
  onSwitchUser,
}) {
  const headerEl = document.getElementById("app-header");
  const mobileNavEl = document.getElementById("mobile-nav");
  if (!headerEl || !mobileNavEl) return;

  const userIsAdmin = isAdmin(currentUser);
  const admins = players.filter((p) => isAdmin(p));
  const members = players.filter((p) => !isAdmin(p));

  const renderOptions = (list) =>
    list
      .map((p) => {
        const selected = currentUser && p.id === currentUser.id ? "selected" : "";
        const suffix = p.active ? "" : " (Inativo)";
        return `<option value="${escapeHtml(p.id)}" ${selected}>${escapeHtml(
          p.nickname
        )} · ${escapeHtml(roleLabel(p.role))}${suffix}</option>`;
      })
      .join("");

  const desktopLinksHtml = NAV_ITEMS.map((item) => {
    const isActive = activeRoute === item.route;
    const badge =
      item.isAdminTab && userIsAdmin && pendingCount > 0
        ? `<span class="nav-badge" aria-label="${pendingCount} pendentes">${pendingCount}</span>`
        : "";
    const iconName = item.isAdminTab && !userIsAdmin ? "lock" : item.iconName;
    return `
      <a
        href="#/${item.route}"
        class="nav-link ${item.isAdminTab ? "nav-admin" : ""} ${isActive ? "is-active" : ""}"
        aria-current="${isActive ? "page" : "false"}"
      >
        ${icon(iconName, 15)}
        <span>${item.label}</span>
        ${badge}
      </a>
    `;
  }).join("");

  const dotClass = !currentUser?.active
    ? "is-inactive"
    : userIsAdmin
    ? "is-admin"
    : "";

  headerEl.innerHTML = `
    <div class="header-inner">
      <a href="#/home" class="brand-link" aria-label="Olímpia BR — Página inicial">
        <span class="brand-emblem">${icon("flame", 18)}</span>
        <span>
          <span class="brand-title">Olímpia BR</span>
          <span class="brand-subtitle">Plants On Fire</span>
        </span>
      </a>

      <nav class="desktop-nav" aria-label="Navegação principal">
        ${desktopLinksHtml}
      </nav>

      <!-- PONTO DE MIGRAÇÃO SUPABASE AUTH -->
      <div class="session-switcher" title="Alternar usuário simulado (mock)">
        <span class="session-dot ${dotClass}" aria-hidden="true"></span>
        <label for="mock-session-select" class="sr-only">Entrar como jogador</label>
        <select id="mock-session-select" class="session-select" aria-label="Entrar como jogador">
          <optgroup label="Administradores (${admins.length})">
            ${renderOptions(admins)}
          </optgroup>
          <optgroup label="Membros (${members.length})">
            ${renderOptions(members)}
          </optgroup>
        </select>
      </div>
    </div>
  `;

  mobileNavEl.innerHTML = NAV_ITEMS.map((item) => {
    const isActive = activeRoute === item.route;
    const iconName = item.isAdminTab && !userIsAdmin ? "lock" : item.iconName;
    const dot =
      item.isAdminTab && userIsAdmin && pendingCount > 0
        ? `<span class="mobile-nav-dot" aria-label="${pendingCount} pendentes">${pendingCount}</span>`
        : "";
    return `
      <a
        href="#/${item.route}"
        class="mobile-nav-item ${item.isAdminTab ? "nav-admin" : ""} ${isActive ? "is-active" : ""}"
        aria-current="${isActive ? "page" : "false"}"
      >
        ${icon(iconName, 19)}
        <span>${item.label}</span>
        ${dot}
      </a>
    `;
  }).join("");

  document.getElementById("mock-session-select")?.addEventListener("change", (e) => {
    onSwitchUser(e.target.value);
  });
}
