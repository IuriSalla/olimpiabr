/**
 * Sanitização anti-XSS, validação de decks 3-5-8 + variantes,
 * parser de pontuação em K ("47" ou "47000" -> 47K), datas e CSV.
 */

import { CARD_ROLES, BOSS_DEFINITIONS } from "../data/cardsCatalog.js";

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function sanitizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Extrai o ID de um vídeo do YouTube (watch, youtu.be, shorts, embed)
 * e retorna a URL segura para iframe (`youtube-nocookie.com/embed/...`) ou null.
 */
export function parseYoutubeEmbedUrl(rawUrl) {
  const safe = sanitizeUrl(rawUrl);
  if (!safe) return null;
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    let videoId = null;

    if (host === "youtu.be") {
      videoId = u.pathname.replace(/^\/+/, "").split("/")[0];
    } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") {
        videoId = u.searchParams.get("v");
      } else if (/^\/(shorts|embed|live)\/([^/?#]+)/i.test(u.pathname)) {
        videoId = u.pathname.match(/^\/(shorts|embed|live)\/([^/?#]+)/i)[2];
      }
    }

    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/**
 * Valida fonte de imagem de carta/capitão aceitando:
 * - Data URI Base64 raster seguro (png, jpeg, jpg, webp, gif — bloqueia svg para evitar XSS)
 * - URL http:// ou https://
 * @param {string | null | undefined} raw
 * @returns {string | null}
 */
export function sanitizeImageSrc(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Permite imagens locais versionadas na pasta ./img/ ou ./assets/
  if (/^\.\/(img|assets)\/[a-z0-9._/-]+\.(png|jpe?g|webp|gif)$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeUrl(trimmed);
}

/**
 * Converte um arquivo de imagem enviado pelo usuário em uma miniatura Base64
 * compacta (padrão 160x160 em WebP/JPEG) ideal para salvar direto no banco.
 * @param {File} file
 * @param {{ maxSize?: number, quality?: number }} [opts]
 * @returns {Promise<string>}
 */
export function fileToBase64Thumbnail(file, { maxSize = 160, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      reject(new Error("Selecione um arquivo de imagem válido (PNG, JPG ou WebP)."));
      return;
    }
    if (file.type === "image/svg+xml") {
      reject(new Error("Por segurança, use PNG, JPG ou WebP (SVG não permitido)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo de imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagem corrompida ou formato não suportado."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/png");
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Gera iniciais curtas (2 letras) para placeholder limpo quando a carta ainda não tem imagem.
 * @param {string} name
 * @returns {string}
 */
export function cardInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(email || "").trim());
}

/**
 * Mascara um e-mail para exibição segura na tela de login (ex.: iu***@hotmail.com).
 */
export function maskEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  const [local, domain] = clean.split("@");
  if (!local || !domain) return "";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function formatNumber(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("pt-BR").format(Math.round(num));
}

/**
 * Converte entrada de pontuação do usuário para valor numérico em K.
 * Regras:
 * - "47" ou "47K" -> 47
 * - "47,5" ou "47.5k" -> 47.5
 * - "47000" ou "47.000" -> 47
 * - "81500" -> 81.5
 * @param {string | number} raw
 * @returns {number | null}
 */
export function parsePointsK(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim().toLowerCase();
  if (!str) return null;

  const hasK = str.endsWith("k");
  let cleaned = hasK ? str.slice(0, -1).trim() : str;

  // Trata separador de milhar brasileiro (ex.: "47.000" -> "47000")
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, "");
  } else {
    cleaned = cleaned.replace(",", ".");
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;

  // Se o usuário digitou valor absoluto sem "k" (ex.: 47000), converte para K
  const inK = !hasK && num >= 1000 ? num / 1000 : num;
  return Math.round(inK * 10) / 10;
}

/**
 * Formata pontos em K de maneira legível (ex.: 64K, 72,5K, 0K).
 * @param {number} pointsK
 * @returns {string}
 */
export function formatPointsK(pointsK) {
  const num = Number(pointsK) || 0;
  const rounded = Math.round(num * 10) / 10;
  const formatted = Number.isInteger(rounded)
    ? new Intl.NumberFormat("pt-BR").format(rounded)
    : new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(rounded);
  return `${formatted}K`;
}

/**
 * Avalia o progresso geral do jogador frente às 3 metas configuradas pelo Admin
 * (Meta 1, Meta 2 e Meta 3 — metas gerais, não por fase).
 * @param {number} pointsK
 * @param {{ goal_1_k?: number, goal_2_k?: number, goal_3_k?: number }} settings
 */
export function evaluatePlayerGoals(pointsK, settings = {}) {
  const pts = Math.max(0, Number(pointsK) || 0);
  const g1 = Math.max(1, Number(settings.goal_1_k) || 100);
  const g2 = Math.max(g1 + 1, Number(settings.goal_2_k) || 180);
  const g3 = Math.max(g2 + 1, Number(settings.goal_3_k) || 250);

  const hit1 = pts >= g1;
  const hit2 = pts >= g2;
  const hit3 = pts >= g3;
  const achieved = [];
  if (hit1) achieved.push(1);
  if (hit2) achieved.push(2);
  if (hit3) achieved.push(3);

  const pct1 = Math.min(100, Math.round((pts / Math.max(0.1, g1)) * 100));
  const pct2 = Math.min(100, Math.round((pts / Math.max(0.1, g2)) * 100));
  const pct3 = Math.min(100, Math.round((pts / Math.max(0.1, g3)) * 100));

  const nextGoalNumber = !hit1 ? 1 : !hit2 ? 2 : !hit3 ? 3 : null;
  const nextGoalTargetK = nextGoalNumber === 1 ? g1 : nextGoalNumber === 2 ? g2 : g3;
  const progressPct =
    nextGoalNumber === null
      ? 100
      : Math.min(99, Math.round((pts / Math.max(0.1, nextGoalTargetK)) * 100));

  return {
    pointsK: pts,
    goals: [g1, g2, g3],
    pcts: [pct1, pct2, pct3],
    pct1,
    pct2,
    pct3,
    hit1,
    hit2,
    hit3,
    achieved,
    achievedCount: achieved.length,
    nextGoalNumber,
    nextGoalTargetK,
    progressPct,
    progressLabel:
      nextGoalNumber === null
        ? "100% · Todas batidas"
        : `${progressPct}% da Meta ${nextGoalNumber}`,
  };
}

/**
 * Gera os selos de cada meta batida para exibir ao lado do nome do jogador.
 * @param {{ achieved: number[] }} goalInfo
 * @returns {string}
 */
export function renderGoalBadgesHtml(goalInfo) {
  if (!goalInfo || !Array.isArray(goalInfo.achieved) || goalInfo.achieved.length === 0) {
    return "";
  }
  return `<span class="goal-badges" aria-label="Metas alcançadas">${goalInfo.achieved
    .map((n) => `<span class="badge badge-goal-${n}">Meta ${n} ✓</span>`)
    .join("")}</span>`;
}

/**
 * Renderiza as 3 barras de progresso simultâneas (Rumo à Meta 1, Meta 2 e Meta 3).
 * @param {ReturnType<typeof evaluatePlayerGoals>} goalInfo
 * @param {{ showTargets?: boolean, compact?: boolean }} [opts]
 */
export function renderThreeGoalBarsHtml(goalInfo, { showTargets = false, compact = false } = {}) {
  if (!goalInfo) return "";
  const items = [
    { num: 1, pct: goalInfo.pct1, hit: goalInfo.hit1, target: goalInfo.goals[0] },
    { num: 2, pct: goalInfo.pct2, hit: goalInfo.hit2, target: goalInfo.goals[1] },
    { num: 3, pct: goalInfo.pct3, hit: goalInfo.hit3, target: goalInfo.goals[2] },
  ];

  return `
    <div class="goal-bars-stack">
      ${items
        .map(
          (item) => `
        <div class="goal-bar-item">
          <div class="goal-progress-head">
            <span class="card-muted">
              Rumo à Meta ${item.num}${showTargets ? ` (${formatPointsK(item.target)})` : ""}${
            item.hit ? " ✓" : ""
          }
            </span>
            <strong class="mono">${item.pct}%</strong>
          </div>
          <div class="progress-track ${compact ? "track-sm" : ""}" aria-label="Rumo à Meta ${
            item.num
          }: ${item.pct}%">
            <div class="progress-fill fill-m${item.num}" style="width:${item.pct}%;"></div>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}

/**
 * Valida regras oficiais de deck do Plants on Fire:
 * - Exatamente 3 cartas de custo 3, 3 de custo 5 e 3 de custo 8 (9 únicas)
 * - Nunca permitir carta base + variante (I/II/III) juntas no mesmo deck
 * @param {string[]} cardsCost3
 * @param {string[]} cardsCost5
 * @param {string[]} cardsCost8
 * @param {Array} catalog
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateDeckCards(cardsCost3, cardsCost5, cardsCost8, catalog) {
  const map = new Map(catalog.map((c) => [c.id, c]));

  const groups = [
    { cost: 3, list: Array.isArray(cardsCost3) ? cardsCost3 : [] },
    { cost: 5, list: Array.isArray(cardsCost5) ? cardsCost5 : [] },
    { cost: 8, list: Array.isArray(cardsCost8) ? cardsCost8 : [] },
  ];

  const seenIds = new Set();
  const seenBaseRoots = new Set();

  for (const g of groups) {
    if (g.list.length !== 3) {
      return {
        valid: false,
        error: `O deck precisa ter exatamente 3 cartas de custo ${g.cost} (atual: ${g.list.length}).`,
      };
    }
    for (const cardId of g.list) {
      const card = map.get(cardId);
      if (!card) {
        return { valid: false, error: `Carta não encontrada no catálogo: ${cardId}.` };
      }
      if (card.cost !== g.cost) {
        return {
          valid: false,
          error: `"${card.name_pt || card.name}" é de custo ${card.cost}, mas está no grupo de custo ${g.cost}.`,
        };
      }
      if (seenIds.has(card.id)) {
        return { valid: false, error: `A carta "${card.name_pt || card.name}" está duplicada no deck.` };
      }
      seenIds.add(card.id);

      const rootId = card.base_card_id || card.id;
      if (seenBaseRoots.has(rootId)) {
        return {
          valid: false,
          error: `Não é permitido repetir a mesma carta (base ou variante I/II/III): "${card.name_pt || card.name}"${card.variant ? ` ${card.variant}` : ""} já tem outra versão no deck.`,
        };
      }
      seenBaseRoots.add(rootId);
    }
  }

  return { valid: true };
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatShortDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

export function toDatetimeLocalValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(localStr) {
  if (!localStr) return null;
  const date = new Date(localStr);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function getWeekStatus(week, nowMs = Date.now()) {
  if (!week) return "finished";
  if (week.status === "finished") return "finished";
  const start = new Date(week.start_at).getTime();
  const end = new Date(week.end_at).getTime();
  if (nowMs < start) return "upcoming";
  if (nowMs > end) return "finished";
  return "active";
}

export function formatCountdown(targetIso, nowMs = Date.now()) {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diff) || diff <= 0) return "00h 00m 00s";

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");

  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export function roleLabel(role) {
  switch (role) {
    case "lider":
      return "Admin";
    case "co_lider":
      return "Co-líder";
    default:
      return "Membro";
  }
}

export function roleBadgeClass(role) {
  switch (role) {
    case "lider":
      return "badge-fire";
    case "co_lider":
      return "badge-warning";
    default:
      return "badge-neutral";
  }
}

export function rarityLabel(rarity) {
  switch (rarity) {
    case "L":
      return "Lendária";
    case "E":
      return "Épica";
    default:
      return "Rara";
  }
}

export function tierLabel(tier) {
  switch (tier) {
    case "iniciante":
      return "Iniciante";
    case "avancado":
      return "Avançado";
    default:
      return "Intermediário";
  }
}

export function tierBadgeClass(tier) {
  switch (tier) {
    case "iniciante":
      return "badge-green";
    case "avancado":
      return "badge-fire";
    default:
      return "badge-info";
  }
}

export function difficultyLabel(diff) {
  switch (diff) {
    case "facil":
      return "Fácil";
    case "dificil":
      return "Difícil";
    default:
      return "Médio";
  }
}

export function difficultyBadgeClass(diff) {
  switch (diff) {
    case "facil":
      return "badge-green";
    case "dificil":
      return "badge-danger";
    default:
      return "badge-warning";
  }
}

export function scoreStatusLabel(status) {
  switch (status) {
    case "approved":
      return "Aprovado";
    case "rejected":
      return "Rejeitado";
    default:
      return "Pendente";
  }
}

export function scoreStatusBadgeClass(status) {
  switch (status) {
    case "approved":
      return "badge-green";
    case "rejected":
      return "badge-danger";
    default:
      return "badge-warning";
  }
}

export function weekStatusLabel(status) {
  switch (status) {
    case "active":
      return "Semana ativa";
    case "upcoming":
      return "Agendada";
    default:
      return "Encerrada";
  }
}

export function weekStatusBadgeClass(status) {
  switch (status) {
    case "active":
      return "badge-fire";
    case "upcoming":
      return "badge-info";
    default:
      return "badge-neutral";
  }
}

const _dynamicBossMap = new Map();

export function setBossCatalogCache(list = []) {
  _dynamicBossMap.clear();
  if (!Array.isArray(list)) return;
  list.forEach((b) => {
    if (!b?.boss_key) return;
    _dynamicBossMap.set(b.boss_key, {
      key: b.boss_key,
      name: b.name || b.boss_key,
      shortName: b.name || b.boss_key,
      emblem: b.emblem || "👹",
      defaultHowToWin: b.default_how_to_win || "",
    });
  });
}

export function bossMeta(bossKey) {
  return (
    _dynamicBossMap.get(bossKey) ||
    BOSS_DEFINITIONS[bossKey] || {
      key: bossKey,
      name: bossKey,
      shortName: bossKey,
      emblem: "👹",
    }
  );
}

const ROLE_META_MAP = new Map(CARD_ROLES.map((r) => [r.id, r]));

export function tagLabel(tagId) {
  return ROLE_META_MAP.get(tagId)?.label || tagId;
}

export function cardRoleEmoji(tags = []) {
  const first = tags[0];
  return ROLE_META_MAP.get(first)?.emoji || "🌿";
}

export function generateId(prefix = "id") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function csvEscape(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
