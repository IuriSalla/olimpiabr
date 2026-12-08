/**
 * Ponto de entrada da aplicação Olímpia BR — Plants on Fire.
 * Inclui tela de Login dedicada (#/login) separando a experiência [Jogador | Admin].
 */

import { repository } from "./data/repository.js";
import { renderNavigation, setActiveNavRoute } from "./components/navbar.js";
import { showToast } from "./components/toast.js";
import { isAdmin } from "./utils/permissions.js";
import { renderLoginPage } from "./pages/login.js";
import { renderHomePage } from "./pages/home.js";
import { renderPlayersPage } from "./pages/players.js";
import { renderPlayerDetailPage } from "./pages/playerDetail.js";
import { renderRacePage } from "./pages/race.js";
import { renderCardsPage } from "./pages/cards.js";
import { renderPlayerPanelPage } from "./pages/playerPanel.js";
import { renderAdminPage } from "./pages/admin.js";

let currentCleanup = null;

function parseRoute() {
  const rawHash = window.location.hash.replace(/^#\/?/, "").trim();
  const segments = rawHash ? rawHash.split("/").filter(Boolean) : ["login"];
  const root = segments[0];

  if (root === "players" && segments[1]) {
    return {
      navKey: "players",
      page: "playerDetail",
      params: { id: decodeURIComponent(segments[1]) },
    };
  }

  if (root === "race") {
    return {
      navKey: "race",
      page: "race",
      params: { bossKey: segments[1] ? decodeURIComponent(segments[1]) : null },
    };
  }

  switch (root) {
    case "login":
      return { navKey: "login", page: "login", params: {} };
    case "home":
      return { navKey: "home", page: "home", params: {} };
    case "players":
      return { navKey: "players", page: "players", params: {} };
    case "cards":
      return { navKey: "cards", page: "cards", params: {} };
    case "player":
      return { navKey: "player", page: "player", params: {} };
    case "admin":
      return { navKey: "admin", page: "admin", params: {} };
    default:
      return { navKey: "home", page: "home", params: {} };
  }
}

async function renderApp() {
  if (typeof currentCleanup === "function") {
    currentCleanup();
    currentCleanup = null;
  }

  const mainEl = document.getElementById("main-content");
  if (!mainEl) return;

  // Destaca imediatamente a aba clicada no header (0ms, antes de qualquer await)
  let route = parseRoute();
  setActiveNavRoute(route.navKey);

  try {
    const [players, sessionPlayerId, pendingEntries] = await Promise.all([
      repository.getPlayers(),
      repository.getCurrentSessionPlayerId(),
      repository.getScoreEntries({ status: "pending" }),
    ]);

    const currentUser = sessionPlayerId
      ? players.find((p) => p.id === sessionPlayerId) || null
      : null;

    // Se não há sessão ativa, exibe a tela de Login [Jogador | Admin]
    if (!currentUser && route.page !== "login") {
      window.location.hash = "#/login";
      route = { navKey: "login", page: "login", params: {} };
    }

    // Se já está logado e acessou #/login, leva direto à tela do seu perfil
    if (currentUser && route.page === "login") {
      const dest = isAdmin(currentUser) ? "#/admin" : "#/player";
      window.location.hash = dest;
      return;
    }

    renderNavigation({
      activeRoute: route.navKey,
      currentUser,
      pendingCount: pendingEntries.length,
      onLogout: async () => {
        await repository.logoutSession();
        showToast("Você saiu da conta.", "info", 2000);
        window.location.hash = "#/login";
        await renderApp();
      },
      onThemeChanged: () => {
        renderApp();
      },
    });

    const pageContext = {
      currentUser,
      params: route.params,
      refreshApp: renderApp,
    };

    let cleanup = null;
    switch (route.page) {
      case "login":
        cleanup = await renderLoginPage(mainEl, {
          onLoggedIn: async (mode) => {
            window.location.hash = mode === "admin" ? "#/admin" : "#/player";
            await renderApp();
          },
        });
        break;
      case "home":
        cleanup = await renderHomePage(mainEl, pageContext);
        break;
      case "players":
        cleanup = await renderPlayersPage(mainEl, pageContext);
        break;
      case "playerDetail":
        cleanup = await renderPlayerDetailPage(mainEl, pageContext);
        break;
      case "race":
        cleanup = await renderRacePage(mainEl, pageContext);
        break;
      case "cards":
        cleanup = await renderCardsPage(mainEl, pageContext);
        break;
      case "player":
        cleanup = await renderPlayerPanelPage(mainEl, pageContext);
        break;
      case "admin":
        cleanup = await renderAdminPage(mainEl, pageContext);
        break;
      default:
        cleanup = await renderHomePage(mainEl, pageContext);
    }

    if (typeof cleanup === "function") {
      currentCleanup = cleanup;
    }

    window.scrollTo({ top: 0, behavior: "instant" });
  } catch (err) {
    console.error("Erro ao renderizar aplicação:", err);
    mainEl.innerHTML = `
      <section class="page-section">
        <div class="alert alert-danger" role="alert">
          <span>Ocorreu um erro ao carregar o painel. Recarregue a página.</span>
        </div>
      </section>
    `;
  }
}

window.addEventListener("hashchange", renderApp);
window.addEventListener("DOMContentLoaded", () => {
  renderApp();
});
