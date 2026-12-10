# Guia de QA — Pages (web)

Complemento do papel de QA da esteira do Marujo
([`roles/qa.md`](https://github.com/lucasmarujo/ai-squad/blob/main/roles/qa.md)),
preenchido a partir do modelo
[`guides/qa-produto-modelo.md`](https://github.com/lucasmarujo/ai-squad/blob/main/guides/qa-produto-modelo.md)
com o que foi **medido** no front. Leia no início da validação, antes do primeiro carimbo.

## Comandos

Tudo dentro de `web/`:

| Comando | O que mede |
|---|---|
| `npm run typecheck` | tipos do app e da suíte E2E |
| `npm test` | Vitest: regras espelhadas no front e contrato da API falsa |
| `npm run e2e` | Playwright: telas de ponta a ponta no build de produção |
| `npm run qa` | os três, nessa ordem |
| `npm run e2e:report` | relatório HTML com trace e captura de tela das falhas |

## Ambiente e portas

| Serviço | Porta | Origem |
|---|---|---|
| App em dev | 5173 | `npm run dev` / `npm run dev:mock` |
| App sob teste E2E | 5174 | `playwright.config.ts` → `vite build && vite preview` |
| API Go (só fora do E2E) | 8080 | `API_URL` no proxy do Vite |

- **O E2E roda o build de produção**, que é o mesmo artefato da VPS. Em modo dev, o Vite compila os módulos na primeira carga de cada worker, e isso gerou timeouts que pareciam defeitos.
- **`API_URL` aponta para `127.0.0.1:9`**, uma porta fechada. Uma requisição que escapar da interceptação falha alto em vez de atingir uma API real.
- **Workers: 2.** Com mais Chromes que isso a CPU satura: medimos testes de 30 a 60 s e um `ECONNREFUSED` durante o desmonte. Com 2 workers, os 24 casos rodam em cerca de 45 s.
- **O navegador é o Chrome instalado** (`channel: 'chrome'`); não há download de navegador.
- **Fuso e locale:** `America/Sao_Paulo` e `pt-BR`, como a API. Os testes de unidade rodam com `TZ=UTC` para pegar bug que dependa do fuso da máquina.
- **`reducedMotion: 'reduce'`:** o app respeita a preferência (`MotionConfig reducedMotion="user"`), o que deixa as animações estáveis para o teste.

## Autenticação e massa

- **QA não faz login real no Discord nem usa conta humana.** Para testar o fluxo, a etapa do Discord é simulada: `/api/auth/discord/login` responde 302 direto para `/auth/callback?code=e2e-code&state=e2e-state`. Nos demais casos, o fixture `loggedIn` grava o token de teste (`MOCK_TOKEN`) antes da primeira carga, como um artefato de sessão.
- **A massa é a API falsa** (`src/shared/api/mock.ts`, `createMockApi()`). É uma instância **nova por teste**, com seed próprio e sem estado compartilhado. Ela espelha as regras do Go (veja a matriz abaixo). Se uma regra mudar no backend, este arquivo e o `mock.contract.test.ts` mudam junto.
- **O seed tem uma sugestão da semana passada**, para que a regra "não vota em semana passada" não seja vazia. O teste afirma que esse caso existe antes de medir.
- **Erros que a massa não produz** (403 de quem não está no servidor, 502 do Discord, 409 forçado) se provocam com `api.override(...)`. O teste **conta** que a chamada chegou (`api.count`), porque zero interceptações não é "passou", é "não mediu".

## Instrumentos e armadilhas medidas

- **Interceptação por prefixo de caminho, nunca por substring.** O glob `**/api/**` também casava os módulos do app servidos pelo Vite (`/src/shared/api/client.ts`). Eles recebiam JSON no lugar do código e a página ficava em branco nos 24 casos. Falha uniforme era o instrumento, não o produto. O fixture agora usa `pathname.startsWith('/api/')`.
- **Guarda de escape:** todo `/api` que a página pede precisa ter sido respondido pela API falsa. A lista do que escapou é verificada (vazia) no fim de cada teste.
- **Ação antes da conclusão:** todo caso de "barrado no cliente" afirma **zero** chamadas daquele verbo e rota. Todo caso de escrita afirma **uma** chamada e confere o corpo enviado.
- **Releitura, não eco:** a edição de bio recarrega a página e lê de novo da API.
- **Animação de saída:** no voto, o botão "Votar" da linha votada sai da tela animando. Antes de verificar os botões travados, espere a contagem estabilizar (3), ou a referência envelhece.
- **TanStack Query:** sem retry para 4xx. O estado da consulta (pendente, erro ou sucesso) é dado da medição, então pendente não é "sumiu".
- **StrictMode só existe em dev.** O caso "callback chamado uma vez" mede o comportamento do build de produção. A guarda `useRef` contra o efeito duplo só age em dev, e esse caso **não** a exercita.

## Matriz: regra de negócio → caso

| Regra (README, discovery, API) | Unidade / contrato | E2E |
|---|---|---|
| Login só pelo Discord; callback devolve `{user, token}` | `mock.contract` auth | `auth` login: callback uma vez, token salvo |
| Só membros do servidor (403) | `errors` 403 | `auth` "Ainda não é membro" |
| Discord fora do ar (502) | `errors` 502 | `auth` 502 |
| Login cancelado | — | `auth` cancelado: 0 chamadas |
| Sessão expirada (401) limpa o token | `mock.contract` 401 | `auth` 401 → login e token limpo |
| Rotas protegidas; livro da semana é público | `mock.contract` público × protegido | `auth` redireciona; `/livro-da-semana` sem sessão |
| Resenha: texto + nota 1..5 | `rules` feed; `mock.contract` posts | `feed` sem nota: 0 POST; nota 4 enviada |
| Lendo agora: texto + página ou capítulo | `rules` feed; `mock.contract` posts | `feed` barrado: 0 POST; válido: 1 POST |
| Feed filtra por tipo; `limit` até 100 | `mock.contract` feed | `feed` filtro Resenhas (`type=review`) |
| Postar e votar contam para a sequência; um dia conta uma vez | `mock.contract` streak | `feed` sequência 6 → 7 relida da API |
| Dias e semanas em America/Sao_Paulo | `time` (virada 03:00 UTC, domingo à noite, ano ISO) | fuso do navegador fixado |
| Fixar livro em leitura (`currently_reading_book_id`) | — | `feed` PATCH com o `book_id` do post |
| Sugestão: título, autor e motivo obrigatórios | `rules` books; `mock.contract` | `sugerir` vazio: 0 POST |
| Mesmo livro uma vez por semana | `mock.contract` duplicada | `sugerir` aviso (maiúsculas ignoradas) e 400 da API |
| Um voto por pessoa por semana (409) | `mock.contract` 409 e contagem | `votação` um POST e botões travados; 409 sem erro |
| Não vota em sugestão de semana passada (400) | `mock.contract` com o caso existente | `votação` mensagem própria |
| Livro da semana = mais votado da semana | `mock.contract` book of the week | — |
| Perfil: bio e foto editáveis | `mock.contract` PATCH relido | `perfil` 1 PATCH e releitura; URL inválida: 0 PATCH |
| Perfil de outra pessoa sem edição | `mock.contract` 404 de usuário | `perfil` de outra pessoa |
| Rota inexistente | `mock.contract` 404 (controle negativo) | `navegação` página 404 |
| Admin só para `role: "admin"` do `GET /me` | — | `admin` vê painel e menu; membro não vê (controle negativo: o mesmo /me com role trocado) |
| Painel de admin lê só rotas existentes (semana em São Paulo) | `admin/rules` números, atividade, checklist, virada de domingo | `admin` votação igual a `GET /suggestions` |
| Ações sem rota na API (remover post/membro, PDF e capa) não chamam nada | — | `admin` bloqueadas, com motivo, 0 chamadas além de GET |
| Voto pede confirmação; cancelar não envia | — | `votação` Cancelar e Esc: 0 POST |
| Sair com texto pela metade pede confirmação | — | `sugerir` Continuar editando mantém o texto |
| Trocar a aba do feed não joga a página para cima | — | `feed` rolagem medida a cada quadro, API lenta na 1ª vez (falhava: 947 → 442 antes da correção) |
| Carregamento anunciado só onde espera a API | — | `feed` carregador na 1ª carga; troca de aba mantém a lista (`aria-busy`) |

## O que NÃO cobre

- **A API Go real.** A suíte prova que o front segue o contrato e as regras espelhadas, não que o backend as cumpre (isso é dos testes Go). Um teste contra a API real pede um ambiente com Postgres e uma conta de automação no servidor do Discord: precisa de janela com o Amorim e o Marujo.
- **Layout de celular.** Os casos rodam em 1440×900. Falta um projeto `mobile` no Playwright.
- **Acessibilidade e contraste** não são medidos (pode entrar `@axe-core/playwright`).
- **Julgamento visual** (design, animação) não é coberto: isso pede captura revisada por pessoa.

## Prova de que a suíte sabe falhar

Mutações aplicadas e revertidas em 09/12/2026:

| Mutação | Quem pegou |
|---|---|
| A API falsa aceita um segundo voto na semana | `mock.contract` "first vote 201, second 409…" |
| O front deixa "lendo agora" passar sem página nem capítulo | `rules` feed e E2E "sem página nem capítulo" |

Em cada uma, os demais casos continuaram verdes: a suíte aponta a regra quebrada, não fica toda vermelha.
