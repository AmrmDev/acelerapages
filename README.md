# AceleraPages

Rede social do Clube do Livro do AceleraDev. Perfis, feed de resenhas e leituras, votação do livro da semana e streak de leitura.

## Visão

O lugar onde quem é do AceleraDev lê junto: cada pessoa tem um perfil, posta o que está lendo e o que achou, vota no livro da semana e mantém um streak de leitura.

## MVP

- **Perfil** — foto, bio, lendo agora, streak, livros lidos e resenhas. Acesso restrito a quem é do AceleraDev: login com Discord e verificação de participação no servidor do AceleraDev.
- **Feed** — posts cronológicos: resenha (texto + nota) e "lendo agora" (livro + página/capítulo).
- **Sugerir livro** — qualquer membro sugere um livro para a semana.
- **Votar no livro da semana** — um voto por pessoa por semana.
- **Livro da semana** — página do escolhido com o PDF disponível (só domínio público ou autorizado).
- **Streak** — dias consecutivos com atividade de leitura, estilo Duolingo.

Fora do v1: DMs, seguir/seguidores, comentários aninhados, notificações push, app mobile.

O desenho completo do produto está em [docs/discovery.md](docs/discovery.md).

## Stack

- Frontend: React + Vite (ou Next.js) — web responsiva.
- Backend: Go — API REST, com Bun ORM sobre pgx.
- Banco: Postgres.
- Auth: login com Discord OAuth2 (membro do servidor AceleraDev) + sessão com JWT.

## Estrutura

```
cmd/api/            # entrypoint da API
cmd/migrate/        # aplica as migrations
internal/domain/    # regras puras (usuário, livro, voto, post, streak)
internal/application/ # casos de uso
internal/infrastructure/ # Postgres, auth, storage
internal/transport/http/ # handlers
migrations/         # schema SQL
web/                # frontend
docs/               # discovery e decisões
```

## Rodando local

Pré-requisitos: Docker (com Compose), Go 1.25+, Node.js 22+/npm e `make`.

O caminho principal é o `Makefile` — ele é a preparação oficial do projeto:

```bash
make setup   # do zero: pré-requisitos, .env, Postgres healthy, migrations e dependências
make run     # API na 8080 e front na 5173, com o proxy /api do Vite
make test    # go test ./... no backend + npm test no web/
make         # lista os alvos disponíveis (igual a make help)
```

`make setup` pode rodar quantas vezes quiser: usa um `.env` existente sem
sobrescrever, não apaga o banco e não falha se o ambiente já estiver
pronto. Quando não existe `.env`, ele é criado a partir do `.env.example`
(placeholders de dev; troque o `JWT_SECRET` e, para o login funcionar,
preencha as credenciais reais do Discord — seção abaixo). Nunca commite o
`.env`.

Confira se subiu (`make run` deixa a API e o front rodando no mesmo
terminal; pare com Ctrl+C):

```bash
curl http://localhost:8080/health        # {"service":"acelerapages","status":"ok"}
curl http://localhost:5173/api/health    # mesmo retorno, via proxy do Vite
```

E abra http://localhost:5173 no navegador. Com os placeholders do
`.env.example` a API e o front sobem e o `/health` responde, mas o login
com Discord só funciona com as credenciais reais preenchidas no `.env`.

### make no Windows

As receitas do Makefile usam um shell POSIX, sem depender de WSL:

1. Instale o make com `winget install ezwinports.make`, `choco install make`
   ou, no MSYS2, `pacman -S make`.
2. Rode os comandos do `make` no **Git Bash** (ou no shell do MSYS2).
   PowerShell e cmd não servem: o `bash` que eles encontram em
   `C:\Windows\System32` é só o atalho do WSL.
3. O `make setup` checa Docker, Go, Node/npm e a versão do Go, e diz o que
   falta instalar.

### Alternativa manual (sem make)

Os passos são os mesmos que o `make setup` automatiza:

