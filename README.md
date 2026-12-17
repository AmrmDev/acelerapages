<p align="center">
  <img src="web/public/pages-icon-transparent.png" alt="AceleraPages" width="180">
</p>

<h1 align="center">AceleraPages</h1>

<p align="center">
  Rede social do Clube do Livro do AceleraDev. Perfis, feed de resenhas e leituras,<br>
  votação do livro da semana e streak de leitura.
</p>

<p align="center">
  <a href="https://www.aclrpages.com">App ao vivo</a> ·
  <a href="https://api-production-b478b626.up.railway.app/health">API /health</a> ·
  <a href="https://github.com/AmrmDev/acelerapages">Repositório</a>
</p>

## Criadores

**Pedro Amorim**, **Lucas Marujo** e **Willian Figueiredo**, em conjunto com **Pctheonee** (Guilherme Pessoa, criador do AceleraDev).

## Visão

O lugar onde quem é do AceleraDev lê junto: cada pessoa tem um perfil, posta o que está lendo e o que achou, vota no livro da semana e mantém um streak de leitura.

O Clube do Livro existe como ideia e conversa, mas não tinha um lugar próprio. Sugestões de livro se perdiam no chat, ninguém sabia o que os outros estavam lendo, e não havia nada que fizesse a pessoa voltar todo dia. O AceleraPages é esse lugar comum.

## O que o produto faz (MVP)

- **Perfil** — foto, bio, lendo agora, streak atual e maior, livros lidos e resenhas. Acesso restrito a quem é do AceleraDev: login com Discord e verificação de participação no servidor.
- **Feed** — posts cronológicos: resenha (texto + nota de 1 a 5) e "lendo agora" (livro + página/capítulo).
- **Sugerir livro** — qualquer membro sugere um livro para a semana (título, autor, motivo).
- **Votar no livro da semana** — um voto por pessoa por semana; o mais votado vira o livro da semana.
- **Livro da semana** — página do escolhido com o PDF disponível (só domínio público ou autorizado).
- **Streak** — dias consecutivos com atividade de leitura, estilo Duolingo.

Fora do v1: DMs, seguir/seguidores, comentários aninhados, notificações push, app mobile, gamificação além do streak.

O desenho completo do produto está em [docs/discovery.md](docs/discovery.md).

## Como funciona

- **Entrar**: clica "Entrar com Discord" → autoriza no Discord → o backend verifica se é membro do servidor do AceleraDev → cria o perfil a partir do Discord (nome e foto) → vê o feed. Quem não é membro recebe 403.
- **Postar o que está lendo**: abre "postar" → tipo "lendo agora" → escolhe o livro → página/capítulo + comentário → publica → o dia conta no streak.
- **Resenhar**: abre "postar" → tipo "resenha" → livro + nota + texto → publica → o livro vai para "livros lidos".
- **Votar**: abre o livro da semana → vê os sugeridos → vota em um → o voto conta para o streak do dia.
- **Semana nova**: votação fecha → o mais votado vira o livro da semana → PDF disponível → o ciclo recomeça.

## Telas

| Rota do front | Tela | Acesso |
| ------------- | ---- | ------ |
| `/login` | Entrada com Discord | pública |
| `/auth/callback` | Retorno do Discord, confirma a sessão e volta para a página pedida | pública |
| `/` | Feed | logado |
| `/livro-da-semana` | Livro da semana, sugestões e votação | pública |
| `/sugerir` | Sugerir um livro | logado |
| `/me` | Meu perfil | logado |
| `/users/:id` | Perfil de um membro | logado |
| `/admin` | Administração (ações bloqueadas sem rota no backend) | admin |
| `*` | Página não encontrada | pública |

## O webapp

Capturas do app ao vivo (www.aclrpages.com), semana 50:

### Página inicial — "leia junto."

![Página inicial do AceleraPages — "leia junto."](docs/images/landing-leia-junto.png)

### Feed

![Feed do AceleraPages](docs/images/feed.png)

### Livro da semana — "A coragem de não agradar"

![Livro da semana — "A coragem de não agradar"](docs/images/livro-da-semana.png)

