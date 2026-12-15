/**
 * Modal de envio de Vídeo da Fase (Guerra de Clubes):
 * - Modo YouTube (API Resumable Upload via Edge Function): jogador sobe o arquivo
 *   direto do celular/PC (até 250 MB) -> vai para o YouTube do clube e roda embutido (iframe).
 *   Também aceita colar um link existente como opção secundária.
 * - Modo Supabase Storage: upload direto até 25 MB com player HTML5 + botão Baixar.
 * Todos os vídeos enviados aguardam aprovação em Admin → Aprovações.
 */

import { repository } from "../data/repository.js";
import {
  bossMeta,
  escapeHtml,
  formatFileSize,
  parsePointsK,
  parseYoutubeEmbedUrl,
} from "../utils/sanitize.js";
import { openModal, closeModal } from "./modal.js";
import { showToast } from "./toast.js";

const MAX_SUPABASE_BYTES = 25 * 1024 * 1024;
const MAX_YOUTUBE_BYTES = 250 * 1024 * 1024;

export function openVideoUploadModal({
  weekBosses = [],
  bossDecks = [],
  decks = [],
  defaultBossId = "",
  defaultAuthor = "",
  allowSupabaseUpload = true,
  allowYoutubeLink = true,
  onSubmitted,
}) {
  const deckMap = new Map(decks.map((d) => [d.id, d]));
  // Prioriza YouTube (upload direto até 250 MB sem gastar Storage) quando ambos estão ativos
  let sourceTab = allowYoutubeLink ? "youtube" : "upload";
  let selectedBossId = defaultBossId || weekBosses[0]?.id || "";
  let selectedFile = null;

  function renderDeckOptionsHtml(bossId) {
    const linked = bossDecks
      .filter((bd) => bd.boss_id === bossId)
      .sort((a, b) => a.priority - b.priority)
      .map((bd) => deckMap.get(bd.deck_id))
      .filter(Boolean);
    const list = linked.length ? linked : decks;
    return [
      `<option value="">Nenhum / outro deck</option>`,
      ...list.map((d) => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`),
    ].join("");
  }

  openModal({
    title: "Enviar Vídeo da Fase",
    bodyHtml: `
      <form id="video-upload-form" class="form-grid">
        <div class="alert alert-info" style="font-size:0.8rem;">
          <span>Selecione o vídeo da sua jogada. Após a aprovação em <strong>Admin → Aprovações</strong>, ele fica disponível embutido na página do chefe para todo o clube.</span>
        </div>

        ${
          allowSupabaseUpload && allowYoutubeLink
            ? `
          <div class="tabs" role="tablist" aria-label="Destino do upload do vídeo">
            <button type="button" role="tab" class="tab-btn is-active" data-video-tab="youtube">
              Enviar para YouTube (até 250 MB)
            </button>
            <button type="button" role="tab" class="tab-btn" data-video-tab="upload">
              Enviar para Supabase (até 25 MB)
            </button>
          </div>
        `
            : ""
        }

        <!-- Upload de arquivo (funciona tanto para YouTube quanto para Supabase Storage) -->
        <div class="field">
          <label for="vid-file" id="vid-file-label">
            ${
              sourceTab === "youtube"
                ? "Arquivo de vídeo para subir no YouTube (MP4, WebM ou MOV — máx. 250 MB) *"
                : "Arquivo de vídeo para Supabase (MP4, WebM ou MOV — máx. 25 MB) *"
            }
          </label>
          <input
            id="vid-file"
            name="video_file"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            class="input"
            style="padding:0.45rem; font-size:0.82rem;"
          />
          <span id="vid-file-hint" class="field-hint">
            ${
              sourceTab === "youtube"
                ? "O vídeo é enviado direto ao canal do clube no YouTube (Não listado) e roda embutido no app."
                : "O vídeo é salvo no Supabase Storage e pode ser assistido no app ou baixado."
            }
          </span>

          <div id="vid-progress-wrap" hidden style="margin-top:0.45rem;">
            <div style="display:flex; justify-content:space-between; font-size:0.76rem; margin-bottom:0.2rem;">
              <span id="vid-progress-label" class="card-muted">Enviando vídeo…</span>
              <strong id="vid-progress-pct" class="mono">0%</strong>
            </div>
            <div class="progress-track">
              <div id="vid-progress-bar" class="progress-fill" style="width:0%;"></div>
            </div>
          </div>
        </div>

        <!-- Opção secundária caso o jogador já tenha subido no YouTube manualmente -->
        <details id="vid-yt-link-fallback" ${sourceTab !== "youtube" ? "hidden" : ""}>
          <summary style="cursor:pointer; font-size:0.8rem; color:var(--text-secondary);">
            + Já tem um link do YouTube publicado? Colar link (opcional)
          </summary>
          <div class="field" style="margin-top:0.5rem;">
            <label for="vid-youtube-url">Link do YouTube</label>
            <input
              id="vid-youtube-url"
              name="youtube_url"
              type="url"
              class="input"
              placeholder="https://youtu.be/... ou https://youtube.com/watch?v=..."
            />
          </div>
        </details>

        <div class="form-grid cols-2">
          <div class="field">
            <label for="vid-boss">Chefe da semana (Fase) *</label>
            <select id="vid-boss" name="boss_id" class="select" required>
              ${weekBosses
                .map((b) => {
                  const m = bossMeta(b.boss_key);
                  return `<option value="${escapeHtml(b.id)}" ${
                    b.id === selectedBossId ? "selected" : ""
                  }>Fase ${b.order} · ${m.emblem} ${escapeHtml(m.name)}</option>`;
                })
                .join("")}
            </select>
          </div>
          <div class="field">
            <label for="vid-deck">Deck utilizado (opcional)</label>
            <select id="vid-deck" name="deck_id" class="select">
              ${renderDeckOptionsHtml(selectedBossId)}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="vid-title">Título do vídeo *</label>
          <input
            id="vid-title"
            name="title"
            class="input"
            required
            placeholder="Ex.: 72K na Fase 1 — posicionamento onda 9"
          />
        </div>

        <div class="form-grid cols-2">
          <div class="field">
            <label for="vid-author">Seu apelido (opcional)</label>
            <input
              id="vid-author"
              name="author"
              class="input"
              value="${escapeHtml(defaultAuthor || "")}"
              placeholder="Ex.: SeuNick"
            />
          </div>
          <div class="field">
            <label for="vid-points">Pontuação obtida (opcional, em K)</label>
            <input
              id="vid-points"
              name="points_k"
              class="input mono"
              placeholder="Ex.: 68 ou 68000"
            />
          </div>
        </div>

        <div class="field">
          <label for="vid-notes">Observações / dicas (opcional)</label>
          <textarea
            id="vid-notes"
            name="notes"
            class="textarea"
            style="min-height:52px;"
            placeholder="Ex.: Segurar skill do capitão na onda 6…"
          ></textarea>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary" id="btn-submit-video">Enviar para Aprovação</button>
        </div>
      </form>
    `,
    onMount(dialog) {
      const fileLabel = dialog.querySelector("#vid-file-label");
      const fileInput = dialog.querySelector("#vid-file");
      const fileHint = dialog.querySelector("#vid-file-hint");
      const ytFallback = dialog.querySelector("#vid-yt-link-fallback");
      const progressWrap = dialog.querySelector("#vid-progress-wrap");
      const progressBar = dialog.querySelector("#vid-progress-bar");
      const progressPct = dialog.querySelector("#vid-progress-pct");
      const progressLabel = dialog.querySelector("#vid-progress-label");
      const bossSelect = dialog.querySelector("#vid-boss");
      const deckSelect = dialog.querySelector("#vid-deck");
      const submitBtn = dialog.querySelector("#btn-submit-video");

      function updateModeHints() {
        const isYt = sourceTab === "youtube";
        if (fileLabel) {
          fileLabel.textContent = isYt
            ? "Arquivo de vídeo para subir no YouTube (MP4, WebM ou MOV — máx. 250 MB) *"
            : "Arquivo de vídeo para Supabase (MP4, WebM ou MOV — máx. 25 MB) *";
        }
        if (ytFallback) ytFallback.hidden = !isYt;
        if (!selectedFile && fileHint) {
          fileHint.textContent = isYt
            ? "O vídeo é enviado direto ao canal do clube no YouTube (Não listado) e roda embutido no app."
            : "O vídeo é salvo no Supabase Storage e pode ser assistido no app ou baixado.";
        }
      }

      dialog.querySelectorAll("[data-video-tab]").forEach((tab) => {
        tab.addEventListener("click", () => {
          sourceTab = tab.dataset.videoTab;
          dialog.querySelectorAll("[data-video-tab]").forEach((t) => {
            t.classList.toggle("is-active", t.dataset.videoTab === sourceTab);
          });
          updateModeHints();
        });
      });

      bossSelect?.addEventListener("change", (e) => {
        selectedBossId = e.target.value;
        if (deckSelect) deckSelect.innerHTML = renderDeckOptionsHtml(selectedBossId);
      });

      fileInput?.addEventListener("change", (e) => {
        const file = e.target.files?.[0] || null;
        selectedFile = file;
        if (!file) {
          updateModeHints();
          return;
        }
        const maxBytes = sourceTab === "youtube" ? MAX_YOUTUBE_BYTES : MAX_SUPABASE_BYTES;
        if (file.size > maxBytes) {
          const limitLabel = sourceTab === "youtube" ? "250 MB" : "25 MB";
          showToast(
            `Arquivo muito grande (${formatFileSize(file.size)}). Limite neste modo: ${limitLabel}.`,
            "error",
            5000
          );
          selectedFile = null;
          e.target.value = "";
          return;
        }
        if (fileHint) {
          fileHint.textContent = `✓ Selecionado: ${file.name} (${formatFileSize(file.size)})`;
        }
      });

      dialog.querySelector("#video-upload-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const bossId = f.boss_id.value;
        const title = f.title.value.trim();
        const rawPoints = (f.points_k?.value || "").trim();
        const parsedPointsK = rawPoints ? parsePointsK(rawPoints) : null;
        if (rawPoints && parsedPointsK === null) {
          showToast('Pontuação inválida. Digite em K (ex.: "68" ou "68000").', "error");
          return;
        }

        const bossObj = weekBosses.find((b) => b.id === bossId);
        const bossName = bossObj ? bossMeta(bossObj.boss_key).name : "Chefe";
        const deckName = f.deck_id?.value ? deckMap.get(f.deck_id.value)?.name || "" : "";
        const authorName = (f.author?.value || defaultAuthor || "Jogador").trim();

        let videoUrl = "";
        let storagePath = null;
        let fileSizeBytes = null;

        try {
          if (submitBtn) submitBtn.disabled = true;

          if (sourceTab === "upload") {
            if (!selectedFile) {
              showToast("Selecione um arquivo de vídeo para enviar.", "warning");
              if (submitBtn) submitBtn.disabled = false;
              return;
            }
            if (selectedFile.size > MAX_SUPABASE_BYTES) {
              showToast("Limite do Supabase Storage é 25 MB. Troque para a aba YouTube.", "error");
              if (submitBtn) submitBtn.disabled = false;
              return;
            }
            if (progressWrap) progressWrap.hidden = false;
            if (progressLabel) progressLabel.textContent = "Enviando vídeo para o Supabase…";
            const uploaded = await repository.uploadBossVideoFile(selectedFile, {
              bossId,
              onProgress: (pct) => {
                if (progressBar) progressBar.style.width = `${pct}%`;
                if (progressPct) progressPct.textContent = `${pct}%`;
              },
            });
            videoUrl = uploaded.video_url;
            storagePath = uploaded.storage_path;
            fileSizeBytes = uploaded.file_size_bytes;
          } else {
            const rawYtLink = (f.youtube_url?.value || "").trim();
            if (selectedFile) {
              if (progressWrap) progressWrap.hidden = false;
              if (progressLabel) progressLabel.textContent = "Enviando vídeo para o YouTube…";
              const ytDesc = [
                `Clube Olímpia BR — Plants on Fire`,
                `Chefe: ${bossName}`,
                deckName ? `Deck: ${deckName}` : "",
                parsedPointsK !== null ? `Pontuação: ${parsedPointsK}K` : "",
                `Jogador: ${authorName}`,
                f.notes?.value ? `\n${f.notes.value.trim()}` : "",
              ]
                .filter(Boolean)
                .join("\n");

              const uploadedYt = await repository.uploadBossVideoToYoutube(selectedFile, {
                title: `[Olímpia BR · ${bossName}] ${title}`,
                description: ytDesc,
                onProgress: (pct) => {
                  if (progressBar) progressBar.style.width = `${pct}%`;
                  if (progressPct) progressPct.textContent = `${pct}%`;
                },
              });
              videoUrl = uploadedYt.video_url;
              fileSizeBytes = uploadedYt.file_size_bytes;
            } else if (rawYtLink) {
              if (!parseYoutubeEmbedUrl(rawYtLink)) {
                showToast("Link do YouTube inválido.", "error");
                if (submitBtn) submitBtn.disabled = false;
                return;
              }
              videoUrl = rawYtLink;
            } else {
              showToast("Selecione um arquivo de vídeo para enviar ao YouTube.", "warning");
              if (submitBtn) submitBtn.disabled = false;
              return;
            }
          }

          if (progressLabel) progressLabel.textContent = "Registrando vídeo para aprovação…";
          await repository.submitBossVideo({
            boss_id: bossId,
            deck_id: f.deck_id?.value || null,
            title,
            author: authorName,
            points_k: parsedPointsK,
            notes: f.notes?.value || "",
            source_type: sourceTab,
            video_url: videoUrl,
            storage_path: storagePath,
            file_size_bytes: fileSizeBytes,
          });

          closeModal();
          showToast(
            "Vídeo enviado! Assim que o Admin aprovar, ficará disponível embutido na fase.",
            "success",
            4500
          );
          if (typeof onSubmitted === "function") await onSubmitted();
        } catch (err) {
          showToast(err.message || "Erro ao enviar vídeo.", "error", 5500);
          if (submitBtn) submitBtn.disabled = false;
          if (progressWrap) progressWrap.hidden = true;
        }
      });
    },
  });
}