```bash
# 1. Postgres 16 local (porta 5432). Aguarde ficar "healthy":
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

Confira com os mesmos `curl` acima.

## Deploy (Railway + Vercel)

O backend e o Postgres ficam no Railway (plano Free) e o front na Vercel.
O front chama `/api` na própria origem e a Vercel reescreve para o Railway,
então a API não precisa de CORS — o mesmo desenho do proxy do Vite.

### Railway (API + Postgres)

1. New Project → Deploy from GitHub repo (`AmrmDev/acelerapages`), branch
   `main`, Auto Deploy ligado (todo push na `main` = novo deploy) e
   "Wait for CI" ligado, para o deploy só começar com o CI verde.
   O Auto Deploy só existe depois que um membro do workspace conecta a
   conta do GitHub no Railway (Settings → Integrations) com acesso ao
   repositório `AmrmDev/acelerapages` — sem isso não há trigger e merge
   na `main` não deploya sozinho (conferir em `repoTriggers`, hoje vazio).
   O `railway.json` da raiz fixa o build (`Dockerfile`), o start em
   `/app/api`, o pre-deploy `/app/migrate` (aplica as migrations antes do
   deploy; é idempotente), o healthcheck `/health` e a política de restart
   (`ON_FAILURE`, 5 tentativas). Config as Code está em desuso para
   serviços novos: se algum valor não for aplicado, confirme no dashboard
   em Settings → Deploy.
2. Add → Database → PostgreSQL (single-node no Free).
3. Variáveis do serviço da API (só nomes; valores nunca vão para o git):
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (rede privada, sem TLS);
   - `JWT_SECRET` — segredo aleatório seu;
   - `DISCORD_CLIENT_ID`;
   - `DISCORD_CLIENT_SECRET`;
   - `DISCORD_GUILD_ID`;
   - `DISCORD_REDIRECT_URI` = `https://<front>.vercel.app/auth/callback`;
   - `ADMIN_DISCORD_IDS` — ids separados por vírgula (pode ficar vazio);
   - `PORT` é injetado pelo Railway e já é lido pela API.
4. Deploy. Confira `https://<api>.up.railway.app/health`.

### Vercel (front)

1. Import do mesmo repositório, Root Directory `web`, framework Vite
   (`npm run build`, saída `dist`). Production Branch = `main`: cada push
   na `main` vira deploy de produção automaticamente (PRs viram preview).
2. `web/vercel.json` já aponta para o domínio do serviço `api` no Railway
   (`https://api-production-b478b626.up.railway.app`). Se o domínio mudar,
   atualize o destino aqui. O rewrite mantém o front chamando `/api` na
   própria origem (sem CORS) e serve o `index.html` nas rotas do React.
3. Nenhuma env de build é obrigatória (`VITE_USE_MOCKS` é só do `dev:mock`).

### CI/CD

`.github/workflows/ci.yml` roda em PRs e na `main` (Backend, Migrations com
Postgres 16 — aplica tudo duas vezes e roda os testes de integração —,
Frontend e build da imagem). `.github/workflows/cd.yml` roda na `main` e
publica os binários da API/`migrate` e o `dist` do front como artifact de
14 dias. O deploy real fica com a integração GitHub do Railway e da Vercel
(push na `main` = novo deploy). Não há `RAILWAY_TOKEN` nos secrets do
repositório; se for adicionado, use apenas `${{ secrets.RAILWAY_TOKEN }}` —
nunca em texto.

O que acontece ao mergear um PR na `main`:

1. CI roda; com "Wait for CI" ligado no serviço do Railway, o deploy espera
   os checks passarem.
2. Railway builda o `Dockerfile`, roda o pre-deploy `/app/migrate` e só
   depois sobe `/app/api`; se a migration falhar, o deploy é abortado e a
   versão anterior continua no ar.
3. A Vercel publica o front em paralelo (push na `main`).

### Migrations

`cmd/migrate` aplica os arquivos de `migrations/` em ordem de nome e
registra cada um na tabela `schema_migrations`:

- cada arquivo roda **uma vez só**, então um `ALTER TABLE` novo pode ser
  escrito sem `IF NOT EXISTS` que não quebra o deploy seguinte;
- o SQL e o registro entram na mesma transação: ou aplica inteiro, ou nada;
- um advisory lock evita que dois deploys concorrentes apliquem o mesmo
  arquivo ao mesmo tempo;
- sem nenhum `.sql` no diretório, falha em vez de subir com o schema errado.

Para mudar o esquema, crie `migrations/002_<descricao>.sql` (nunca edite um
arquivo já aplicado — ele não roda de novo). Escreva a mudança compatível
com a versão que ainda está no ar, porque a migration roda antes do deploy
da API: adicione coluna como nullable/default, faça backfill, e só remova o
que ninguém usa em um deploy posterior.

### Limites do Free do Railway

