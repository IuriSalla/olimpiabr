/**
 * Ponto de entrada da aplicação Olímpia BR — Plants on Fire.
 * Suporta Feature Flags configuradas no painel Admin:
 *  - enable_player_auth (Login do jogador com senha)
 *  - enable_ranking (Ranking e Metas do Clube)
 *  - enable_scores (Lançar pontos)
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
      return { navKey: "race", page: "race", params: {} };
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
    const [clubSettings, players, sessionPlayerId, pendingEntries, pendingSuggestions, pendingVideos] =
      await Promise.all([
        repository.getClubSettings(),
        repository.getPlayers(),
        repository.getCurrentSessionPlayerId(),
        repository.getScoreEntries({ status: "pending" }),
        repository.getDeckSuggestions({ status: "pending" }),
        repository.getBossVideos({ status: "pending" }),
      ]);

    const enablePhaseVideosSupabase = Boolean(clubSettings.enable_phase_videos_supabase);
    const enablePhaseVideosYoutube = Boolean(clubSettings.enable_phase_videos_youtube);
    const featureFlags = {
      enablePlayerAuth: Boolean(clubSettings.enable_player_auth),
      enableRanking: Boolean(clubSettings.enable_ranking),
      enableScores: Boolean(clubSettings.enable_scores),
      enablePhaseVideosSupabase,
      enablePhaseVideosYoutube,
      enablePhaseVideos: enablePhaseVideosSupabase || enablePhaseVideosYoutube,
    };

    const currentUser = sessionPlayerId
      ? players.find((p) => p.id === sessionPlayerId) || null
      : null;

    // Modo visitante livre só vale quando login de jogador está desabilitado
    let isGuestPlayer = !currentUser && !featureFlags.enablePlayerAuth && repository.isGuestPlayerMode();
    if (featureFlags.enablePlayerAuth && repository.isGuestPlayerMode()) {
      repository.setGuestPlayerMode(false);
      isGuestPlayer = false;
    }

    const hasAccess = Boolean(currentUser) || isGuestPlayer;

    // Sem sessão e sem modo jogador livre -> tela inicial [Jogador] [Administrador]
    if (!hasAccess && route.page !== "login") {
      window.location.hash = "#/login";
      route = { navKey: "login", page: "login", params: {} };
    }

    // Se já tem acesso e abriu #/login, leva direto ao painel principal
    if (hasAccess && route.page === "login") {
      const dest = isAdmin(currentUser) ? "#/admin" : "#/race";
      window.location.hash = dest;
      return;
    }

    // Proteção de rotas desabilitadas por feature flag
    if (
      (route.page === "players" || route.page === "playerDetail" || route.page === "home") &&
      !featureFlags.enableRanking
    ) {
      window.location.hash = isAdmin(currentUser) ? "#/admin" : "#/race";
      return;
    }
    if (route.page === "player" && !featureFlags.enableScores) {
      window.location.hash = isAdmin(currentUser) ? "#/admin" : "#/race";
      return;
    }

    const totalAdminPending =
      pendingSuggestions.length +
      pendingVideos.length +
      (featureFlags.enableScores ? pendingEntries.length : 0);

    renderNavigation({
      activeRoute: route.navKey,
      currentUser,
      isGuestPlayer,
      featureFlags,
      pendingCount: totalAdminPending,
      onLogout: async () => {
        await repository.logoutSession();
        showToast(
          currentUser ? "Você saiu da conta." : "Voltando à tela inicial.",
          "info",
          1800
        );
        window.location.hash = "#/login";
        await renderApp();
      },
      onThemeChanged: () => {
        renderApp();
      },
    });

    const pageContext = {
      currentUser,
      isGuestPlayer,
      featureFlags,
      params: route.params,
      refreshApp: renderApp,
    };

    let cleanup = null;
    switch (route.page) {
      case "login":
        cleanup = await renderLoginPage(mainEl, {
          onLoggedIn: async (mode) => {
            window.location.hash = mode === "admin" ? "#/admin" : "#/race";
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
        cleanup = await renderRacePage(mainEl, pageContext);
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
