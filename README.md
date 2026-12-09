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
internal/domain/    # regras puras (usuário, livro, voto, post, streak)
internal/application/ # casos de uso
internal/infrastructure/ # Postgres, auth, storage
internal/transport/http/ # handlers
web/                # frontend
docs/               # discovery e decisões
```

## Rodando local

```bash
docker compose up -d   # Postgres local
go run ./cmd/api        # API com /health
```

## Roadmap

- MVP: convite, perfil, feed, postar, sugerir, votar, livro da semana, streak.
- v2: curtir e comentar, seguir, notificações, busca de livros.
- v3: clubes por tema, metas de leitura, app mobile.