### Perfil

![Perfil de um membro no AceleraPages](docs/images/perfil.png)

## API

Base em produção: `https://api-production-b478b626.up.railway.app`. O front chama sempre `/api` na própria origem e a Vercel reescreve para a API, então não há CORS. Autenticação: a sessão é um JWT de 24h guardado num cookie HttpOnly, Secure, SameSite=Lax (`pages.session`), que o navegador envia em toda chamada — o JavaScript nunca vê o token e nada fica no `localStorage`. `Authorization: Bearer <token>` continua aceito nas rotas logadas, para scripts e curl. O login do Discord também usa um cookie HttpOnly de curta duração com o `state`, conferido no callback, para prender o login ao navegador que o começou.

### Rotas

| Método | Rota | Acesso | Descrição |
| ------ | ---- | ------ | --------- |
| GET | `/health` | pública | Status da API → `{"service":"acelerapages","status":"ok"}` |
| GET | `/auth/discord/login` | pública | Redireciona (302) para a autorização do Discord |
| GET | `/auth/discord/callback?code=&state=` | pública | Completa o login → usuário (a sessão vem em cookie HttpOnly) |
| POST | `/auth/logout` | pública | Apaga o cookie de sessão (204) |
| GET | `/auth/session` | logado | Confere se há sessão válida → `{user_id}` (o front pergunta aqui ao carregar) |
| GET | `/book-of-the-week` | pública | Livro mais votado da semana (`suggestion: null` sem votos) |
| GET | `/me` | logado | Perfil + streak + livros lidos + últimas 10 resenhas |
| PATCH | `/me` | logado | Atualiza `bio`, `photo_url`, `currently_reading_book_id` |
| GET | `/users/:id` | logado | Perfil público de um membro |
| POST | `/posts` | logado | Cria resenha ou atualização de leitura (201) |
| GET | `/feed?type=review|reading&limit=&offset=` | logado | Feed cronológico, mais recentes primeiro |
| POST | `/suggestions` | logado | Sugere um livro para a semana (201) |
| GET | `/suggestions?week=YYYY-Www` | logado | Sugestões da semana, mais votadas primeiro |
| POST | `/votes` | logado | Vota numa sugestão (201) — um voto por usuário por semana |
| GET | `/streak/me` | logado | `{current, longest}` |

Paginação: `limit` padrão 20, máximo 100; `offset` padrão 0. Semana no formato ISO `YYYY-Www`; sem `week`, vale a semana atual. Dia e semana são calculados em `America/Sao_Paulo`.

### Exemplos

```bash
# Saúde da API
curl https://api-production-b478b626.up.railway.app/health

# Livro da semana (público)
curl https://api-production-b478b626.up.railway.app/book-of-the-week

# Feed (precisa do token)
curl -H "Authorization: Bearer $TOKEN" \
  "https://api-production-b478b626.up.railway.app/feed?type=review&limit=20"

# Postar uma resenha
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"type":"review","title":"Duna","author":"Frank Herbert","text":"...","rating":5}' \
  https://api-production-b478b626.up.railway.app/posts

# Sugerir um livro
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Duna","author":"Frank Herbert","reason":"Clássico de ficção"}' \
  https://api-production-b478b626.up.railway.app/suggestions

# Votar
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"suggestion_id":"<id>"}' \
  https://api-production-b478b626.up.railway.app/votes
```

### Respostas

**Usuário** (`publicUser`): `id`, `name`, `discord_username`, `bio`, `photo_url`, `currently_reading_book_id`, `role` (`member` | `admin`), `created_at`. O `discord_id` não é exposto (é um identificador interno).

**Perfil** (`GET /me`, `GET /users/:id`): `{user, current_streak, longest_streak, books_read, reviews}` (até 10 resenhas).

**Post**: `id`, `user_id`, `user_name`, `book_id`, `book_title`, `book_author`, `type` (`review` | `reading`), `text`, `rating` (resenha, 1–5), `page` / `chapter` (leitura), `created_at`.

