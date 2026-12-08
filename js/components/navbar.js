/**
 * Cabeçalho limpo + alternador Dark/Light Mode + navegação mobile inferior (6 rotas)
 * + seletor agrupado de sessão mock.
 */

import { escapeHtml, roleLabel } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "./icons.js";

const NAV_ITEMS = [
  { route: "home", label: "Início", iconName: "home" },
  { route: "players", label: "Jogadores", iconName: "users" },
  { route: "race", label: "Corrida", iconName: "layers" },
  { route: "cards", label: "Cartas", iconName: "grid" },
  { route: "player", label: "Painel", iconName: "user" },
  { route: "admin", label: "Admin", iconName: "shield", isAdminTab: true },
];

export function getCurrentTheme() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function toggleTheme() {
  const next = getCurrentTheme() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("olimpiabr_theme", next);
  } catch (_) {}
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", next === "light" ? "#f4f7f5" : "#0a0f0c");
  }
  return next;
}

export function renderNavigation({
  activeRoute,
  players,
  currentUser,
  pendingCount = 0,
  onSwitchUser,
  onThemeChanged,
}) {
  const headerEl = document.getElementById("app-header");
  const mobileNavEl = document.getElementById("mobile-nav");
  if (!headerEl || !mobileNavEl) return;

  const userIsAdmin = isAdmin(currentUser);
  const admins = players.filter((p) => isAdmin(p));
  const members = players.filter((p) => !isAdmin(p));
  const theme = getCurrentTheme();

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
          <span class="brand-subtitle">Plants on Fire · Clube</span>
        </span>
      </a>

      <nav class="desktop-nav" aria-label="Navegação principal">
        ${desktopLinksHtml}
      </nav>

      <div class="header-controls">
        <button
          type="button"
          id="theme-toggle-btn"
          class="theme-toggle"
          title="${theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"}"
          aria-label="${theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"}"
        >
          ${icon(theme === "dark" ? "sun" : "moon", 16)}
        </button>

        <!-- PONTO DE MIGRAÇÃO SUPABASE AUTH -->
        <div class="session-switcher" title="Entrar como (sessão simulada no mock)">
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
        ${icon(iconName, 18)}
        <span>${item.label}</span>
        ${dot}
      </a>
    `;
  }).join("");

  document.getElementById("mock-session-select")?.addEventListener("change", (e) => {
    onSwitchUser(e.target.value);
  });

  document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
    const next = toggleTheme();
    if (typeof onThemeChanged === "function") onThemeChanged(next);
  });
}
