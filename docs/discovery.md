# AceleraPages — Discovery e desenho do produto

> Rede social do Clube do Livro do AceleraDev. Versão de discovery — 09/12/2026.
> Regra do projeto: pensar o produto primeiro, construir depois (mesmo processo do SEPA).

## Visão em uma frase

O lugar onde quem é do AceleraDev lê junto: cada pessoa tem um perfil, posta o que está lendo e o que achou, vota no livro da semana e mantém um streak de leitura.

## Problema

O Clube do Livro existe como ideia e conversa, mas não tem um lugar próprio. Sugestões de livro se perdem no chat, ninguém sabe o que os outros estão lendo, e não há nada que faça a pessoa voltar todo dia. Sem um lugar comum, o clube depende da memória de quem organiza.

## Personas

- **Leitor do AceleraDev** — está começando em dev, quer ler mais e quer companhia. Quer mostrar o que está lendo, ver o que os outros acharam e não perder o ritmo.
- **PC (admin)** — organiza o clube e a comunidade. Quer decidir quem entra, ver o que está acontecendo e manter o clima.
- **Pedro (builder)** — constrói o produto e usa ele para mostrar trabalho. Quer um projeto real, com usuários reais, que ele consiga contar numa entrevista.

## O que o produto faz (MVP)

1. **Perfil** — cada usuário tem um perfil: foto, nome, bio curta, o que está lendo agora, streak atual, livros lidos e resenhas.
2. **Feed** — posts da comunidade em ordem cronológica. Tipos de post:
   - **Resenha**: o que achou do livro (texto + nota, ex.: 1 a 5).
   - **Lendo agora**: atualização de leitura (livro + página ou capítulo + comentário curto).
3. **Sugerir livro** — qualquer membro sugere um livro para a semana (título, autor, motivo curto).
4. **Votar no livro da semana** — votação aberta entre os sugeridos; um voto por pessoa por semana; o mais votado vira o livro da semana.
5. **Livro da semana** — página do livro escolhido com o PDF disponível para ler.
6. **Streak** — sequência de dias com atividade de leitura, estilo Duolingo: chama + número de dias no perfil e no feed.

## O que NÃO faz no v1

- Mensagens diretas entre usuários.
- Seguir / seguidores (todo mundo vê o feed de todo mundo).
- Comentários aninhados (no v1, reação simples ao post: curtir).
- Notificações push.
- App mobile (web responsiva primeiro).
- Gamificação além do streak (sem ranking, sem pontos, sem badges no v1).
- Upload de PDF por qualquer usuário (só o admin disponibiliza o PDF do livro da semana).

## Regras de negócio

- **Acesso restrito**: só entra quem é do AceleraDev. Login com Discord (OAuth2): o usuário autoriza com a conta do Discord e o backend verifica se ele é membro do servidor do AceleraDev (guild ID). Quem não é membro recebe 403. Códigos de convite foram descartados em 09/12/2026 — o Discord já é a plataforma da comunidade.
- **Um voto por pessoa por semana.** Voto não pode ser mudado depois de confirmado (v1).
- **Streak**: um dia conta quando o usuário faz pelo menos uma atividade de leitura naquele dia — postar uma resenha, atualizar "lendo agora" ou votar. Um dia sem atividade quebra o streak. Sem "congelamento" de streak no v1.
- **Livro da semana**: sugestões abertas sempre; votação abre num dia fixo da semana e fecha antes da semana começar (ex.: votação de sexta a domingo, livro da semana anunciado na segunda). Decisão pendente: dias exatos.
- **PDF**: só disponibilizar livros em domínio público (ex.: Projeto Gutenberg) ou com autorização do autor/editora. Quando não houver PDF legal, a página do livro linka para compra ou biblioteca, e nunca hospeda o arquivo.
- **Moderação v1**: admin remove post e pode remover usuário. Botão "denunciar" no post, que avisa o admin.

## Telas (MVP)

1. **Feed** — posts cronológicos, com filtro por tipo (tudo / resenhas / lendo agora), botão "postar".
2. **Postar** — escolhe o tipo (resenha ou lendo agora), livro, texto, nota (só resenha).
3. **Livro da semana** — capa, sinopse, PDF para ler, sugestões e votação da próxima semana.
4. **Sugerir livro** — título, autor, motivo.
5. **Perfil** — foto, bio, lendo agora, streak, livros lidos, resenhas do usuário.
6. **Login** — botão "Entrar com Discord".

## Fluxos principais

- **Entrar**: clica "Entrar com Discord" → autoriza no Discord → backend verifica se é membro do servidor do AceleraDev → cria o perfil a partir do Discord (nome e foto) → vê o feed. Quem não é membro recebe erro.
- **Postar o que está lendo**: abre "postar" → tipo "lendo agora" → escolhe o livro → página/capítulo + comentário → publica → streak do dia conta.
- **Resenhar**: abre "postar" → tipo "resenha" → livro + nota + texto → publica → livro vai para "livros lidos".
- **Votar**: abre livro da semana → vê sugeridos → vota em um → voto conta para o streak do dia.
- **Semana nova**: votação fecha → mais votado vira livro da semana → PDF disponível → ciclo recomeça.

## Modelo de dados (rascunho)

- **User**: id, nome, discord_id, discord_username, avatar, foto, bio, criado em.
- **Book**: id, título, autor, capa, sinopse, fonte do PDF (ou link externo).
- **Suggestion**: id, book, sugerido por, semana, motivo.
- **Vote**: id, user, suggestion, semana. Único por (user, semana).
- **Post**: id, user, tipo (resenha / lendo agora), book, texto, nota (resenha), página/capítulo (lendo agora), criado em.
- **ReadingActivity**: id, user, data, tipo de atividade. Base do streak.
- **Streak**: derivado de ReadingActivity — dias consecutivos com atividade até hoje.

## Stack sugerida (proposta, não decisão)

- **Frontend**: React + Vite (ou Next.js, se quiser SSR e rotas prontas). Web responsiva, sem app no v1.
- **Backend**: Go, o stack do Pedro — API REST, mesmo padrão do SEPA.
- **Banco**: Postgres (relações: votos, posts, perfis).
- **Auth**: login com Discord (OAuth2, scopes `identify` + `guilds`), verificação de membro do servidor do AceleraDev, sessão com JWT após o login. Sem senha e sem convite.
- **Arquivos**: PDFs de domínio público servidos de storage (ex.: S3) ou linkados; capas por URL.
- **Deploy**: frontend na Vercel, backend em Fly.io/Render, Postgres gerenciado.

## Riscos e perguntas abertas

1. **Quem aprova a entrada?** Resolvido em 09/12/2026: quem é membro do servidor do AceleraDev no Discord entra; quem não é, não entra. Precisa do aplicativo Discord criado e do guild ID do servidor.
2. **Dias da votação?** Quando abre e fecha a votação do livro da semana?
3. **O que conta para o streak?** Proposta acima: qualquer atividade de leitura no dia. Confirmar.
4. **PDF**: começar só com domínio público é o caminho seguro. Confirmar.
5. **Moderação**: o que acontece com post denunciado — admin decide, sem sistema automático no v1.
6. **Nome e marca**: AceleraPages, ligado ao AceleraDev. Confirmar com o PC.

## Roadmap

- **MVP**: login com Discord, perfil, feed, postar (resenha + lendo agora), sugerir, votar, livro da semana com PDF, streak.
- **v2**: curtir e comentar nos posts, seguir usuários, notificações (novo livro da semana, alguém resenhou), ranking de streak (opcional), busca de livros.
- **v3**: clubes dentro do clube (por tema), metas de leitura, app mobile.
