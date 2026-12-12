# AceleraPages — Proposta de frontend

> Proposta, não decisão — para o time avaliar. 09/12/2026.
> Objetivo: um frontend em React + Tailwind, organizado em módulos, que siga o mesmo molde do backend (domínio separado de casos de uso, separado de I/O) para que quem conhece um lado se encontre no outro.
>
> **Princípio: o front se adapta à API como ela está.** Nenhuma regra de negócio muda e nenhum código do backend precisa ser alterado. Onde a API ainda não cobre algo que as telas do discovery pedem, isso aparece como observação no fim do documento, para o time decidir.

## Resumo

- **React + Vite + TypeScript** — SPA. O app inteiro fica atrás do login com Discord, então SSR/SEO não trazem ganho, e a API em Go já é o backend: um Next.js duplicaria esse papel.
- **Tailwind CSS** para estilo, com um conjunto pequeno de componentes próprios em `shared/ui` (botão, card, avatar, input, tabs...). Opcional: shadcn/ui como base desses componentes, já que ele copia o código para o projeto em vez de virar dependência.
- **Módulos por feature**, espelhando os pacotes do backend: `auth`, `feed`, `books`, `profile`, `streak`.
- **TanStack Query** para dados do servidor (cache, paginação, invalidação após postar/votar). Sem Redux: o único estado global é a sessão.
- **React Router** para rotas; **react-hook-form + zod** para formulários.

## O molde: como o front espelha o backend

| Backend (Go)                               | Frontend (React)                         | Papel                                         |
| ------------------------------------------ | ---------------------------------------- | --------------------------------------------- |
| `internal/domain/*.go`                     | `modules/*/model/` (`types.ts`, `rules.ts`) | Tipos e regras puras, sem React e sem fetch |
| `internal/application/*.go` (Services)     | `modules/*/hooks/`                       | Casos de uso: `useCreatePost`, `useVote`...   |
| `internal/application/ports.go`            | `modules/*/api.ts` (assinaturas)         | Contrato com a borda                          |
| `internal/infrastructure/*.go` (Postgres)  | `modules/*/api.ts` + `shared/api/client.ts` | I/O: HTTP para a API                       |
| `internal/transport/http/`                 | `modules/*/pages/` e `components/`       | Borda: o que o usuário vê e aciona            |
| `domain/errors.go` + `writeError`          | `shared/api/errors.ts`                   | Status HTTP → erro tipado → mensagem          |
| `cmd/api/main.go` (wiring)                 | `app/` (providers, router)               | Monta tudo                                    |

Regra de dependência, a mesma do backend: **as setas só apontam para dentro**.

```
pages/components → hooks → api.ts → shared/api/client.ts
        ↘            ↘
               model/ (tipos e regras puras — não importa nada de React nem de fetch)
```

E entre módulos: um módulo só importa outro pelo `index.ts` dele (a API pública do módulo), nunca por caminho interno.

## Estrutura

```
web/
  index.html
  vite.config.ts
  tailwind.config.ts
  src/
    main.tsx
    app/
      App.tsx               # providers: QueryClient, AuthProvider, Router
      router.tsx            # rotas + ProtectedRoute
      Layout.tsx            # header (avatar + chama do streak), nav, container
    shared/
      api/
        client.ts           # fetch com baseURL, cookie de sessão (credentials: include), JSON, 401 → logout
        errors.ts           # ApiError + mapa status/mensagem (espelha writeError)
      ui/                   # Button, Card, Avatar, Input, Textarea, Tabs, Badge, EmptyState, Spinner
      lib/                  # formatDate, cn() (classes Tailwind), week.ts (ISO week)
    modules/
      auth/
        model/types.ts      # User, Session
        api.ts              # loginUrl()
        hooks/useSession.ts
        AuthProvider.tsx    # guarda o token, expõe user/logout
        pages/LoginPage.tsx           # "Entrar com Discord"
        pages/AuthCallbackPage.tsx    # lê o token devolvido pela API
        index.ts
      feed/                 # espelha domain/post.go + application/posts.go
        model/types.ts      # Post, PostType ('review' | 'reading')
        model/rules.ts      # zod: review = texto + nota 1..5; reading = texto + página ou capítulo
        api.ts              # getFeed(type, limit, offset), createPost(input)
        hooks/useFeed.ts    # useInfiniteQuery
        hooks/useCreatePost.ts  # mutation; invalida feed, streak e perfil
        components/PostCard.tsx, FeedTabs.tsx, PostForm.tsx, RatingStars.tsx
        pages/FeedPage.tsx, NewPostPage.tsx
        index.ts
      books/                # espelha book.go, suggestion.go, vote.go + application/books.go
        model/types.ts      # Book, Suggestion, Vote, Week
        model/rules.ts      # zod da sugestão (título, autor, motivo)
        api.ts              # getBookOfTheWeek, listSuggestions(week), suggest, vote
        hooks/useBookOfTheWeek.ts, useSuggestions.ts, useSuggest.ts, useVote.ts
        components/BookCover.tsx, SuggestionList.tsx, VoteButton.tsx, BookPicker.tsx
        pages/BookOfTheWeekPage.tsx, SuggestPage.tsx
        index.ts
      profile/              # espelha user.go (Profile) + application/profile.go
        model/types.ts      # Profile
        api.ts              # getMe, getUser(id), updateMe
        hooks/useProfile.ts, useUpdateProfile.ts
        components/ProfileHeader.tsx, ProfileStats.tsx, EditProfileForm.tsx
        pages/ProfilePage.tsx         # /me e /users/:id
        index.ts
      streak/               # espelha streak.go + application/streak.go
        model/types.ts      # Streak { current, longest }
        api.ts              # getMyStreak
        hooks/useMyStreak.ts
        components/StreakFlame.tsx    # chama + dias, usada no header, perfil e feed
        index.ts
```

