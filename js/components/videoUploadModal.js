/**
 * Modal de envio de Vídeo da Fase (Guerra de Clubes):
 * - Aba 1: Upload direto de arquivo (.mp4, .webm, .mov — até 25 MB) para o Supabase Storage
 *   com barra de progresso em tempo real.
 * - Aba 2: Link do YouTube / Shorts (embutido via iframe sem ocupar cota de Storage).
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

const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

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
  let sourceTab = allowSupabaseUpload ? "upload" : "youtube";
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
          <span>O vídeo enviado fica pendente em <strong>Admin → Aprovações</strong>. Assim que aprovado, aparece na fase para todo o clube assistir ou baixar.</span>
        </div>

        ${
          allowSupabaseUpload && allowYoutubeLink
            ? `
          <div class="tabs" role="tablist" aria-label="Modo de envio do vídeo">
            <button type="button" role="tab" class="tab-btn is-active" data-video-tab="upload">
              Enviar Arquivo (até 25 MB)
            </button>
            <button type="button" role="tab" class="tab-btn" data-video-tab="youtube">
              Link YouTube / Shorts
            </button>
          </div>
        `
            : ""
        }

        <div id="video-tab-upload" class="field" ${sourceTab !== "upload" ? "hidden" : ""}>
          <label for="vid-file">Arquivo de vídeo (MP4, WebM ou MOV — máx. 25 MB) *</label>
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
              allowYoutubeLink
                ? 'Dica: para vídeos maiores que 25 MB, suba no YouTube como "Não listado" e use a aba Link YouTube.'
                : "Tamanho máximo por vídeo: 25 MB (MP4, WebM ou MOV)."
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

        <div id="video-tab-youtube" class="field" ${sourceTab !== "youtube" ? "hidden" : ""}>
          <label for="vid-youtube-url">Link do YouTube ou YouTube Shorts *</label>
          <input
            id="vid-youtube-url"
            name="youtube_url"
            type="url"
            class="input"
            placeholder="https://youtu.be/... ou https://youtube.com/shorts/..."
          />
          <span class="field-hint">
            Suba como <strong>Não listado</strong> ou <strong>Público</strong> no YouTube para abrir direto no player do painel (custo zero de armazenamento).
          </span>
        </div>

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
      const uploadPane = dialog.querySelector("#video-tab-upload");
      const youtubePane = dialog.querySelector("#video-tab-youtube");
      const fileInput = dialog.querySelector("#vid-file");
      const fileHint = dialog.querySelector("#vid-file-hint");
      const progressWrap = dialog.querySelector("#vid-progress-wrap");
      const progressBar = dialog.querySelector("#vid-progress-bar");
      const progressPct = dialog.querySelector("#vid-progress-pct");
      const progressLabel = dialog.querySelector("#vid-progress-label");
      const bossSelect = dialog.querySelector("#vid-boss");
      const deckSelect = dialog.querySelector("#vid-deck");
      const submitBtn = dialog.querySelector("#btn-submit-video");

      dialog.querySelectorAll("[data-video-tab]").forEach((tab) => {
        tab.addEventListener("click", () => {
          sourceTab = tab.dataset.videoTab;
          dialog.querySelectorAll("[data-video-tab]").forEach((t) => {
            t.classList.toggle("is-active", t.dataset.videoTab === sourceTab);
          });
          if (uploadPane) uploadPane.hidden = sourceTab !== "upload";
          if (youtubePane) youtubePane.hidden = sourceTab !== "youtube";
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
          if (fileHint) fileHint.textContent = "Selecione um arquivo MP4, WebM ou MOV (até 25 MB).";
          return;
        }
        if (file.size > MAX_VIDEO_BYTES) {
          showToast(
            `Arquivo muito grande (${formatFileSize(file.size)}). Limite: 25 MB. Use a aba Link YouTube.`,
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
            if (progressWrap) progressWrap.hidden = false;
            if (progressLabel) progressLabel.textContent = "Enviando vídeo para o servidor…";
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
            if (progressLabel) progressLabel.textContent = "Registrando vídeo para aprovação…";
          } else {
            const rawYt = (f.youtube_url?.value || "").trim();
            const embedUrl = parseYoutubeEmbedUrl(rawYt);
            if (!embedUrl) {
              showToast("Informe um link válido do YouTube ou YouTube Shorts.", "error");
              if (submitBtn) submitBtn.disabled = false;
              return;
            }
            videoUrl = rawYt;
          }

          await repository.submitBossVideo({
            boss_id: bossId,
            deck_id: f.deck_id?.value || null,
            title,
            author: (f.author?.value || defaultAuthor || "Jogador").trim(),
            points_k: parsedPointsK,
            notes: f.notes?.value || "",
            source_type: sourceTab,
            video_url: videoUrl,
            storage_path: storagePath,
            file_size_bytes: fileSizeBytes,
          });

          closeModal();
          showToast(
            "Vídeo enviado! Assim que o Admin aprovar, aparecerá na fase para o time.",
            "success",
            4500
          );
          if (typeof onSubmitted === "function") await onSubmitted();
        } catch (err) {
          showToast(err.message || "Erro ao enviar vídeo.", "error");
          if (submitBtn) submitBtn.disabled = false;
          if (progressWrap) progressWrap.hidden = true;
        }
      });
    },
  });
}
