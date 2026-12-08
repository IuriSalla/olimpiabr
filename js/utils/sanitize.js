/**
 * Utilitários de sanitização (anti-XSS), formatação pt-BR, datas e exportação.
 */

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escapa caracteres HTML perigosos em qualquer texto informado pelo usuário.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Valida e normaliza URLs fornecidas pelo usuário (ex.: print de pontuação).
 * Aceita apenas protocolos http:// e https:// para evitar XSS via javascript:.
 * @param {string} rawUrl
 * @returns {string | null}
 */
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
 * Formata números inteiros no padrão brasileiro (ex.: 12.450).
 * @param {number} value
 * @returns {string}
 */
export function formatNumber(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat("pt-BR").format(Math.round(num));
}

/**
 * Formata data/hora ISO para leitura curta em pt-BR.
 * @param {string | null | undefined} iso
 * @returns {string}
 */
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

/**
 * Formata data curta (DD/MM).
 * @param {string | null | undefined} iso
 * @returns {string}
 */
export function formatShortDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

/**
 * Converte ISO para valor aceito por <input type="datetime-local">.
 * @param {string | null | undefined} iso
 * @returns {string}
 */
export function toDatetimeLocalValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Converte valor de <input type="datetime-local"> para ISO UTC.
 * @param {string} localStr
 * @returns {string | null}
 */
export function fromDatetimeLocalValue(localStr) {
  if (!localStr) return null;
  const date = new Date(localStr);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/**
 * Retorna o status temporal de uma fase com base em start_at e end_at.
 * @param {{ start_at: string, end_at: string }} phase
 * @param {number} [nowMs]
 * @returns {'past' | 'active' | 'upcoming'}
 */
export function getPhaseStatus(phase, nowMs = Date.now()) {
  const start = new Date(phase.start_at).getTime();
  const end = new Date(phase.end_at).getTime();
  if (nowMs < start) return "upcoming";
  if (nowMs > end) return "past";
  return "active";
}

/**
 * Formata contagem regressiva até um timestamp ISO.
 * @param {string} targetIso
 * @param {number} [nowMs]
 * @returns {string}
 */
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

export function warStatusLabel(status) {
  switch (status) {
    case "active":
      return "Em andamento";
    case "upcoming":
      return "Agendada";
    default:
      return "Encerrada";
  }
}

export function warStatusBadgeClass(status) {
  switch (status) {
    case "active":
      return "badge-fire";
    case "upcoming":
      return "badge-info";
    default:
      return "badge-neutral";
  }
}

/**
 * Gera um identificador legível e único para registros no mock.
 * Ao migrar para Supabase/Postgres, o banco gera UUID automaticamente.
 */
export function generateId(prefix = "id") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Escapa uma célula para exportação segura em CSV.
 */
export function csvEscape(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Dispara download de um arquivo gerado no navegador.
 */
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
