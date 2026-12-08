/**
 * Catálogo de 79 cartas de Plants on Fire — totalmente adaptado para Português (BR).
 * Mantém `name` (nome original do jogo) para busca/referência e `name_pt` para exibição.
 *
 * Estrutura pronta para Postgres (`card_catalog`):
 * { id, name, name_pt, cost, rarity, tags[], ability_text, base_card_id, variant, image_url }
 */

function makeCard(id, name, name_pt, cost, rarity, tags, ability_text, extra = {}) {
  return {
    id,
    name,
    name_pt,
    cost,
    rarity, // 'R' (Rara) | 'E' (Épica) | 'L' (Lendária)
    tags,
    ability_text,
    base_card_id: extra.base_card_id || null,
    variant: extra.variant || null,
    image_url: null,
  };
}

export const CARD_ROLES = [
  { id: "dano", label: "Dano", emoji: "💥" },
  { id: "buff_atk", label: "Aumento de ATQ", emoji: "⚡" },
  { id: "economia", label: "Economia", emoji: "☀️" },
  { id: "invocacao", label: "Invocação", emoji: "🌱" },
  { id: "promocao", label: "Promoção ★", emoji: "⭐" },
  { id: "debuff", label: "Enfraquecimento", emoji: "🕸️" },
  { id: "clone", label: "Clone", emoji: "🪞" },
  { id: "defesa_cura", label: "Defesa / Cura", emoji: "🛡️" },
];

