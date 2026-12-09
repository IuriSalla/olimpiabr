/**
 * Cabeçalho de alta fluidez (zero recriação de DOM ao navegar entre abas):
 * - Só reconstroi o HTML do #app-header quando muda login/logout, feature flags ou tema.
 * - Em trocas de rota, apenas alterna a classe `.is-active` instantaneamente (0ms),
 *   sem recarregar a miniatura do clã nem causar flicker no banner.
 */

import { escapeHtml } from "../utils/sanitize.js";
import { isAdmin } from "../utils/permissions.js";
import { icon } from "./icons.js";

function buildNavItems({ userIsAdmin, featureFlags }) {
  const enableRanking = Boolean(featureFlags?.enableRanking);
  const enableScores = Boolean(featureFlags?.enableScores);

  if (userIsAdmin) {
    const items = [
      { route: "admin", label: "Admin", iconName: "shield", isAdminTab: true },
      { route: "race", label: "Chefes", iconName: "layers" },
      { route: "cards", label: "Catálogo", iconName: "grid" },
    ];
    if (enableRanking) {
      items.push({ route: "players", label: "Ranking", iconName: "users" });
      items.push({ route: "home", label: "Metas", iconName: "home" });
    }
    return items;
  }

  // Navegação do Jogador (visitante ou autenticado)
  const items = [
    { route: "race", label: "Chefes & Decks", iconName: "layers" },
    { route: "cards", label: "Catálogo", iconName: "grid" },
  ];
  if (enableScores) {
    items.push({ route: "player", label: "Lançar Pontos", iconName: "user" });
  }
  if (enableRanking) {
    items.push({ route: "players", label: "Ranking", iconName: "users" });
    items.push({ route: "home", label: "Metas", iconName: "home" });
  }
  return items;
}

let lastStructKey = null;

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

export function setActiveNavRoute(activeRoute) {
  document.querySelectorAll("[data-nav-route]").forEach((el) => {
    const isActive = el.dataset.navRoute === activeRoute;
    el.classList.toggle("is-active", isActive);
    el.setAttribute("aria-current", isActive ? "page" : "false");
  });
}

function updatePendingBadges(pendingCount) {
  document.querySelectorAll("[data-pending-badge]").forEach((badge) => {
    if (pendingCount > 0) {
      badge.textContent = String(pendingCount);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  });
}

export function renderNavigation({
  activeRoute,
  currentUser,
  isGuestPlayer = false,
  featureFlags = {},
  pendingCount = 0,
  onLogout,
  onThemeChanged,
}) {
  const headerEl = document.getElementById("app-header");
  const mobileNavEl = document.getElementById("mobile-nav");
  if (!headerEl || !mobileNavEl) return;

  const theme = getCurrentTheme();
  const hasAccess = Boolean(currentUser) || Boolean(isGuestPlayer);
  const userIsAdmin = isAdmin(currentUser);
  const flagsKey = `${Boolean(featureFlags?.enablePlayerAuth)}:${Boolean(
    featureFlags?.enableRanking
  )}:${Boolean(featureFlags?.enableScores)}`;
  const structKey = `${hasAccess}|${isGuestPlayer}|${userIsAdmin}|${
    currentUser?.id || ""
  }|${currentUser?.nickname || ""}|${flagsKey}|${theme}`;

  if (lastStructKey === structKey) {
    setActiveNavRoute(activeRoute);
    updatePendingBadges(pendingCount);
    return;
  }

  lastStructKey = structKey;
  const items = buildNavItems({ userIsAdmin, featureFlags });

  const desktopLinksHtml = hasAccess
    ? items
        .map((item) => {
          const isActive = activeRoute === item.route;
          const badge = item.isAdminTab
            ? `<span class="nav-badge" data-pending-badge ${
                pendingCount > 0 ? "" : "hidden"
              } aria-label="${pendingCount} pendentes">${pendingCount}</span>`
            : "";
          return `
            <a
              href="#/${item.route}"
              data-nav-route="${item.route}"
              class="nav-link ${item.isAdminTab ? "nav-admin" : ""} ${isActive ? "is-active" : ""}"
              aria-current="${isActive ? "page" : "false"}"
            >
              ${icon(item.iconName, 15)}
              <span>${item.label}</span>
              ${badge}
            </a>
          `;
        })
        .join("")
    : "";

  const dotClass = userIsAdmin
    ? "is-admin"
    : currentUser && !currentUser.active
    ? "is-inactive"
    : "";
  const pillLabel = currentUser ? currentUser.nickname : "Jogador";

  headerEl.innerHTML = `
    <div class="header-inner">
      <a href="${hasAccess ? (userIsAdmin ? "#/admin" : "#/race") : "#/login"}" class="brand-link" aria-label="Olímpia BR">
        <span class="brand-emblem">
          <img src="./assets/clan-emblem.jpg" alt="Escudo Olímpia BR" decoding="async" />
        </span>
        <span>
          <span class="brand-title">Olímpia BR</span>
          <span class="brand-subtitle">Clube · Plants on Fire</span>
        </span>
      </a>

      ${
        hasAccess
          ? `<nav class="desktop-nav" aria-label="Navegação principal">${desktopLinksHtml}</nav>`
          : ""
      }

      <div class="header-controls">
        <button
          type="button"
          id="theme-toggle-btn"
          class="theme-toggle"
          title="${theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}"
          aria-label="${theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}"
        >
          ${icon(theme === "dark" ? "sun" : "moon", 16)}
        </button>

        ${
          hasAccess
            ? `
          <div class="user-pill-bar">
            <span class="session-dot ${dotClass}" aria-hidden="true"></span>
            <span style="max-width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${escapeHtml(pillLabel)}
            </span>
            <button
              type="button"
              id="btn-logout-session"
              class="btn btn-ghost btn-icon"
              style="min-width:28px; padding:0.25rem;"
              title="${currentUser ? "Trocar conta / Sair" : "Voltar à tela inicial / Admin"}"
              aria-label="Sair"
            >
              ${icon("logout", 14)}
            </button>
          </div>
        `
            : ""
        }
      </div>
    </div>
  `;

  if (!hasAccess) {
    mobileNavEl.style.display = "none";
    mobileNavEl.innerHTML = "";
  } else {
    mobileNavEl.style.display = "";
    mobileNavEl.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;
    mobileNavEl.innerHTML = items
      .map((item) => {
        const isActive = activeRoute === item.route;
        const dot = item.isAdminTab
          ? `<span class="mobile-nav-dot" data-pending-badge ${
              pendingCount > 0 ? "" : "hidden"
            } aria-label="${pendingCount} pendentes">${pendingCount}</span>`
          : "";
        return `
          <a
            href="#/${item.route}"
            data-nav-route="${item.route}"
            class="mobile-nav-item ${item.isAdminTab ? "nav-admin" : ""} ${
          isActive ? "is-active" : ""
        }"
            aria-current="${isActive ? "page" : "false"}"
          >
            ${icon(item.iconName, 18)}
            <span>${item.label}</span>
            ${dot}
          </a>
        `;
      })
      .join("");
  }

  document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
    const next = toggleTheme();
    if (typeof onThemeChanged === "function") onThemeChanged(next);
  });

  document.getElementById("btn-logout-session")?.addEventListener("click", () => {
    if (typeof onLogout === "function") onLogout();
  });
}
