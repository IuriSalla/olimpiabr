/**
 * Componentes reutilizáveis de cartas em Português (BR):
 * - renderCardChip: chip individual com custo (3/5/8), raridade (R/E/L) e nome em PT-BR.
 * - renderDeckNineRow: composição de 9 cartas agrupadas por custo (3 / 5 / 8).
 */

import {
  cardRoleEmoji,
  escapeHtml,
  rarityLabel,
  sanitizeUrl,
} from "../utils/sanitize.js";

export function renderCardChip(card, { showCost = false } = {}) {
  if (!card) {
    return `<span class="card-chip">Carta removida</span>`;
  }
  const safeImg = sanitizeUrl(card.image_url);
  const emblem = safeImg
    ? `<img src="${escapeHtml(safeImg)}" alt="" width="18" height="18" style="border-radius:4px; object-fit:cover;" />`
    : `<span class="card-chip-icon" aria-hidden="true">${cardRoleEmoji(card.tags)}</span>`;

  const displayName = card.name_pt || card.name;
  const variantTag = card.variant ? ` ${escapeHtml(card.variant)}` : "";
  const titleText = `${displayName} (${rarityLabel(card.rarity)} · Custo ${card.cost}) — ${
    card.ability_text
  }`;

  return `
    <span class="card-chip rarity-${escapeHtml(card.rarity)}" title="${escapeHtml(titleText)}">
      ${showCost ? `<span class="cost-pill cost-${card.cost}">${card.cost}</span>` : ""}
      ${emblem}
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
