/**
 * Componentes reutilizáveis de cartas e composição de Guerra de Clubes em Português (BR):
 * - Carta com imagem (Base64/URL), custo (3/5/8), nome e borda/cor por raridade.
 * - Composição de Guerra: Emblema 1 (o) + Capitão ([]) + Emblema 2 (o) + Carta de Empréstimo (opcional)
 *   seguida das 9 cartas (3 custo 3 · 3 custo 5 · 3 custo 8).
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
        <div class="emblem-slot-wrap" title="Emblema ${slotNum} (opcional)">
          <div class="emblem-slot-circle">
            <span class="emblem-slot-label">—</span>
          </div>
          <span class="emblem-slot-caption">Emb. ${slotNum}</span>
        </div>
      `;
    }
    return `
      <div class="emblem-slot-wrap" title="Adereço ${slotNum}: ${escapeHtml(emb.name)}">
        <div class="emblem-slot-circle is-filled">
          ${
            emb.image_url
              ? `<img src="${escapeHtml(emb.image_url)}" alt="${escapeHtml(emb.name)}" />`
              : `<span class="emblem-slot-label">${escapeHtml(cardInitials(emb.name))}</span>`
          }
        </div>
        <span class="emblem-slot-caption">${escapeHtml(emb.name)}</span>
      </div>
    `;
  }

  return `
    <div class="war-deck-loadout" aria-label="Capitão, emblemas e carta de empréstimo">
      <div class="captain-trio" aria-label="Emblema 1, Capitão e Emblema 2">
        ${renderEmblemCircle(emb1, 1)}
        <div class="captain-slot-wrap" title="${capName ? `Capitão: ${escapeHtml(capName)}` : "Sem capitão definido"}">
          <div class="captain-slot-box ${captain ? "is-filled" : ""}">
            ${
              capImg
                ? `<img src="${escapeHtml(capImg)}" alt="${escapeHtml(capName || "Capitão")}" />`
                : `<span class="emblem-slot-label" style="font-size:0.74rem;">${escapeHtml(
                    capName ? cardInitials(capName) : "Cap."
                  )}</span>`
            }
          </div>
          <span class="emblem-slot-caption" style="font-weight:700; color:var(--text-primary); max-width:96px;">
            ${escapeHtml(capName || "Sem capitão")}
          </span>
        </div>
        ${renderEmblemCircle(emb2, 2)}
      </div>

      ${
        loanCard
          ? `
        <div class="loan-card-box is-filled">
          <span class="badge badge-info" style="font-size:0.68rem;">Empréstimo</span>
          ${renderCardChip(loanCard, { showCost: true })}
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
