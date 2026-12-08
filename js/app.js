/**
 * Ponto de entrada da aplicação Olímpia BR — Plants On Fire.
 * Roteamento via hash (#/home, #/players, #/players/:id, #/phases, #/player, #/admin)
 * garantindo funcionamento 100% estático no GitHub Pages sem regras de servidor.
 */

import { repository } from "./data/repository.js";
import { renderNavigation } from "./components/navbar.js";
import { showToast } from "./components/toast.js";
import { renderHomePage } from "./pages/home.js";
import { renderPlayersPage } from "./pages/players.js";
import { renderPlayerDetailPage } from "./pages/playerDetail.js";
import { renderPhasesPage } from "./pages/phases.js";
import { renderPlayerPanelPage } from "./pages/playerPanel.js";
import { renderAdminPage } from "./pages/admin.js";

let currentCleanup = null;

function parseRoute() {
  const rawHash = window.location.hash.replace(/^#\/?/, "").trim();
  const segments = rawHash ? rawHash.split("/").filter(Boolean) : ["home"];
  const root = segments[0];

  if (root === "players" && segments[1]) {
    return {
      navKey: "players",
      page: "playerDetail",
      params: { id: decodeURIComponent(segments[1]) },
    };
  }

  switch (root) {
    case "home":
      return { navKey: "home", page: "home", params: {} };
    case "players":
      return { navKey: "players", page: "players", params: {} };
    case "phases":
      return { navKey: "phases", page: "phases", params: {} };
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

  try {
    const [players, sessionPlayerId, pendingEntries] = await Promise.all([
      repository.getPlayers(),
      repository.getCurrentSessionPlayerId(),
      repository.getScoreEntries({ status: "pending" }),
    ]);

    const currentUser =
      players.find((p) => p.id === sessionPlayerId) || players[0] || null;

    const route = parseRoute();

    renderNavigation({
      activeRoute: route.navKey,
      players,
      currentUser,
      pendingCount: pendingEntries.length,
      onSwitchUser: async (playerId) => {
        await repository.setCurrentSessionPlayerId(playerId);
        const chosen = players.find((p) => p.id === playerId);
        if (chosen) {
          showToast(`Sessão simulada: ${chosen.nickname}`, "info", 2400);
        }
        await renderApp();
      },
    });

    const pageContext = {
      currentUser,
      params: route.params,
      refreshApp: renderApp,
    };

    let cleanup = null;
    switch (route.page) {
      case "home":
        cleanup = await renderHomePage(mainEl, pageContext);
        break;
      case "players":
        cleanup = await renderPlayersPage(mainEl, pageContext);
        break;
      case "playerDetail":
        cleanup = await renderPlayerDetailPage(mainEl, pageContext);
        break;
      case "phases":
        cleanup = await renderPhasesPage(mainEl, pageContext);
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
          <span>Ocorreu um erro ao carregar os dados do painel. Recarregue a página ou restaure o armazenamento local.</span>
        </div>
      </section>
    `;
  }
}

window.addEventListener("hashchange", renderApp);
window.addEventListener("DOMContentLoaded", () => {
  if (!window.location.hash) {
    window.location.hash = "#/home";
  }
  renderApp();
});
