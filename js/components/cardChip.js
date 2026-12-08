/**
 * Componentes reutilizáveis de cartas em Português (BR):
 * - Sem emojis ao lado do nome: exibe a imagem da carta (Base64/URL) quando disponível,
 *   custo (3/5/8), nome e borda/cor por raridade.
 */

import {
  escapeHtml,
  rarityLabel,
  sanitizeImageSrc,
} from "../utils/sanitize.js";

export function renderCardChip(card, { showCost = false } = {}) {
  if (!card) {
    return `<span class="card-chip">Carta removida</span>`;
  }
  const safeImg = sanitizeImageSrc(card.image_url);
  const thumb = safeImg
    ? `<img src="${escapeHtml(safeImg)}" alt="" width="20" height="20" style="border-radius:4px; object-fit:cover; flex-shrink:0;" />`
    : "";

  const displayName = card.name_pt || card.name;
  const variantTag = card.variant ? ` ${escapeHtml(card.variant)}` : "";
  const titleText = card.ability_text
    ? `${displayName} (${rarityLabel(card.rarity)} · Custo ${card.cost}) — ${card.ability_text}`
    : `${displayName} (${rarityLabel(card.rarity)} · Custo ${card.cost})`;

  return `
    <span class="card-chip rarity-${escapeHtml(card.rarity)}" title="${escapeHtml(titleText)}">
      ${showCost ? `<span class="cost-pill cost-${card.cost}">${card.cost}</span>` : ""}
      ${thumb}
      <span class="card-chip-name">${escapeHtml(displayName)}${variantTag}</span>
    </span>
  `;
}

export function renderDeckNineRow(deck, cardMap) {
  const groups = [
    { cost: 3, ids: deck.cards_cost3 || [] },
    { cost: 5, ids: deck.cards_cost5 || [] },
    { cost: 8, ids: deck.cards_cost8 || [] },
  ];

  return `
    <div class="deck-nine-grid" aria-label="Composição de 9 cartas por custo">
      ${groups
        .map(
          (g) => `
        <div class="deck-cost-group">
          <div class="deck-cost-group-header">
            <span>Custo ${g.cost}</span>
            <span class="cost-pill cost-${g.cost}">${g.cost}</span>
          </div>
          ${g.ids.map((id) => renderCardChip(cardMap.get(id), { showCost: false })).join("")}
        </div>
      `
        )
        .join("")}
    </div>
  `;
}
