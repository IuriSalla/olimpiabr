# 🔥🌿 Olímpia BR — Painel do Clã (Plants On Fire)

Site estático mobile-first para acompanhamento de guerras, progressão dos membros, fases, decks recomendados, votações e administração do clã **Olímpia BR** no jogo mobile **[Plants On Fire](https://www.plantsonfire.com/)**.

Projetado para rodar **100% estático no GitHub Pages** (HTML + CSS + JavaScript ES Modules, sem etapa de build), com uma **camada de dados abstrata** (`js/data/repository.js`) pronta para migrar do modo mock (`localStorage`) para **Supabase (Postgres + Auth + RLS)**.

---

## ✨ Funcionalidades incluídas neste Mock Inicial

1. **Início / Placar do Clã (`#/home`)**
   - Resumo da guerra atual, fase ativa com contagem regressiva ao vivo, total de pontos do clã, taxa de membros na meta, deck #1 votado e Top 5 jogadores.
2. **Tabela de Progressão dos Jogadores (`#/players` e `#/players/:id`)**
   - Colunas: apelido, nível, troféus, pontos na guerra atual, pontos acumulados, cargo (`Líder`, `Co-líder`, `Membro`) e última atualização.
   - Ordenação por qualquer coluna, busca por apelido, filtro por cargo e filtro de membros abaixo da meta mínima (com destaque visual).
   - Página de detalhe do jogador com **gráficos de linha (Chart.js)** de evolução de pontos e troféus + histórico completo de guerras e lançamentos.
3. **Painel de Fases da Guerra (`#/phases`)**
   - Fases configuráveis por guerra com indicação clara de **Ativa** (com countdown), **Encerrada** e **Próxima** (com countdown).
   - Decks recomendados por fase (cartas/plantas, estratégia, observações, dificuldade) e **taxa de uso votada pelos jogadores**.
4. **Painel do Jogador (`#/player`)**
   - Envio/atualização da própria pontuação na fase/guerra atual (valor, observação opcional, URL de print opcional validada).
   - Votação no deck usado na fase ativa (1 voto por jogador por fase, alterável enquanto a fase estiver ativa).
   - Histórico das próprias pontuações (com status `Pendente`, `Aprovado` ou `Rejeitado`) e votos.
5. **Painel de Administração (`#/admin`)** — exclusivo para `Líder` e `Co-líder`
   - **Aprovações**: revisar pontuações pendentes, editar o valor antes de aprovar, aprovar ou rejeitar.
   - **Guerras & Fases**: CRUD completo de guerras (incluindo meta mínima) e fases.
   - **Decks & Vínculos**: CRUD completo de decks e priorização por fase com **drag-and-drop** e botões `↑`/`↓`.
   - **Jogadores**: CRUD completo (cadastrar, editar cargo/nível/troféus, ativar/desativar).
   - **Backup & Dados**: exportar/importar backup em JSON, exportar CSV (jogadores e pontuações) e restaurar dados de demonstração.
   - **Login simulado**: seletor `"Entrar como: [jogador]"` no cabeçalho para testar permissões de Líder, Co-líder e Membro comum.

---

## 📁 Estrutura de Arquivos

```text
olimpiabr/
├── index.html
├── README.md
├── css/
│   ├── tokens.css           # Paleta escura (verde + laranja fogo), tipografia e espaçamentos
│   ├── styles.css           # Layout responsivo mobile-first, header e bottom nav
│   └── components.css       # Cards, badges, tabelas, modais, toasts, drag-and-drop
├── js/
│   ├── app.js               # Roteador hash (#/) e bootstrap da aplicação
│   ├── components/
│   │   ├── modal.js         # Modal acessível com Escape e retorno de foco
│   │   ├── navbar.js        # Navegação desktop/mobile + seletor de sessão mock
│   │   └── toast.js         # Notificações toast acessíveis
│   ├── data/
│   │   ├── repository.js    # Interface única da camada de dados (ponto de troca)
│   │   ├── mockAdapter.js   # Adaptador mock (seed + localStorage)
│   │   ├── seed.js          # 20 jogadores, 2 guerras, 8 fases, 8 decks e votos
│   │   └── supabaseAdapter.js # Esqueleto comentado pronto para ligar ao Supabase
│   ├── pages/
│   │   ├── home.js
│   │   ├── players.js
│   │   ├── playerDetail.js
│   │   ├── phases.js
│   │   ├── playerPanel.js
│   │   └── admin.js
│   └── utils/
│       ├── permissions.js   # Regras centralizadas de RBAC
│       └── sanitize.js      # Escape anti-XSS, validação de URL, datas e CSV
└── supabase/
    └── schema.sql           # DDL Postgres + funções auxiliares + políticas RLS
```

---

## 💻 Como rodar localmente

Como o projeto utiliza **ES Modules (`type="module"`)**, abra via um servidor HTTP local (não diretamente por `file://`):

### Opção 1 — Python (recomendado)
```bash
python -m http.server 8000
```
Acesse no navegador: `http://localhost:8000`

### Opção 2 — Node (`npx serve`)
```bash
npx serve .
```

### Opção 3 — VS Code
Instale a extensão **Live Server** e clique em **Go Live** com `index.html` aberto.

---

## 🚀 Como publicar no GitHub Pages

1. Faça commit e push dos arquivos para o repositório `https://github.com/IuriSalla/olimpiabr` na branch `main`:
   ```bash
   git add .
   git commit -m "feat: mock inicial do painel do clã Olímpia BR"
   git push origin main
   ```
2. No GitHub, acesse **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **Deploy from a branch**.
4. Escolha a branch **`main`** e a pasta **`/ (root)`**, depois clique em **Save**.
5. Em 1 a 2 minutos o site estará no ar em:
   `https://iurisalla.github.io/olimpiabr/`

> 💡 Como o roteamento usa hash (`#/home`, `#/players`, `#/phases`, etc.), não há risco de erro 404 ao recarregar páginas no subcaminho `/olimpiabr/`.

---

## 🔌 Próximos passos para ligar o Supabase

> ⚠️ **AVISO IMPORTANTE DE SEGURANÇA:**
> - **NUNCA** coloque a `Secret Key` (`sb_secret_...` / `service_role`) nem a senha do banco PostgreSQL nos arquivos deste repositório público do GitHub Pages.
> - Como você colou a Secret Key e a senha do banco na conversa, recomenda-se **rotacionar (regenerar) a Secret Key e alterar a senha do banco** no painel do Supabase antes de colocar em produção.
> - No front-end estático (`js/data/supabaseAdapter.js`), use **somente** a `SUPABASE_URL` e a **`Publishable Key` (`sb_publishable_...`)**, protegendo todos os dados com **RLS (Row Level Security)**.

### Passo a passo da migração:
1. **Criar tabelas, RLS e os 3 admins base**:
   - No **SQL Editor** do Supabase (`olimpiabr`), execute [`supabase/schema.sql`](./supabase/schema.sql) e depois [`supabase/seed_admins.sql`](./supabase/seed_admins.sql) (cria os 3 usuários base `IuriSalla`, `Admin_02` e `Admin_03` com o mesmo nível de acesso administrativo).
   - **Opcional — subir SQL direto pelo GitHub (GitHub Actions)**: o GitHub Pages em si não executa SQL no banco, mas o repositório inclui o modelo [`supabase/github-workflow-example.yml`](./supabase/github-workflow-example.yml). Para ativá-lo, crie `.github/workflows/supabase-schema.yml` na interface web do GitHub com esse conteúdo, salve a connection string do **Session Pooler (IPv4)** do Supabase no Secret `SUPABASE_DB_URL` (**Settings → Secrets and variables → Actions**) e clique em **Actions → Aplicar SQL no Supabase → Run workflow**.
2. **Configurar Autenticação**:
   - Em **Authentication → Providers**, ative **Email** (Magic Link ou e-mail/senha) ou **Discord/Google** (muito prático para membros de clã no celular).
   - Em **Authentication → URL Configuration**, adicione `https://iurisalla.github.io/olimpiabr/` e `http://localhost:8000` nas Redirect URLs.
3. **Vincular contas aos jogadores**:
   - Ao cadastrar/convidar um membro, vincule o `auth_user_id` na tabela `players` e defina `role = 'lider'` para o seu usuário.
4. **Ativar o adaptador**:
   - Em `js/data/supabaseAdapter.js`, descomente o import do `@supabase/supabase-js` via CDN, configure `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` e descomente as queries.
   - Em `js/data/repository.js`, troque `const activeAdapter = mockAdapter;` para `const activeAdapter = supabaseAdapter;`.
   - Em `js/components/navbar.js`, substitua o seletor mock `"Entrar como"` por um botão de Login/Logout usando `supabase.auth`.
