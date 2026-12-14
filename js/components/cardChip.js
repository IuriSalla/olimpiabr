/**
 * Componentes reutilizáveis de cartas e composição de Guerra de Clubes em Português (BR):
 * - Visual inspirado no Catálogo / Montador de Deck: miniaturas amplas e nítidas
 *   com borda de raridade, custo e nome legível.
 * - Composição de Guerra: Emblema 1 (o) + Capitão ([]) + Emblema 2 (o) + Carta de Empréstimo (opcional)
 *   seguida das 9 cartas visuais agrupadas por custo (3 · 5 · 8).
 */

import {
  cardInitials,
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
    ? `<img src="${escapeHtml(safeImg)}" alt="" width="22" height="22" style="border-radius:5px; object-fit:contain; flex-shrink:0;" />`
    : "";

  const displayName = card.name_pt || card.name;
  const variantTag = card.variant ? ` ${escapeHtml(card.variant)}` : "";
  const fullName = `${displayName}${card.variant ? ` (Variante ${card.variant})` : ""}`;
  const titleText = card.ability_text
    ? `${fullName} (${rarityLabel(card.rarity)} · Custo ${card.cost}) — ${card.ability_text}`
    : `${fullName} (${rarityLabel(card.rarity)} · Custo ${card.cost})`;

  return `
    <span class="card-chip rarity-${escapeHtml(card.rarity)}" title="${escapeHtml(titleText)}">
      ${showCost ? `<span class="cost-pill cost-${card.cost}">${card.cost}</span>` : ""}
      ${thumb}
      <span class="card-chip-name">${escapeHtml(displayName)}${variantTag}</span>
      ${
        card.variant
          ? `<span class="chip-variant-badge" title="Variante ${escapeHtml(
              card.variant
            )}">${escapeHtml(card.variant)}</span>`
          : ""
      }
    </span>
  `;
}

function renderVisualCardTile(card, { badgeText = null, showCost = false } = {}) {
  if (!card) {
    return `
      <div class="deck-view-tile">
        <div class="deck-view-thumb"><span class="card-art-placeholder">?</span></div>
        <span class="deck-view-name">Removida</span>
      </div>
    `;
  }

  const safeImg = sanitizeImageSrc(card.image_url);
  const displayName = card.name_pt || card.name;
  const variantTag = card.variant ? ` ${escapeHtml(card.variant)}` : "";
  const fullName = `${displayName}${card.variant ? ` (Variante ${card.variant})` : ""}`;
  const titleText = card.ability_text
    ? `${fullName} (${rarityLabel(card.rarity)} · Custo ${card.cost}) — ${card.ability_text}`
    : `${fullName} (${rarityLabel(card.rarity)} · Custo ${card.cost})`;

  return `
    <div class="deck-view-tile rarity-${escapeHtml(card.rarity)}" title="${escapeHtml(titleText)}">
      ${showCost ? `<span class="game-card-tile-cost cost-${card.cost}">${card.cost}</span>` : ""}
      ${card.variant ? `<span class="tile-variant-badge" title="Variante ${escapeHtml(card.variant)}">${escapeHtml(card.variant)}</span>` : ""}
      ${badgeText ? `<span class="deck-view-badge">${escapeHtml(badgeText)}</span>` : ""}
      <div class="deck-view-thumb">
        ${
          safeImg
            ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(displayName)}" loading="lazy" decoding="async" />`
            : `<span class="card-art-placeholder">${escapeHtml(cardInitials(displayName))}</span>`
        }
      </div>
      <span class="deck-view-name">${escapeHtml(displayName)}${variantTag}</span>
    </div>
  `;
}

function resolveEmblemInfo(captain, emblemKey, captainMap = null) {
  if (!emblemKey) return null;
  const searchIn = (list) =>
    (Array.isArray(list) ? list : []).find(
      (e) =>
        (typeof e === "string" && e === emblemKey) ||
        (e && (e.id === emblemKey || e.name === emblemKey))
    );

  let found = searchIn(captain?.emblems);
  if (!found && captainMap) {
    for (const c of captainMap.values()) {
      found = searchIn(c?.emblems);
      if (found) break;
    }
  }
  if (found) {
    if (typeof found === "string") return { name: found, image_url: null };
    return { name: found.name || emblemKey, image_url: sanitizeImageSrc(found.image_url) || null };
  }
  return { name: emblemKey, image_url: null };
}

export function renderWarLoadoutBar(deck, cardMap, captainMap) {
  const hasAny = Boolean(
    deck?.captain_id || deck?.emblem_1 || deck?.emblem_2 || deck?.loan_card_id
  );
  if (!hasAny) return "";

  const captain = deck.captain_id && captainMap ? captainMap.get(deck.captain_id) : null;
  const capName = captain ? captain.name_pt || captain.name : null;
  const capImg = captain ? sanitizeImageSrc(captain.image_url) : null;

  const emb1 = resolveEmblemInfo(captain, deck.emblem_1, captainMap);
  const emb2 = resolveEmblemInfo(captain, deck.emblem_2, captainMap);
  const loanCard = deck.loan_card_id && cardMap ? cardMap.get(deck.loan_card_id) : null;

  function renderEmblemCircle(emb, slotNum) {
    if (!emb) {
      return `
        <div class="emblem-slot-wrap" title="Adereço ${slotNum} (opcional)">
          <div class="emblem-slot-circle">
            <span class="emblem-slot-label">—</span>
          </div>
          <span class="emblem-slot-caption">Adereço ${slotNum}</span>
        </div>
      `;
    }
    return `
      <div class="emblem-slot-wrap" title="Adereço ${slotNum}: ${escapeHtml(emb.name)}">
        <div class="emblem-slot-circle is-filled">
          ${
            emb.image_url
              ? `<img src="${escapeHtml(emb.image_url)}" alt="${escapeHtml(emb.name)}" loading="lazy" decoding="async" />`
              : `<span class="emblem-slot-label">${escapeHtml(cardInitials(emb.name))}</span>`
          }
        </div>
        <span class="emblem-slot-caption">${escapeHtml(emb.name)}</span>
      </div>
    `;
  }

  return `
    <div class="war-deck-loadout" aria-label="Capitão, adereços e carta de empréstimo">
      <div class="captain-trio" aria-label="Adereço 1, Capitão e Adereço 2">
        ${renderEmblemCircle(emb1, 1)}
        <div class="captain-slot-wrap" title="${capName ? `Capitão: ${escapeHtml(capName)}` : "Sem capitão definido"}">
          <div class="captain-slot-box ${captain ? "is-filled" : ""}">
            ${
              capImg
                ? `<img src="${escapeHtml(capImg)}" alt="${escapeHtml(capName || "Capitão")}" loading="lazy" decoding="async" />`
                : `<span class="emblem-slot-label" style="font-size:0.74rem;">${escapeHtml(
                    capName ? cardInitials(capName) : "Cap."
                  )}</span>`
            }
          </div>
          <span class="emblem-slot-caption" style="font-weight:700; color:var(--text-primary); max-width:110px;">
            ${escapeHtml(capName || "Sem capitão")}
          </span>
        </div>
        ${renderEmblemCircle(emb2, 2)}
      </div>

      ${
        loanCard
          ? `
        <div class="loan-card-visual-wrap">
          <span class="badge badge-info" style="font-size:0.68rem;">Carta de Empréstimo</span>
          <div style="width:92px;">
            ${renderVisualCardTile(loanCard, { showCost: true })}
          </div>
        </div>
      `
          : ""
      }
    </div>
  `;
}

export function renderDeckNineRow(deck, cardMap, captainMap = null) {
  const groups = [
    { cost: 3, ids: deck.cards_cost3 || [] },
    { cost: 5, ids: deck.cards_cost5 || [] },
    { cost: 8, ids: deck.cards_cost8 || [] },
  ];

  const warBar = renderWarLoadoutBar(deck, cardMap, captainMap);

  return `
    ${warBar}
    <div class="deck-visual-board" aria-label="Composição visual de 9 cartas por custo">
      ${groups
        .map(
          (g) => `
        <div class="deck-visual-group">
          <div class="deck-cost-group-header">
            <span>Custo ${g.cost}</span>
          </div>
          <div class="deck-visual-tiles-row">
            ${g.ids.map((id) => renderVisualCardTile(cardMap.get(id))).join("")}
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}