## Rotas

| Rota                | Página               | Auth     | API                                   |
| ------------------- | -------------------- | -------- | ------------------------------------- |
| `/login`            | LoginPage            | pública  | `GET /auth/discord/login` (redirect)  |
| `/auth/callback`    | AuthCallbackPage     | pública  | recebe `code`+`state` do Discord e chama `GET /auth/discord/callback` |
| `/`                 | FeedPage             | sim      | `GET /feed`                           |
| `/post/new`         | NewPostPage          | sim      | `POST /posts`                         |
| `/book-of-the-week` | BookOfTheWeekPage    | pública* | `GET /book-of-the-week`, `GET /suggestions`, `POST /votes` |
| `/suggest`          | SuggestPage          | sim      | `POST /suggestions`                   |
| `/me`               | ProfilePage          | sim      | `GET /me`, `PATCH /me`                |
| `/users/:id`        | ProfilePage          | sim      | `GET /users/:id`                      |

\* O livro da semana é público na API; sugestões e voto exigem login — a página mostra o livro para todos e a votação só para quem entrou.

## Exemplo do padrão (módulo `books`, voto)

```ts
// modules/books/model/types.ts — espelha domain/suggestion.go
export type Week = `${number}-W${string}`;
export interface Book { id: string; title: string; author: string; cover_url: string; synopsis: string; pdf_url: string }
export interface Suggestion { id: string; book: Book; suggested_by: string; week: Week; reason: string; vote_count: number }

// modules/books/api.ts — a "infrastructure" do front
import { http } from '@/shared/api/client';
export const vote = (suggestionId: string) =>
  http.post<Vote>('/votes', { suggestion_id: suggestionId });

// modules/books/hooks/useVote.ts — o "caso de uso"
export function useVote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: vote,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suggestions'] });
      qc.invalidateQueries({ queryKey: ['book-of-the-week'] });
      qc.invalidateQueries({ queryKey: ['streak', 'me'] }); // votar conta para o streak
    },
  });
}

// modules/books/components/VoteButton.tsx — a borda
// 409 (ErrAlreadyVoted) vira "Você já votou esta semana" via shared/api/errors.ts
```

## Erros (espelho do `writeError`)

`shared/api/errors.ts` converte o status em um erro tipado, com mensagem em português para a UI:

| Status | Erro do domínio        | Mensagem na UI                                   |
| ------ | ---------------------- | ------------------------------------------------ |
| 400    | ErrValidation          | "Confira os campos."                             |
| 401    | ErrUnauthorized        | sessão expirada → logout e volta para `/login`   |
| 403    | ErrNotGuildMember      | "Só membros do servidor do AceleraDev no Discord." |
| 404    | Err*NotFound           | "Não encontrado."                                |
| 409    | ErrAlreadyVoted        | "Você já votou esta semana."                     |
| 502    | ErrDiscordAuth         | "Não deu para falar com o Discord. Tente de novo." |

## Estilo (Tailwind)

- Tokens em `tailwind.config.ts` (cores da marca AceleraDev, raio, fonte) — nada de cor solta no JSX.
- `shared/ui` concentra os componentes base; os módulos compõem a partir deles, sem estilos próprios divergentes.
- Mobile first: o discovery pede web responsiva e sem app no v1. Nav inferior no celular, lateral no desktop.

## Integração com a API como ela está (sem mudar o backend)

### Login com Discord

O fluxo do backend continua igual (state assinado, troca do code, checagem do servidor do AceleraDev, JWT de 24h). Só muda **para onde o Discord devolve o navegador**, que é configuração, não código:

