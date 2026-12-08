# 🔥🌿 Olímpia BR — Painel do Clube (Plants on Fire)

Site estático mobile-first (com **Modo Escuro / Modo Claro** opcional) para acompanhar a **Corrida de Pontos do Clube** (*Club Points Race*) no jogo mobile **[Plants on Fire](https://www.plantsonfire.com/)**.

100% estático (HTML + CSS + JavaScript ES Modules, sem build) pronto para o GitHub Pages (`https://iurisalla.github.io/olimpiabr/`), com camada de dados abstrata (`js/data/repository.js`) pronta para migrar de `localStorage` para **Supabase (Postgres + Auth + RLS)**.

---

## ✨ Funcionalidades (alinhadas às regras reais do jogo)

1. **Início (`#/home`)**
   - Semana atual (ciclo terça a terça) com contagem regressiva até virar a semana, total do clube em K e membros na meta.
   - **3 cartões de chefe fixos** (`Cap'n Beetlejuice`, `Queen Wasp` e `Golden Beetle`) com o modificador semanal e o melhor deck votado pelo clube.
   - Top 5 da semana e alerta de membros abaixo da meta.
2. **Tabela de Progressão (`#/players` e `#/players/:id`)**
   - Colunas: apelido, cargo, troféus, **Power %**, melhor pontuação por chefe na semana, total da semana (em K), acumulado (em K) e última atualização.
   - Ordenação por qualquer coluna, busca, filtro por cargo e filtro "Abaixo da meta".
   - Detalhe do membro com marcos de troféus (300 Co-op / 550 Clube / 700 Variantes & Rumble), **gráfico de evolução semanal (Chart.js)**, níveis das cartas-chave e histórico completo.
3. **Painel da Corrida (`#/race`)**
   - Uma aba por chefe com modificador semanal, guia **"Como vencer"** (editável no Admin) e referência dos multiplicadores do *Extreme Challenge*.
   - Decks filtráveis por tier (`Iniciante` / `Intermediário` / `Avançado`), exibindo a **linha oficial de 9 cartas agrupadas por custo (3 / 5 / 8)** com cor por raridade (`Rara`, `Épica`, `Lendária`) e % de votos de uso.
4. **Catálogo de Cartas (`#/cards`)**
   - Todas as **79 cartas** (24 custo 3 · 33 custo 5 · 22 custo 8) filtráveis por custo, raridade, papel (8 tags) e busca textual. Sem hospedagem de imagens de terceiros (placeholder temático + campo opcional `image_url`).
5. **Painel do Jogador (`#/player`)**
   - Envio de pontuação por chefe aceitando `"47"`, `"47,5"` ou `"47000"` (normalizado para `47K`), seleção do deck usado, nota de vida perdida do Capitão e URL opcional de print.
   - Votação no deck usado por chefe (**1 voto por chefe**, editável enquanto a semana estiver ativa) e histórico próprio em abas.
6. **Painel Admin (`#/admin`)** — 3 admins base com acesso igual (`IuriSalla`, `Admin_02`, `Admin_03`)
   - **Aprovações**: editar valor em K, aprovar ou rejeitar pontuações pendentes.
   - **Semanas & Chefes**: CRUD de semanas (cria automaticamente os 3 chefes) e edição do modificador + guia "Como vencer".
   - **Decks**: CRUD com **seletor visual 3/3/3** das 79 cartas validando custos corretos e proibindo carta base + variante juntas, além de priorização por chefe via drag-and-drop ou setas ↑/↓.
   - **Jogadores**: CRUD com `trophies`, `account_power_pct`, cargo e ativação/desativação.
   - **Config & Backup**: campos configuráveis do clube (limite de membros, tentativas por chefe, meta semanal padrão, regra de ranking), exportação/importação JSON e CSV.

---

## 📁 Estrutura de Arquivos

```text
olimpiabr/
├── index.html
├── .nojekyll
├── README.md
├── css/
│   ├── tokens.css                  # Temas Dark/Light + cores de raridade R/E/L e custos 3/5/8
│   ├── styles.css                  # Layout mobile-first, header com toggle de tema e bottom nav
│   └── components.css              # Card chips, grade 3-5-8, chefes, tabelas, picker e modais
├── js/
│   ├── app.js                      # Roteador SPA (#/home, #/players, #/race, #/cards, #/player, #/admin)
│   ├── components/
│   │   ├── cardChip.js             # Chip de carta e linha oficial de 9 cartas (3 grupos de custo)
│   │   ├── icons.js                # Ícones SVG minimalistas (inclui sol/lua do tema)
│   │   ├── modal.js
│   │   ├── navbar.js               # Navegação + toggle Dark/Light + seletor de sessão mock
│   │   └── toast.js
│   ├── data/
│   │   ├── cardsCatalog.js         # Catálogo oficial das 79 cartas + multiplicadores Extreme Challenge
│   │   ├── repository.js           # Camada de dados abstrata (ponto de troca para Supabase)
│   │   ├── mockAdapter.js          # Persistência localStorage + validações 3-5-8 e pontos em K
│   │   ├── seed.js                 # 20 jogadores (3 admins base), 3 semanas, 9 chefes e 6 decks reais
│   │   └── supabaseAdapter.js      # Esqueleto comentado pronto para Supabase
│   ├── pages/
│   │   ├── home.js
│   │   ├── players.js
│   │   ├── playerDetail.js
│   │   ├── race.js
│   │   ├── cards.js
│   │   ├── playerPanel.js
│   │   └── admin.js
│   └── utils/
│       ├── permissions.js
│       └── sanitize.js             # escapeHtml, sanitizeUrl, parsePointsK, validateDeckCards, CSV
└── supabase/
    ├── schema.sql                  # DDL Postgres completo + funções auxiliares + políticas RLS
    ├── seed_admins.sql             # Seed dos 3 administradores base
    └── github-workflow-example.yml # Modelo opcional de GitHub Actions para aplicar SQL
```

---

## 💻 Como rodar localmente e publicar no GitHub Pages

**Localmente:**
```bash
python -m http.server 8000
```
Acesse `http://localhost:8000`. Use o botão de sol/lua no topo para alternar entre **Modo Escuro** e **Modo Claro**, e o seletor ao lado para alternar entre os 3 admins base e os membros.

**GitHub Pages:**
1. Envie as alterações para a branch `main` de `https://github.com/IuriSalla/olimpiabr.git`.
2. Em **Settings → Pages**, selecione **Deploy from a branch** → `main` / `/ (root)` → **Save**.
3. Acesse `https://iurisalla.github.io/olimpiabr/`.

---

## 🔌 Próximos passos para ligar o Supabase

> ⚠️ **Segurança:** nunca coloque a `Secret Key` ou a senha do banco no front-end. Use apenas `SUPABASE_URL` e `Publishable Key` com RLS ativo.

1. Execute [`supabase/schema.sql`](./supabase/schema.sql) e [`supabase/seed_admins.sql`](./supabase/seed_admins.sql) no SQL Editor do Supabase.
2. Em **Authentication → Providers**, ative **Email** ou **Discord/Google** e cadastre `https://iurisalla.github.io/olimpiabr/` nas Redirect URLs.
3. Vincule o `auth_user_id` dos 3 administradores na tabela `players`.
4. Preencha `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em `js/data/supabaseAdapter.js`, descomente as queries e troque `mockAdapter` por `supabaseAdapter` em `js/data/repository.js`.
