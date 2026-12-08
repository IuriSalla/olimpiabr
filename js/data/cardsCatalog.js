/**
 * Catálogo oficial de 79 cartas de Plants on Fire (24 Custo 3 · 33 Custo 5 · 22 Custo 8).
 *
 * Estrutura relacional pronta para Postgres (`card_catalog`):
 * { id, name, name_pt, cost, rarity, tags[], ability_text, base_card_id, variant, image_url }
 *
 * Sem imagens hospedadas de terceiros (respeito aos direitos autorais do jogo);
 * usa placeholder temático + campo opcional `image_url`.
 */

function makeCard(id, name, cost, rarity, tags, ability_text, extra = {}) {
  return {
    id,
    name,
    name_pt: extra.name_pt || name,
    cost,
    rarity, // 'R' (Rara) | 'E' (Épica) | 'L' (Lendária)
    tags, // ['dano', 'buff_atk', 'economia', 'invocacao', 'promocao', 'debuff', 'clone', 'defesa_cura']
    ability_text,
    base_card_id: extra.base_card_id || null,
    variant: extra.variant || null, // null | 'I' | 'II' | 'III'
    image_url: null,
  };
}

export const CARD_ROLES = [
  { id: "dano", label: "Dano", emoji: "💥" },
  { id: "buff_atk", label: "Buff de ATK", emoji: "⚡" },
  { id: "economia", label: "Economia", emoji: "☀️" },
  { id: "invocacao", label: "Invocação", emoji: "🌱" },
  { id: "promocao", label: "Promoção ★", emoji: "⭐" },
  { id: "debuff", label: "Debuff", emoji: "🕸️" },
  { id: "clone", label: "Clone", emoji: "🪞" },
  { id: "defesa_cura", label: "Defesa / Cura", emoji: "🛡️" },
];

