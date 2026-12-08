/**
 * Componentes reutilizáveis de cartas do Plants on Fire:
 * - renderCardChip: chip individual com custo (3/5/8), cor de raridade (R/E/L) e placeholder temático.
 * - renderDeckNineRow: linha de 9 cartas agrupadas em 3 blocos (Custo 3 · Custo 5 · Custo 8).
 */

import {
  cardRoleEmoji,
  escapeHtml,
  rarityLabel,
  sanitizeUrl,
} from "../utils/sanitize.js";

/**
 * Renderiza o chip de uma carta.
 * Não hospeda imagens de terceiros: usa emoji/placeholder por padrão e `image_url` opcional.
 * @param {Object | null} card
 * @param {{ showCost?: boolean }} [opts]
 */
export function renderCardChip(card, { showCost = false } = {}) {
  if (!card) {
    return `<span class="card-chip">Carta não encontrada</span>`;
  }
  const safeImg = sanitizeUrl(card.image_url);
  const emblem = safeImg
    ? `<img src="${escapeHtml(safeImg)}" alt="" width="18" height="18" style="border-radius:4px; object-fit:cover;" />`
    : `<span class="card-chip-icon" aria-hidden="true">${cardRoleEmoji(card.tags)}</span>`;

  const variantTag = card.variant ? ` ${escapeHtml(card.variant)}` : "";
  const titleText = `${card.name} (${rarityLabel(card.rarity)} · Custo ${card.cost}) — ${
    card.ability_text
  }`;

  return `
    <span class="card-chip rarity-${escapeHtml(card.rarity)}" title="${escapeHtml(titleText)}">
      ${showCost ? `<span class="cost-pill cost-${card.cost}">${card.cost}</span>` : ""}
      ${emblem}
      <span class="card-chip-name">${escapeHtml(card.name)}${variantTag}</span>
    </span>
  `;
}

/**
 * Renderiza a composição oficial de 9 cartas agrupadas em 3 grupos (Custo 3, 5 e 8).
 * @param {{ cards_cost3: string[], cards_cost5: string[], cards_cost8: string[] }} deck
 * @param {Map<string, Object>} cardMap
 */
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
