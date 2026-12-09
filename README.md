# AceleraPages

Rede social do Clube do Livro do AceleraDev. Perfis, feed de resenhas e leituras, votação do livro da semana e streak de leitura.

## Visão

O lugar onde quem é do AceleraDev lê junto: cada pessoa tem um perfil, posta o que está lendo e o que achou, vota no livro da semana e mantém um streak de leitura.

## MVP

- **Perfil** — foto, bio, lendo agora, streak, livros lidos e resenhas. Acesso restrito a quem é do AceleraDev (convite).
- **Feed** — posts cronológicos: resenha (texto + nota) e "lendo agora" (livro + página/capítulo).
- **Sugerir livro** — qualquer membro sugere um livro para a semana.
- **Votar no livro da semana** — um voto por pessoa por semana.
- **Livro da semana** — página do escolhido com o PDF disponível (só domínio público ou autorizado).
- **Streak** — dias consecutivos com atividade de leitura, estilo Duolingo.

Fora do v1: DMs, seguir/seguidores, comentários aninhados, notificações push, app mobile.

O desenho completo do produto está em [docs/discovery.md](docs/discovery.md).

## Stack

- Frontend: React + Vite (ou Next.js) — web responsiva.
- Backend: Go — API REST.
- Banco: Postgres.
- Auth: sessão com JWT, cadastro por convite.

## Estrutura

```
cmd/api/            # entrypoint da API
cmd/migrate/        # aplica as migrations e semeia o convite admin
internal/domain/    # regras puras (usuário, livro, voto, post, streak)
internal/application/ # casos de uso
internal/infrastructure/ # Postgres, auth, storage
internal/transport/http/ # handlers
migrations/         # schema SQL
web/                # frontend
docs/               # discovery e decisões
```

## Rodando local

```bash
docker compose up -d   # Postgres local

# Configuração (nunca commite segredos)
export DATABASE_URL="postgres://acelerapages:acelerapages@localhost:5432/acelerapages?sslmode=disable"
export JWT_SECRET="troque-por-um-segredo-forte"
export ADMIN_INVITE_CODE="ACELERA-XXXX"   # semeia um convite na migration

go run ./cmd/migrate  # aplica o schema e semeia o convite
go run ./cmd/api       # API com /health na porta 8080
```

Sem `ADMIN_INVITE_CODE`, nenhum convite é criado — crie um manualmente:

```sql
INSERT INTO invite_codes (code, created_at) VALUES ('ACELERA-XXXX', now());
```

## API

Autenticação: `Authorization: Bearer <token>` em todas as rotas, exceto as marcadas como públicas.

| Método | Rota | Descrição |
| ------ | ---- | --------- |
| GET | `/health` | público — status da API |
| POST | `/auth/register` | público — `{invite_code, name, email, password}` → usuário + token |
| POST | `/auth/login` | público — `{email, password}` → token |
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

Regras aplicadas no backend: cadastro exige convite válido e não usado (o código é consumido no cadastro); um voto por usuário por semana (regra em código + constraint única no banco); postar, atualizar a leitura e votar registram atividade de leitura e alimentam o streak; o PDF do livro da semana é só uma URL para cópia em domínio público ou autorizada — o backend nunca faz upload de PDF.

## Roadmap

- MVP: convite, perfil, feed, postar, sugerir, votar, livro da semana, streak.
- v2: curtir e comentar, seguir, notificações, busca de livros.
- v3: clubes por tema, metas de leitura, app mobile.