export const INITIAL_CARD_CATALOG = [
  // =========================================================================
  // CUSTO 3 (24 cartas)
  // =========================================================================
  makeCard("c3_guaca_sage", "Guaca Sage", 3, "L", ["buff_atk"], "Buff de ATK para aliados."),
  makeCard("c3_jack_o_licks", "Jack-o'-Licks", 3, "E", ["buff_atk"], "Buff de ATK que custa vida do Capitão."),
  makeCard("c3_lychee_babe", "Lychee Babe", 3, "L", ["clone"], "Transforma-se em um Minion aleatório; não ataca."),
  makeCard("c3_garlic_brigade", "Garlic Brigade", 3, "E", ["invocacao"], "Invoca unidades aliadas em campo."),
  makeCard("c3_coco_coinhog", "Coco Coinhog", 3, "L", ["economia"], "Gera economia extra de Suncoins."),
  makeCard("c3_boom_shroom", "Boom Shroom", 3, "L", ["dano"], "Causa dano explosivo em área."),
  makeCard("c3_cheerbloom", "Cheerbloom", 3, "R", ["buff_atk"], "Buff de ATK acessível para o tabuleiro."),
  makeCard("c3_apple_sheriff", "Apple Sheriff", 3, "R", ["dano"], "Dano em área consistente no início."),
  makeCard("c3_tumbleroller", "Tumbleroller", 3, "L", ["invocacao", "defesa_cura"], "Invocação com função defensiva."),
  makeCard("c3_camellia_clerk", "Camellia Clerk", 3, "E", ["economia", "buff_atk"], "Combina economia de Suncoins e buff."),
  makeCard("c3_pom_piper", "Pom Piper", 3, "E", ["buff_atk"], "Amplifica o ATK dos Minions aliados."),
  makeCard("c3_thornmelon", "Thornmelon", 3, "L", ["dano", "debuff"], "Aplica dano contínuo e debuff nos inimigos."),
  makeCard("c3_cabby_trainer", "Cabby Trainer", 3, "E", ["invocacao"], "Invocação de suporte no tabuleiro."),
  makeCard("c3_sister_cherry", "Sister Cherry", 3, "E", ["promocao", "buff_atk"], "Ajuda em promoções ★ e concede buff."),
  makeCard("c3_hogsteen", "Hogsteen", 3, "L", ["invocacao"], "Invoca reforços de alta pressão."),
  makeCard("c3_spudchant", "Spudchant", 3, "R", ["economia"], "Economia via atualização (refresh) grátis da loja."),
  makeCard("c3_pop_gunner", "Pop Gunner", 3, "R", ["dano"], "Dano focado em alvo único."),
  makeCard("c3_princeling", "Princeling", 3, "L", ["promocao"], "Gatilho próprio de auto-promoção ★."),
  makeCard("c3_turnipette", "Turnipette", 3, "L", ["buff_atk"], "Escala o próprio ATK ao longo da partida."),
  makeCard("c3_seed_peon", "Seed Peon", 3, "L", ["economia"], "Gera Suncoins extras para acelerar a loja."),
  makeCard("c3_sharp_sentry", "Sharp Sentry", 3, "E", ["buff_atk"], "Recebe buff conforme Suncoins gastos."),
  makeCard("c3_pine_gangster", "Pine Gangster", 3, "E", ["promocao"], "Acelera promoções de estrelas ★."),
  makeCard("c3_greenkeeper", "Greenkeeper", 3, "E", ["defesa_cura", "buff_atk"], "Cura o Capitão e aplica buff nos aliados."),
  makeCard("c3_bamboscout", "Bamboscout", 3, "R", ["dano"], "Dano direto com ataque rápido."),

  // =========================================================================
  // CUSTO 5 (33 cartas)
  // =========================================================================
  makeCard("c5_headless_jack", "Headless Jack", 5, "L", ["buff_atk"], "Buff proporcional à vida perdida do Capitão."),
  makeCard("c5_peanut_page", "Peanut Page", 5, "E", ["promocao", "buff_atk"], "Ativa promoções ★ com bônus de buff."),
  makeCard("c5_azure_astrologer", "Azure Astrologer", 5, "L", ["economia", "buff_atk"], "Combina economia de Suncoins e buff."),
  makeCard("c5_banana_rang", "Banana-rang", 5, "E", ["dano"], "Dano que ricocheteia entre múltiplos alvos."),
  makeCard("c5_broc_presley", "Broc Presley", 5, "L", ["buff_atk"], "Buff forte de velocidade de ataque."),
  makeCard("c5_leeky_beats", "Leeky Beats", 5, "R", ["buff_atk"], "Aura de ATK para casas adjacentes."),
  makeCard("c5_bardcore_onion", "Bardcore Onion", 5, "E", ["buff_atk"], "Aura de velocidade de ataque em torno de si."),
  makeCard("c5_bombercarrot", "Bombercarrot", 5, "R", ["dano", "promocao"], "Dispara bombas com sinergia de promoção."),
  makeCard("c5_carrot_broker", "Carrot Broker", 5, "E", ["economia"], "Gera economia constante de Suncoins."),
  makeCard("c5_ginger_honcho", "Ginger Honcho", 5, "E", ["invocacao", "buff_atk"], "Invocação acompanhada de buff."),
  makeCard("c5_leafy_trap", "Leafy Trap", 5, "E", ["invocacao", "defesa_cura"], "Invocação com papel defensivo."),
  makeCard("c5_chomper", "Chomper", 5, "L", ["buff_atk"], "Devora unidades Temp e converte em buff permanente."),
  makeCard("c5_fridgeton", "Fridgeton", 5, "L", ["debuff"], "Congela inimigos para ganhar tempo."),
  makeCard("c5_dandelion", "DandeLion", 5, "L", ["debuff"], "Aplica debuff de ATK nos inimigos."),
  makeCard("c5_dr_kraut", "Dr. Kraut", 5, "R", ["promocao", "buff_atk"], "Promoção acessível com buff de suporte."),
  makeCard("c5_dragon_hoarder", "Dragon Hoarder", 5, "E", ["buff_atk", "economia"], "Ganha buff proporcional aos Suncoins acumulados."),
  makeCard("c5_judge_chilius", "Judge Chilius", 5, "L", ["promocao"], "Rebaixa ★ de unidades (conta como promoção)."),
  makeCard("c5_sunkeeper", "Sunkeeper", 5, "R", ["economia"], "Gera Suncoins extras toda rodada."),
  makeCard("c5_glowkeeper", "Glowkeeper", 5, "E", ["promocao", "buff_atk"], "Gatilho de promoção ★ com buff."),
  makeCard("c5_orange_bros", "Orange Bros", 5, "L", ["clone"], "Cria clones para multiplicar a presença no grid."),
  makeCard("c5_limejito", "Limejito", 5, "L", ["economia", "buff_atk"], "Economia de Suncoins combinada com buff."),
  makeCard("c5_violet_magus", "Violet Magus", 5, "L", ["dano"], "Dispara mísseis mágicos (Magic) de alto impacto."),
  makeCard("c5_mangotello", "Mangotello", 5, "L", ["buff_atk"], "Aumenta velocidade de ataque por Minions únicos."),
  makeCard("c5_math_melon", "Math Melon", 5, "E", ["buff_atk"], "Concede buff de atributos ao time."),
  makeCard("c5_berrinetta", "Berrinetta", 5, "E", ["dano", "debuff"], "Dano em área acompanhado de lentidão."),
  makeCard("c5_holly_bat", "Holly Bat", 5, "E", ["debuff", "buff_atk"], "Rouba ATK para fortalecer o próprio lado."),
  makeCard("c5_ghost_orchid", "Ghost Orchid", 5, "L", ["debuff", "buff_atk"], "Rouba ATK em escala lendária."),
  makeCard("c5_gourmand_baker", "Gourmand Baker", 5, "E", ["buff_atk"], "Aplica buffs aos aliados via pães."),
  makeCard("c5_prof_nutter", "Prof. Nutter", 5, "L", ["promocao", "buff_atk"], "Promoção que distribui ATK pela coluna."),
  makeCard("c5_pomblaster", "Pomblaster", 5, "L", ["dano"], "Dano explosivo em área de alto poder."),
  makeCard("c5_shroomurai", "Shroomurai", 5, "L", ["dano"], "Causa dano imediato ao entrarem inimigos."),
  makeCard("c5_sir_rose", "Sir Rose", 5, "R", ["buff_atk", "invocacao"], "Buff dedicado para unidades invocadas."),
  makeCard("c5_grape_gatsby", "Grape Gatsby", 5, "L", ["economia", "buff_atk"], "Economia de luxo somada a buff de ATK."),

  // =========================================================================
  // CUSTO 8 (22 cartas)
  // =========================================================================
  makeCard("c8_alchemush", "Alchemush", 8, "E", ["buff_atk"], "Buff direto de +50 ATK."),
  makeCard("c8_tree_of_light", "Tree of Light", 8, "L", ["dano"], "Causa dano escalado por mana/energia."),
  makeCard("c8_eggydjinn", "Eggydjinn", 8, "L", ["economia", "buff_atk"], "Economia massiva com buff."),
  makeCard("c8_acorn_outlaw", "Acorn Outlaw", 8, "E", ["buff_atk"], "Rouba ATK diretamente das cartas na loja."),
  makeCard("c8_witch_gleditsia", "Witch Gleditsia", 8, "L", ["defesa_cura", "invocacao"], "Concede escudo para unidades invocadas."),
  makeCard("c8_cashew_sage", "Cashew Sage", 8, "L", ["buff_atk"], "Copia o ATK do seu melhor Minion em campo."),
  makeCard("c8_chili_chef", "Chili Chef", 8, "L", ["buff_atk"], "Buffa os Minions ainda na loja antes da compra."),
  makeCard("c8_wicked_mirror", "Wicked Mirror", 8, "E", ["clone", "debuff"], "Clona a Rush Squad para pressionar o oponente."),
  makeCard("c8_floral_friar", "Floral Friar", 8, "E", ["promocao", "buff_atk"], "Acelera promoções ★ com buff de equipe."),
  makeCard("c8_joe_tycoon", "Joe Tycoon", 8, "E", ["buff_atk", "economia"], "Gera buff ao gastar Suncoins."),
  makeCard("c8_lady_tulip", "Lady Tulip", 8, "E", ["buff_atk", "economia"], "Escala buff com base em Suncoins gastos."),
  makeCard("c8_muscle_melon", "Muscle Melon", 8, "E", ["dano"], "Dano pesado focado em derreter chefes."),
  makeCard("c8_chuckleberry", "Chuckleberry", 8, "L", ["clone"], "Gera 3 clones para explodir sinergias de campo."),
  makeCard("c8_rosen_death", "Rosen Death", 8, "L", ["debuff"], "Rebaixa ★ das unidades inimigas."),
  makeCard("c8_pumpkin_king", "Pumpkin King", 8, "L", ["buff_atk"], "Buff massivo escalado por vida perdida do Capitão."),
  makeCard("c8_mister_hiss", "Mister Hiss", 8, "L", ["debuff", "dano"], "Corrói inimigos e derrete defesas."),
  makeCard("c8_sunny_banker", "Sunny Banker", 8, "E", ["invocacao", "economia"], "Invoca Minions de custo 3 e 5."),
  makeCard("c8_will_o_cut", "Will-o-Cut", 8, "E", ["buff_atk"], "Redistribui ATK entre aliados no tabuleiro."),
  makeCard("c8_tomato_twister", "Tomato Twister", 8, "L", ["dano", "buff_atk"], "Cresce permanentemente ao derrotar inimigos."),
  makeCard("c8_valkyris", "Valkyris", 8, "L", ["buff_atk", "dano"], "Iguala seu próprio ATK ao ATK do inimigo."),
  makeCard("c8_archmandrake", "Archmandrake", 8, "L", ["buff_atk", "invocacao"], "Buff poderoso para invocados Temp."),
  makeCard("c8_shamaness", "Shamaness", 8, "L", ["buff_atk"], "Buff forte quando não há Minions duplicados no grid."),
];

export const BOSS_DEFINITIONS = {
  capn_beetlejuice: {
    key: "capn_beetlejuice",
    name: "Cap'n Beetlejuice",
    shortName: "Beetlejuice",
    emblem: "🪲",
  },
  queen_wasp: {
    key: "queen_wasp",
    name: "Queen Wasp",
    shortName: "Queen Wasp",
    emblem: "🐝",
  },
  golden_beetle: {
    key: "golden_beetle",
    name: "Golden Beetle",
    shortName: "Golden Beetle",
    emblem: "🪲",
  },
};

export const EXTREME_CHALLENGE_MULTIPLIERS = [
  100, 130, 170, 220, 280, 370, 480, 630, 820, 1000, 1380, 1800,
];