1. `LoginPage` navega para `API/auth/discord/login` → a API redireciona (302) para o Discord com o state assinado.
2. O Discord devolve o navegador para **`FRONT/auth/callback?code=...&state=...`**.
3. `AuthCallbackPage` chama `GET /auth/discord/callback?code=...&state=...` na API via fetch e recebe o JSON `{user}`; a sessão vem num cookie HttpOnly que a API define (issue #30).
4. O navegador envia o cookie de sessão em cada chamada (`credentials: 'include'`), como o README descreve.

Para isso, `DISCORD_REDIRECT_URI` (e o Redirect cadastrado no app do Discord) passa a ser a URL do front: `http://localhost:5173/auth/callback` em dev. A API usa esse mesmo valor tanto no link de autorização quanto na troca do code, então tudo continua consistente. **Ponto para o time confirmar**: o README hoje orienta usar a URL da API nesse campo.

Erros do callback já mapeados pela API: 403 (não é membro do servidor) e 502 (falha no Discord) viram mensagens na `LoginPage`.

### Mesma origem: proxy em vez de CORS

A API não tem CORS, então o front fala com ela pela mesma origem:

- **Dev**: proxy do Vite — `/api/*` → `http://localhost:8080/*` (`vite.config.ts`).
- **Prod**: rewrite da Vercel — `/api/*` → URL pública da API (`vercel.json`).

O `shared/api/client.ts` usa `/api` como baseURL. O navegador nunca faz chamada cross-origin.

### Como as telas lidam com o que a API oferece hoje

| Situação na API                                         | Como o front trata                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------- |
| Post aceita `book_id` **ou** `title + author`           | `PostForm` usa título + autor em texto (não há endpoint de busca de livros). |
| Não há rota "já votei?"                                  | `VoteButton` tenta votar; 409 marca "você já votou esta semana" e desabilita os botões na sessão. |
| `book-of-the-week` = mais votado da semana corrente     | A página mostra "mais votado até agora" com o número de votos, e o estado vazio quando `suggestion` é `null`. |
| Sugestões trazem `suggested_by` (id)                    | Link para `/users/:id`; sem nome/foto até a API devolver isso.            |
| Post traz `user_name`, sem foto                          | Avatar com a inicial do nome; clique leva ao perfil (`user_id`).          |
| `PATCH /me` com `currently_reading_book_id`              | "Fixar no perfil" nos próprios posts "lendo agora" — sempre um `book_id` que já existe. Não conta para o streak. |
| Perfil "lendo agora" sem rota de livro                   | Título/autor achados no feed recente (`/feed?limit=100`) pelo `book_id` fixado; sem livro fixado, mostra o último post "lendo agora" da pessoa. |
| Chama do streak no feed (discovery)                      | O post só traz `user_id`; a sequência vem de `GET /users/:id`, uma vez por autor, em cache. |
| Livro com `pdf_url` vazio                                | Esconde o botão "ler PDF" (regra do discovery: nunca hospedar arquivo).   |

## Observações para o time decidir (não fazem parte desta proposta)

Coisas que apareceram ao mapear as telas do discovery contra a API. Ficam aqui só como registro — **nada disso é necessário para o front começar**:

1. Busca/listagem de livros (`GET /books`) para um seletor de livro ao postar — hoje o mesmo livro pode ser cadastrado com grafias diferentes.
2. Informar se o usuário já votou na semana e em qual sugestão.
3. Nome e foto de quem sugeriu e do autor do post nas respostas.
4. ~~`Vote` não confere se a sugestão é da semana corrente.~~ Resolvido: a API responde 400 `suggestion is not from the current week`.
5. ~~Streak e semana calculados em UTC.~~ Resolvido: dias e semanas em `America/Sao_Paulo` (o front segue o mesmo fuso).
6. O discovery prevê janela de votação (ex.: sexta a domingo, livro anunciado na segunda); hoje o livro da semana é o mais votado da semana corrente, em tempo real.
7. ~~README x código sobre `PATCH /me` e o streak.~~ Resolvido: o README agora diz que só post e voto contam.

## Fora desta proposta

- Admin/moderação (PDF do livro da semana, remover post/usuário, denunciar) — a API ainda não tem as rotas.
- Testes: sugestão de Vitest + Testing Library para `model/rules.ts` e hooks, no mesmo espírito dos testes de domínio em Go.

## Perguntas abertas

1. Ok apontar `DISCORD_REDIRECT_URI` para a rota `/auth/callback` do front (só configuração)?
2. ~~Token em `localStorage` (a API devolve o JWT no JSON do callback) — ok para o MVP?~~ Decidido: não — a sessão vive num cookie HttpOnly emitido pela API (issue #30); o front nunca guarda o token.
3. shadcn/ui como base de `shared/ui`, ou componentes 100% próprios?
4. `web/` no mesmo repositório (como o README já prevê) — confirmar.
5. React + Vite em vez de Next.js — o README deixa as duas opções abertas.