**Sugestão**: `id`, `book_id`, `book` (com `title`, `author`, `cover_url`, `synopsis`, `pdf_url`, `source`), `suggested_by`, `week`, `reason`, `vote_count`, `created_at`.

**Livro da semana**: `{week, votes, suggestion}` — `suggestion: null` quando não há votos.

**Streak**: `{current, longest}`.

### Erros

Todas as respostas de erro são `{"error": "<mensagem>"}`.

| Status | Quando | Mensagem |
| ------ | ------ | -------- |
| 400 | Validação falhou, tipo de post inválido, sugestão de semana passada | `validation failed` / `suggestion is not from the current week` |
| 401 | Sem token ou token inválido | `unauthorized` |
| 403 | Login de quem não é membro do servidor do AceleraDev | `not a member of the AceleraDev Discord server` |
| 404 | Usuário, livro, sugestão ou post não encontrado | `user not found` / `book not found` / `suggestion not found` / `post not found` |
| 409 | Já votou nesta semana | `already voted this week` |
| 502 | Falha na autenticação com o Discord | `discord authentication failed` |
| 500 | Erro interno | `internal error` |

## Regras de negócio

- **Acesso restrito**: só entra quem é membro do servidor do AceleraDev no Discord (OAuth2, escopos `identify` + `guilds`). Não há cadastro por email/senha nem código de convite.
- **Um voto por pessoa por semana**, garantido em código e por constraint única no banco. Voto confirmado não muda. Votar numa sugestão de semana passada retorna 400 e **não** consome o voto da semana.
- **Streak**: um dia conta quando há pelo menos uma atividade de leitura — postar resenha, atualizar "lendo agora" ou votar. Um dia sem atividade quebra o streak. Não há congelamento no v1. Atualizar o livro que está lendo em `PATCH /me` **não** registra atividade.
- **Livro da semana**: o mais votado da semana atual. Mesmo livro só pode ser sugerido uma vez por semana.
- **PDF**: o backend só guarda a `pdf_url` — cópia em domínio público (ex.: Projeto Gutenberg), autorizada, ou link para compra/biblioteca. O backend nunca faz upload de PDF.
- **Semana e dia**: semana ISO (`YYYY-Www`) e dia sempre em `America/Sao_Paulo` — atividade das 21h à meia-noite conta no dia certo.
- **Moderação v1**: o front de admin mostra as ações (definir PDF/capa, remover post, remover membro, denúncias) como bloqueadas — ainda não há rotas de moderação no backend.

## Modelo de dados

PostgreSQL. Arquitetura limpa: `internal/domain` (regras puras), `internal/application` (casos de uso), `internal/infrastructure` (Bun ORM sobre pgx + `database/sql`), `internal/transport/http` (handlers).

| Tabela | Campos principais | Constraints |
| ------ | ----------------- | ----------- |
| `books` | `id`, `title`, `author`, `cover_url`, `synopsis`, `pdf_url`, `source` | `UNIQUE (lower(title), lower(author))` |
| `users` | `id`, `name`, `discord_id`, `discord_username`, `avatar_hash`, `bio`, `photo_url`, `currently_reading_book_id`, `role` | `discord_id UNIQUE`; `role IN ('member','admin')` |
| `suggestions` | `id`, `book_id`, `suggested_by`, `week`, `reason` | `UNIQUE (book_id, week)` |
| `votes` | `id`, `user_id`, `suggestion_id`, `week` | `UNIQUE (user_id, week)` |
| `posts` | `id`, `user_id`, `book_id`, `type`, `text`, `rating`, `page`, `chapter` | `type IN ('review','reading')`; resenha exige `rating` 1–5; leitura exige `page` ou `chapter` |
| `reading_activities` | `id`, `user_id`, `activity_date`, `activity_type` | `UNIQUE (user_id, activity_date, activity_type)`; `activity_type IN ('post','reading_update','vote')` |

O streak é derivado de `reading_activities`: dias consecutivos com atividade até hoje (se não há atividade hoje, conta a partir de ontem).

## Stack