export const INITIAL_CARD_CATALOG = [
  // =========================================================================
  // CUSTO 3 (24 cartas)
  // =========================================================================
  makeCard("c3_guaca_sage", "Guaca Sage", "Sábio Abacate", 3, "L", ["buff_atk"], "Aumenta o ATQ dos aliados."),
  makeCard("c3_jack_o_licks", "Jack-o'-Licks", "Abóbora Travessa", 3, "E", ["buff_atk"], "Aumenta o ATQ consumindo vida do Capitão."),
  makeCard("c3_lychee_babe", "Lychee Babe", "Bebê Lichia", 3, "L", ["clone"], "Transforma-se em uma planta aleatória; não ataca."),
  makeCard("c3_garlic_brigade", "Garlic Brigade", "Brigada do Alho", 3, "E", ["invocacao"], "Invoca unidades aliadas em campo."),
  makeCard("c3_coco_coinhog", "Coco Coinhog", "Porco-Coco", 3, "L", ["economia"], "Gera economia extra de Moedas Solares."),
  makeCard("c3_boom_shroom", "Boom Shroom", "Cogumelo Bomba", 3, "L", ["dano"], "Causa dano explosivo em área."),
  makeCard("c3_cheerbloom", "Cheerbloom", "Flor Animadora", 3, "R", ["buff_atk"], "Aumenta o ATQ das plantas aliadas."),
  makeCard("c3_apple_sheriff", "Apple Sheriff", "Xerife Maçã", 3, "R", ["dano"], "Causa dano em área constante."),
  makeCard("c3_tumbleroller", "Tumbleroller", "Rola-Espinho", 3, "L", ["invocacao", "defesa_cura"], "Invocação com função defensiva."),
  makeCard("c3_camellia_clerk", "Camellia Clerk", "Balconista Camélia", 3, "E", ["economia", "buff_atk"], "Combina economia solar e fortalecimento."),
  makeCard("c3_pom_piper", "Pom Piper", "Flautista Romã", 3, "E", ["buff_atk"], "Amplia o ATQ das plantas aliadas."),
  makeCard("c3_thornmelon", "Thornmelon", "Melão Espinhoso", 3, "L", ["dano", "debuff"], "Causa dano e enfraquece inimigos."),
  makeCard("c3_cabby_trainer", "Cabby Trainer", "Treinador Repolho", 3, "E", ["invocacao"], "Invoca reforços de apoio no tabuleiro."),
  makeCard("c3_sister_cherry", "Sister Cherry", "Irmã Cereja", 3, "E", ["promocao", "buff_atk"], "Ajuda na promoção ★ e concede bônus."),
  makeCard("c3_hogsteen", "Hogsteen", "Javali Mangostim", 3, "L", ["invocacao"], "Invoca aliados de alta pressão."),
  makeCard("c3_spudchant", "Spudchant", "Batata Mercante", 3, "R", ["economia"], "Atualização grátis da loja."),
  makeCard("c3_pop_gunner", "Pop Gunner", "Atirador Pipoca", 3, "R", ["dano"], "Dano focado em alvo único."),
  makeCard("c3_princeling", "Princeling", "Príncipe Broto", 3, "L", ["promocao"], "Gatilho de autopromoção ★."),
  makeCard("c3_turnipette", "Turnipette", "Nabinha", 3, "L", ["buff_atk"], "Aumenta o próprio ATQ ao longo da partida."),
  makeCard("c3_seed_peon", "Seed Peon", "Peão Semente", 3, "L", ["economia"], "Gera Moedas Solares extras."),
  makeCard("c3_sharp_sentry", "Sharp Sentry", "Sentinela Afiada", 3, "E", ["buff_atk"], "Fica mais forte conforme Moedas Solares gastas."),
  makeCard("c3_pine_gangster", "Pine Gangster", "Gângster Pinha", 3, "E", ["promocao"], "Acelera promoções de estrelas ★."),
  makeCard("c3_greenkeeper", "Greenkeeper", "Guardião Verde", 3, "E", ["defesa_cura", "buff_atk"], "Cura o Capitão e fortalece aliados."),
  makeCard("c3_bamboscout", "Bamboscout", "Batedor Bambu", 3, "R", ["dano"], "Dano direto com ataque rápido."),

  // =========================================================================
  // CUSTO 5 (33 cartas)
  // =========================================================================
  makeCard("c5_headless_jack", "Headless Jack", "Abóbora Sem-Cabeça", 5, "L", ["buff_atk"], "Aumenta o ATQ conforme a vida perdida do Capitão."),
  makeCard("c5_peanut_page", "Peanut Page", "Pajem Amendoim", 5, "E", ["promocao", "buff_atk"], "Ativa promoções ★ com bônus de força."),
  makeCard("c5_azure_astrologer", "Azure Astrologer", "Astróloga Azul", 5, "L", ["economia", "buff_atk"], "Combina economia solar e fortalecimento."),
  makeCard("c5_banana_rang", "Banana-rang", "Bananarangue", 5, "E", ["dano"], "Dano que ricocheteia entre inimigos."),
  makeCard("c5_broc_presley", "Broc Presley", "Brócolis Presley", 5, "L", ["buff_atk"], "Aumenta muito a velocidade de ataque."),
  makeCard("c5_leeky_beats", "Leeky Beats", "Alho-Poró Ritmo", 5, "R", ["buff_atk"], "Aura de ATQ para casas adjacentes."),
  makeCard("c5_bardcore_onion", "Bardcore Onion", "Cebola Bardo", 5, "E", ["buff_atk"], "Aura de velocidade de ataque ao redor."),
  makeCard("c5_bombercarrot", "Bombercarrot", "Cenoura Bomba", 5, "R", ["dano", "promocao"], "Dispara bombas com sinergia de promoção."),
  makeCard("c5_carrot_broker", "Carrot Broker", "Corretor Cenoura", 5, "E", ["economia"], "Gera economia constante de Moedas Solares."),
  makeCard("c5_ginger_honcho", "Ginger Honcho", "Chefe Gengibre", 5, "E", ["invocacao", "buff_atk"], "Invocação acompanhada de bônus."),
  makeCard("c5_leafy_trap", "Leafy Trap", "Armadilha Folha", 5, "E", ["invocacao", "defesa_cura"], "Invocação defensiva no tabuleiro."),
  makeCard("c5_chomper", "Chomper", "Mordedora", 5, "L", ["buff_atk"], "Devora unidades temporárias e ganha bônus permanente."),
  makeCard("c5_fridgeton", "Fridgeton", "Geladão", 5, "L", ["debuff"], "Congela inimigos para segurar a onda."),
  makeCard("c5_dandelion", "DandeLion", "Leão-de-Dente", 5, "L", ["debuff"], "Reduz o ATQ dos inimigos."),
  makeCard("c5_dr_kraut", "Dr. Kraut", "Dr. Chucrute", 5, "R", ["promocao", "buff_atk"], "Promoção acessível com reforço de equipe."),
  makeCard("c5_dragon_hoarder", "Dragon Hoarder", "Dragão Tesouro", 5, "E", ["buff_atk", "economia"], "Ganha força conforme Moedas Solares acumuladas."),
  makeCard("c5_judge_chilius", "Judge Chilius", "Juiz Pimenta", 5, "L", ["promocao"], "Rebaixa ★ de plantas (conta como promoção)."),
  makeCard("c5_sunkeeper", "Sunkeeper", "Guardiã Solar", 5, "R", ["economia"], "Gera Moedas Solares extras toda rodada."),
  makeCard("c5_glowkeeper", "Glowkeeper", "Guardião Brilho", 5, "E", ["promocao", "buff_atk"], "Gatilho de promoção ★ com bônus."),
  makeCard("c5_orange_bros", "Orange Bros", "Irmãos Laranja", 5, "L", ["clone"], "Cria clones no tabuleiro."),
  makeCard("c5_limejito", "Limejito", "Limãogito", 5, "L", ["economia", "buff_atk"], "Economia solar combinada com bônus."),
  makeCard("c5_violet_magus", "Violet Magus", "Mago Violeta", 5, "L", ["dano"], "Dispara mísseis mágicos de alto impacto."),
  makeCard("c5_mangotello", "Mangotello", "Mangotello", 5, "L", ["buff_atk"], "Velocidade de ataque por plantas únicas em campo."),
  makeCard("c5_math_melon", "Math Melon", "Melão Matemático", 5, "E", ["buff_atk"], "Concede bônus de atributos ao time."),
  makeCard("c5_berrinetta", "Berrinetta", "Amoretta", 5, "E", ["dano", "debuff"], "Dano em área com lentidão."),
  makeCard("c5_holly_bat", "Holly Bat", "Morcego Azevinho", 5, "E", ["debuff", "buff_atk"], "Rouba ATQ para fortalecer seu lado."),
  makeCard("c5_ghost_orchid", "Ghost Orchid", "Orquídea Fantasma", 5, "L", ["debuff", "buff_atk"], "Rouba ATQ em escala lendária."),
  makeCard("c5_gourmand_baker", "Gourmand Baker", "Padeiro Gourmet", 5, "E", ["buff_atk"], "Fortalece aliados distribuindo pães."),
  makeCard("c5_prof_nutter", "Prof. Nutter", "Prof. Noz", 5, "L", ["promocao", "buff_atk"], "Promoção que distribui ATQ na coluna."),
  makeCard("c5_pomblaster", "Pomblaster", "Canhão Romã", 5, "L", ["dano"], "Dano explosivo em área."),
  makeCard("c5_shroomurai", "Shroomurai", "Cogumurai", 5, "L", ["dano"], "Causa dano imediato quando inimigos entram."),
  makeCard("c5_sir_rose", "Sir Rose", "Dom Rosa", 5, "R", ["buff_atk", "invocacao"], "Fortalece unidades invocadas."),
  makeCard("c5_grape_gatsby", "Grape Gatsby", "Uva Magnata", 5, "L", ["economia", "buff_atk"], "Economia de luxo com aumento de ATQ."),

  // =========================================================================
  // CUSTO 8 (22 cartas)
  // =========================================================================
  makeCard("c8_alchemush", "Alchemush", "Alquicogumelo", 8, "E", ["buff_atk"], "Concede +50 de ATQ direto."),
  makeCard("c8_tree_of_light", "Tree of Light", "Árvore da Luz", 8, "L", ["dano"], "Causa dano escalado por mana."),
  makeCard("c8_eggydjinn", "Eggydjinn", "Gênio Berinjela", 8, "L", ["economia", "buff_atk"], "Economia forte com bônus de equipe."),
  makeCard("c8_acorn_outlaw", "Acorn Outlaw", "Fora-da-Lei Bolota", 8, "E", ["buff_atk"], "Rouba ATQ diretamente das cartas na loja."),
  makeCard("c8_witch_gleditsia", "Witch Gleditsia", "Bruxa Espinheira", 8, "L", ["defesa_cura", "invocacao"], "Concede escudo para unidades invocadas."),
  makeCard("c8_cashew_sage", "Cashew Sage", "Sábio Caju", 8, "L", ["buff_atk"], "Copia o ATQ da sua planta mais forte."),
  makeCard("c8_chili_chef", "Chili Chef", "Chef Pimenta", 8, "L", ["buff_atk"], "Fortalece plantas ainda na loja."),
  makeCard("c8_wicked_mirror", "Wicked Mirror", "Espelho Maldito", 8, "E", ["clone", "debuff"], "Clona o esquadrão de avanço para o oponente."),
  makeCard("c8_floral_friar", "Floral Friar", "Frei Floral", 8, "E", ["promocao", "buff_atk"], "Acelera promoções ★ e fortalece aliados."),
  makeCard("c8_joe_tycoon", "Joe Tycoon", "Magnata Café", 8, "E", ["buff_atk", "economia"], "Ganha força gastando Moedas Solares."),
  makeCard("c8_lady_tulip", "Lady Tulip", "Dama Tulipa", 8, "E", ["buff_atk", "economia"], "Escala força pelas Moedas Solares gastas."),
  makeCard("c8_muscle_melon", "Muscle Melon", "Melão Maromba", 8, "E", ["dano"], "Dano pesado focado no chefe."),
  makeCard("c8_chuckleberry", "Chuckleberry", "Frutinha Risonha", 8, "L", ["clone"], "Gera 3 clones no tabuleiro."),
  makeCard("c8_rosen_death", "Rosen Death", "Rosa Ceifadora", 8, "L", ["debuff"], "Rebaixa ★ das unidades inimigas."),
  makeCard("c8_pumpkin_king", "Pumpkin King", "Rei Abóbora", 8, "L", ["buff_atk"], "Grande aumento de ATQ por vida perdida."),
  makeCard("c8_mister_hiss", "Mister Hiss", "Senhor Silvo", 8, "L", ["debuff", "dano"], "Corrói inimigos e derrete defesas."),
  makeCard("c8_sunny_banker", "Sunny Banker", "Banqueiro Solar", 8, "E", ["invocacao", "economia"], "Invoca plantas de custo 3 e 5."),
  makeCard("c8_will_o_cut", "Will-o-Cut", "Lâmina Espectral", 8, "E", ["buff_atk"], "Redistribui ATQ entre aliados em campo."),
  makeCard("c8_tomato_twister", "Tomato Twister", "Tomate Tornado", 8, "L", ["dano", "buff_atk"], "Cresce ao derrotar inimigos."),
  makeCard("c8_valkyris", "Valkyris", "Valquíria Íris", 8, "L", ["buff_atk", "dano"], "Iguala o próprio ATQ ao do inimigo."),
  makeCard("c8_archmandrake", "Archmandrake", "Arqui-Mandrágora", 8, "L", ["buff_atk", "invocacao"], "Fortalece unidades invocadas temporárias."),
  makeCard("c8_shamaness", "Shamaness", "Xamã Floral", 8, "L", ["buff_atk"], "Bônus forte quando não há plantas repetidas."),
];

export const BOSS_DEFINITIONS = {
  capn_beetlejuice: {
    key: "capn_beetlejuice",
    name: "Capitão Besouro",
    shortName: "Cap. Besouro",
    emblem: "🪲",
  },
  queen_wasp: {
    key: "queen_wasp",
    name: "Rainha Vespa",
    shortName: "Rainha Vespa",
    emblem: "🐝",
  },
  golden_beetle: {
    key: "golden_beetle",
    name: "Besouro Dourado",
    shortName: "Bes. Dourado",
    emblem: "🪲",
  },
};

export const EXTREME_CHALLENGE_MULTIPLIERS = [
  100, 130, 170, 220, 280, 370, 480, 630, 820, 1000, 1380, 1800,
];