US$ 5 de crédito por mês, 1 projeto com até 3 serviços, 0.5 GB de volume,
serviços dormem após 5–10 min sem tráfego (o primeiro request acorda, com
alguns segundos de espera) e não há domínio próprio — domínio custom exige
Hobby (US$ 5/mês). API e banco na mesma rede privada não consomem egress.


## Login com Discord

Não há cadastro por email/senha nem código de convite. O login é OAuth2
com o Discord, e só entra quem é membro do servidor do AceleraDev:

1. Crie uma aplicação em https://discord.com/developers/applications
   (New Application → OAuth2).
2. Em OAuth2 → Redirects, adicione a URL de callback do front —
   localmente `http://localhost:5173/auth/callback`; em produção, a URL
   pública do front, ex.: `https://acelerapages.com/auth/callback`.
   Ela precisa ser idêntica a `DISCORD_REDIRECT_URI`.
3. Copie o **Client ID** e o **Client Secret** para `DISCORD_CLIENT_ID` e
   `DISCORD_CLIENT_SECRET`.
4. Pegue o **id do servidor** (Guild ID): no Discord, ative o Modo
   Desenvolvedor (Configurações → Avançado), clique com o botão direito
   no servidor do AceleraDev e copie o ID — é o `DISCORD_GUILD_ID`.
5. Ative os escopos `identify` e `guilds` — o fluxo pede os dois; nenhum
   escopo privilegiado (bot, membros) é necessário, a aplicação não
   precisa ser um bot nem entrar no servidor.

Fluxo: `GET /auth/discord/login` redireciona para o Discord → o usuário
autoriza → o Discord redireciona para a rota `/auth/callback?code=...`
do front, que chama `GET /auth/discord/callback` na API
→ a API troca o código por um token, confere se o usuário está no
servidor do AceleraDev (quem não é membro recebe 403) e cria ou encontra
o usuário pelo id do Discord, com nome e foto vindos do perfil. A sessão
continua sendo um JWT de 24h, enviado como `Authorization: Bearer`.

## Admins

Não há rota nem tela para promover alguém: quem é admin é decidido em
`ADMIN_DISCORD_IDS` (issue #3) — uma lista de ids de usuário do Discord,
separados por vírgula, no `.env`. Quem estiver na lista vira admin no
primeiro login (ou no próximo login, se já tiver conta). Sem a variável,
todo mundo nasce `member` e o `/admin` não abre para ninguém. Remover um
id da lista não rebaixa ninguém; para rebaixar, rode no Postgres:
`UPDATE users SET role = 'member' WHERE discord_username = '...';`

## API

Autenticação: `Authorization: Bearer <token>` em todas as rotas, exceto as marcadas como públicas.

| Método | Rota | Descrição |
| ------ | ---- | --------- |
| GET | `/health` | público — status da API |
| GET | `/auth/discord/login` | público — redireciona (302) para o Discord |
| GET | `/auth/discord/callback?code=&state=` | público — completa o login → usuário + token |
| GET | `/book-of-the-week` | público — livro mais votado da semana (vazio sem votos) |
| GET | `/me` | perfil + streak + livros lidos + resenhas |
| PATCH | `/me` | `{bio, photo_url, currently_reading_book_id}` |
| GET | `/users/:id` | perfil público de um membro |
| POST | `/posts` | `{type: review\|reading, book_id ou title+author, text, rating, page, chapter}` |
| GET | `/feed?type=review\|reading&limit=&offset=` | feed cronológico |
| POST | `/suggestions` | `{title, author, reason}` |
| GET | `/suggestions?week=YYYY-Www` | sugestões da semana, mais votadas primeiro |
| POST | `/votes` | `{suggestion_id}` — um voto por usuário por semana |
| GET | `/streak/me` | `{current, longest}` |

Regras aplicadas no backend: login só para membros do servidor do AceleraDev no Discord (quem não é membro recebe 403); um voto por usuário por semana (regra em código + constraint única no banco); postar (resenha ou atualização de leitura) e votar registram atividade de leitura e alimentam o streak; atualizar o livro que está lendo em `PATCH /me` não registra atividade; o PDF do livro da semana é só uma URL para cópia em domínio público ou autorizada — o backend nunca faz upload de PDF.

## Roadmap

- MVP: login com Discord, perfil, feed, postar, sugerir, votar, livro da semana, streak.
- v2: curtir e comentar, seguir, notificações, busca de livros.
- v3: clubes por tema, metas de leitura, app mobile.