- **Backend**: Go 1.25 — API REST, Bun ORM sobre pgx, PostgreSQL, JWT HS256 (24h), Discord OAuth2.
- **Frontend**: React 19 + Vite + TypeScript + Tailwind v4, TanStack Query, React Router, react-hook-form + zod, Vitest + Playwright.
- **Banco**: Postgres 19 no local (Docker Compose) e 18 em produção (Railway).
- **Deploy**: API + Postgres no Railway, front na Vercel.

```
cmd/api/              # entrypoint da API
cmd/migrate/          # aplica as migrations
internal/domain/      # regras puras (usuário, livro, voto, post, streak)
internal/application/ # casos de uso
internal/infrastructure/ # Postgres (Bun), auth, Discord, config
internal/transport/http/ # rotas, handlers, middleware
migrations/           # schema SQL
web/                  # frontend
docs/                 # discovery e decisões
```

## Variáveis de ambiente

Copie `.env.example` para `.env` e nunca commite o `.env` com segredos reais.

| Variável | Para que serve |
| -------- | -------------- |
| `DATABASE_URL` | Postgres (local: gerado pelo `make setup` no `.env`; sem senha padrão conhecida) |
| `JWT_SECRET` | Segredo do JWT — aleatório seu, com ao menos 32 bytes (a API recusa valores mais curtos no boot) |
| `OAUTH_STATE_SECRET` | Segredo separado do JWT para assinar o `state` do login Discord — aleatório seu, com ao menos 32 bytes, e diferente do `JWT_SECRET` |
| `COOKIE_SECURE` | `true` por padrão (cookies `Secure`); `false` só no dev local em HTTP |
| `DISCORD_CLIENT_ID` | App do Discord |
| `DISCORD_CLIENT_SECRET` | App do Discord |
| `DISCORD_REDIRECT_URI` | Callback do front, ex.: `http://localhost:5173/auth/callback` (produção: `https://www.aclrpages.com/auth/callback`) |
| `DISCORD_GUILD_ID` | ID do servidor do AceleraDev |
| `ADMIN_DISCORD_IDS` | IDs de Discord separados por vírgula — quem vira admin no login (pode ficar vazio) |
| `PORT` | Porta da API (padrão `8080`; o Railway injeta) |

Sem as credenciais do Discord a API e o front sobem e o `/health` responde, mas o login não funciona.

## Rodando local

Pré-requisitos: Docker (com Compose), Go 1.25+, Node.js 22+/npm e `make`.

O caminho principal é o `Makefile` — ele é a preparação oficial do projeto:

```bash
make setup   # do zero: pré-requisitos, .env, Postgres healthy, migrations e dependências
make run     # API na 8080 e front na 5173, com o proxy /api do Vite
make test    # go test ./... no backend + npm test no web/
make         # lista os alvos disponíveis (igual a make help)
```

`make setup` pode rodar quantas vezes quiser: usa um `.env` existente sem sobrescrever, não apaga o banco e não falha se o ambiente já estiver pronto.

Confira se subiu:

```bash
curl http://localhost:8080/health        # {"service":"acelerapages","status":"ok"}
curl http://localhost:5173/api/health    # mesmo retorno, via proxy do Vite
```

E abra http://localhost:5173 no navegador.

### Alternativa manual (sem make)

```bash
# 1. Postgres 19 local (porta 5432). Aguarde ficar "healthy":
docker compose up -d
docker compose ps

# 2. Configuração local (nunca commite o .env):
cp .env.example .env
set -a; . ./.env; set +a

# 3. Aplica o schema (só precisa do DATABASE_URL):
go run ./cmd/migrate

# 4. API na porta 8080 (deixe rodando neste terminal):
go run ./cmd/api
```

Em outro terminal, suba o front:

```bash
cd web
npm install
npm run dev   # http://localhost:5173, com proxy /api -> API na 8080
```

### Modo mock (front sem backend)

```bash
cd web
npm run dev:mock   # API falsa em memória (mesmas rotas, JSON e regras)
```

