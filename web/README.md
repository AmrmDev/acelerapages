# Pages — frontend

React + Vite + TypeScript + Tailwind. Arquitetura e decisões em [../docs/frontend.md](../docs/frontend.md).

## Rodando

```bash
npm install

npm run dev:mock   # sem backend: API falsa em memória (mesmas rotas, JSON e regras)
npm run dev        # com a API Go rodando em http://localhost:8080 (ou API_URL=...)
```

Abra http://localhost:5173.

No modo `dev:mock` o login é simulado e os dados são de exemplo; tudo volta ao estado inicial ao recarregar a página.

## Com a API de verdade

O front fala com a API sempre por `/api` na mesma origem:

- **dev**: o Vite repassa `/api/*` para a API (`vite.config.ts`).
- **produção (Vercel + Railway)**: a Vercel serve o `dist/` e o rewrite de
  `vercel.json` repassa `/api/*` para a API no Railway, removendo o prefixo
  `/api`.

Login com Discord: `DISCORD_REDIRECT_URI` aponta para `<url-do-front>/auth/callback`
(ex.: `http://localhost:5173/auth/callback`), cadastrada também em OAuth2 → Redirects no app do Discord.

## Estrutura

```
src/
  app/        shell: rotas, layout, tema
  shared/     api (client, erros, mock), ui (componentes base), lib
  modules/    auth · feed · books · profile · streak
    <módulo>/model/   tipos e regras puras (espelham internal/domain)
    <módulo>/api.ts   chamadas HTTP (espelha internal/infrastructure)
    <módulo>/hooks/   casos de uso (espelham internal/application)
    <módulo>/components, pages/   a UI
    <módulo>/index.ts API pública do módulo — outros módulos importam só daqui
```