O login é simulado e os dados são de exemplo; tudo volta ao estado inicial ao recarregar a página. Em produção, `VITE_USE_MOCKS` precisa ficar **sem setar** — se ligada, o front fala com a API falsa em vez da real. O build de produção falha se ela estiver ligada (issue #48): o mock serve dados falsos e um usuário de demonstração com papel de admin.

### Make no Windows

As receitas usam shell POSIX, sem depender de WSL: instale o make (`winget install ezwinports.make`, `choco install make` ou MSYS2) e rode no **Git Bash** (ou no shell do MSYS2). PowerShell e cmd não servem.

## Deploy (Railway + Vercel)

O backend e o Postgres ficam no Railway (plano Free) e o front na Vercel. O front chama `/api` na própria origem e a Vercel reescreve para o Railway, então a API não precisa de CORS — o mesmo desenho do proxy do Vite.

### Railway (API + Postgres)

1. New Project → Deploy from GitHub repo (`AmrmDev/acelerapages`), branch `main`, Auto Deploy ligado (todo push na `main` = novo deploy) e "Wait for CI" ligado, para o deploy só começar com o CI verde. O Auto Deploy só existe depois que um membro do workspace conecta a conta do GitHub no Railway (Settings → Integrations).
2. Add → Database → PostgreSQL (single-node no Free).
3. Variáveis do serviço da API (só nomes; valores nunca vão para o git):
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (rede privada, sem TLS);
   - `JWT_SECRET` — segredo aleatório seu (ao menos 32 bytes; a API não sobe com valor mais curto);
   - `OAUTH_STATE_SECRET` — segredo aleatório seu, diferente do `JWT_SECRET` (ao menos 32 bytes; a API não sobe sem ele);
   - `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_GUILD_ID`;
   - `DISCORD_REDIRECT_URI` = `https://www.aclrpages.com/auth/callback`;
   - `ADMIN_DISCORD_IDS` — ids separados por vírgula (pode ficar vazio);
   - `PORT` é injetado pelo Railway e já é lido pela API.
4. Deploy. Confira `https://api-production-b478b626.up.railway.app/health`.

O `railway.json` da raiz fixa o build (`Dockerfile`), o start em `/app/api`, o pre-deploy `/app/migrate` (aplica as migrations antes do deploy; é idempotente), o healthcheck `/health` e a política de restart (`ON_FAILURE`, 5 tentativas).

**Limites do Free do Railway**: US$ 5 de crédito por mês, 1 projeto com até 3 serviços, 0.5 GB de volume, serviços dormem após 5–10 min sem tráfego (o primeiro request acorda, com alguns segundos de espera) e não há domínio próprio.

### Vercel (front)

1. Import do mesmo repositório, Root Directory `web`, framework Vite (`npm run build`, saída `dist`). Production Branch = `main`: cada push na `main` vira deploy de produção automaticamente (PRs viram preview).
2. `web/vercel.json` já aponta para o domínio do serviço `api` no Railway (`https://api-production-b478b626.up.railway.app`). Se o domínio mudar, atualize o destino aqui.
3. Nenhuma variável de ambiente é obrigatória no front.

### CI/CD

`.github/workflows/ci.yml` roda em PRs e na `main` (Backend, Migrations com Postgres 19, Frontend e build da imagem Docker). `.github/workflows/cd.yml` roda na `main` e publica os binários da API/`migrate` e o `dist` do front como artifact de 14 dias. O deploy real fica com a integração GitHub do Railway e da Vercel (push na `main` = novo deploy).

O que acontece ao mergear um PR na `main`:

1. CI roda; com "Wait for CI" ligado no Railway, o deploy espera os checks passarem.
2. Railway builda o `Dockerfile`, roda o pre-deploy `/app/migrate` e só depois sobe `/app/api`; se a migration falhar, o deploy é abortado e a versão anterior continua no ar.
3. A Vercel publica o front em paralelo.

### Migrations

`cmd/migrate` aplica os arquivos de `migrations/` em ordem de nome e registra cada um na tabela `schema_migrations`:

- cada arquivo roda **uma vez só**, então um `ALTER TABLE` novo pode ser escrito sem `IF NOT EXISTS` que não quebra o deploy seguinte;
- o SQL e o registro entram na mesma transação: ou aplica inteiro, ou nada;
- um advisory lock evita que dois deploys concorrentes apliquem o mesmo arquivo ao mesmo tempo;
- sem nenhum `.sql` no diretório, falha em vez de subir com o schema errado.

Para mudar o esquema, crie `migrations/002_<descricao>.sql` (nunca edite um arquivo já aplicado — ele não roda de novo). Escreva a mudança compatível com a versão que ainda está no ar, porque a migration roda antes do deploy da API.

## Login com Discord

Não há cadastro por email/senha nem código de convite. O login é OAuth2 com o Discord, e só entra quem é membro do servidor do AceleraDev:

1. Crie uma aplicação em https://discord.com/developers/applications (New Application → OAuth2).
2. Em OAuth2 → Redirects, adicione a URL de callback do front — localmente `http://localhost:5173/auth/callback`; em produção, `https://www.aclrpages.com/auth/callback`. Ela precisa ser idêntica a `DISCORD_REDIRECT_URI`.
3. Copie o **Client ID** e o **Client Secret** para `DISCORD_CLIENT_ID` e `DISCORD_CLIENT_SECRET`.
4. Pegue o **id do servidor** (Guild ID): no Discord, ative o Modo Desenvolvedor (Configurações → Avançado), clique com o botão direito no servidor do AceleraDev e copie o ID — é o `DISCORD_GUILD_ID`.
5. Ative os escopos `identify` e `guilds` — o fluxo pede os dois; nenhum escopo privilegiado (bot, membros) é necessário, a aplicação não precisa ser um bot nem entrar no servidor.

Fluxo: `GET /auth/discord/login` redireciona para o Discord → o usuário autoriza → o Discord redireciona para a rota `/auth/callback?code=...` do front, que chama `GET /auth/discord/callback` na API → a API troca o código por um token, confere se o usuário está no servidor do AceleraDev (quem não é membro recebe 403) e cria ou encontra o usuário pelo id do Discord, com nome e foto vindos do perfil. A sessão é um JWT de 24h num cookie HttpOnly, Secure, SameSite=Lax; o front pergunta `GET /auth/session` ao carregar para saber se há sessão.

O `state` do login é assinado com HMAC e válido por 10 minutos, e fica preso ao navegador que começou o login: o login grava o `state` num cookie HttpOnly de curta duração e o callback só aceita um `state` igual ao do cookie (issue #49, reabertura da #13). PKCE (#42) é o follow-up natural, ainda não feito.

## Admins

Não há rota nem tela para promover alguém: quem é admin é decidido em `ADMIN_DISCORD_IDS` (issue #3) — uma lista de ids de usuário do Discord, separados por vírgula, no `.env`. Quem estiver na lista vira admin no primeiro login (ou no próximo login, se já tiver conta). Sem a variável, todo mundo nasce `member` e o `/admin` não abre para ninguém. Remover um id da lista não rebaixa ninguém; para rebaixar, rode no Postgres: `UPDATE users SET role = 'member' WHERE discord_username = '...';`

## Testes e QA

```bash
make test            # go test ./... + npm test no web/
cd web && npm run qa # typecheck + Vitest + Playwright (E2E)
```

O CI roda typecheck, Vitest e build do front — o Playwright (E2E) não roda no CI; rode `npm run qa` localmente antes de mergear. O front tem modo mock (`npm run dev:mock`) e testes de contrato que garantem que o mock segue as mesmas regras da API real.

## Roadmap

- **MVP** (ao vivo): login com Discord, perfil, feed, postar, sugerir, votar, livro da semana, streak.
- **v2**: curtir e comentar, seguir, notificações, busca de livros.
- **v3**: clubes por tema, metas de leitura, app mobile.

## Status

Ao vivo desde 10/12/2026: front em https://www.aclrpages.com (também em https://acelerapages.vercel.app) e API em https://api-production-b478b626.up.railway.app (`/health` ok). Abertas: #3 (decidir os admins), #8 (variáveis de ambiente) e #13 (CSRF do login).
