# FitApp — código recuperado (backup da Vercel)

Recuperado do deploy de produção na Vercel (deploy original via `vercel deploy`).
Projeto: Vite + React + Supabase.

## Como rodar no seu computador
1. Instale o Node.js (https://nodejs.org)
2. Neste diretorio, rode:
   npm install
   npm run dev
3. Abra o endereço que aparecer (ex.: http://localhost:5173)

A conexão com o Supabase já está pronta no arquivo `.env.local`
(a chave `ANON` é pública — é a mesma que o site publicado usa).

## Estrutura
- index.html ................ pagina base (entra por src/main.jsx)
- src/main.jsx .............. ponto de entrada REAL do app
- src/App.jsx .............. app principal
- src/pages/ ............... AuthPage (login), Onboarding, Painel (admin)
- src/lib/ ................. supabase.js (conexao) e fitCalc.js (calculos)
- supabase/functions/analyze-food/ .. função (analise de comida por IA)
- App.jsx e Painel.jsx (na raiz) ..... PROVAVELMENTE versoes antigas
  (o app publicado usa a pasta src/). Mantidos aqui so por seguranca.

## Como colocar no seu GitHub (repo pedromagnago/fitapp, que ja existe vazio)
Opcao A (site, mais facil):
  github.com/pedromagnago/fitapp -> "Add file" -> "Upload files"
  -> arraste TODAS as pastas/arquivos deste zip -> Commit.
Opcao B (terminal):
  git init && git add . && git commit -m "recupera fitapp"
  git branch -M main
  git remote add origin https://github.com/pedromagnago/fitapp.git
  git push -u origin main

## IMPORTANTE
Revogue o token da Vercel que você me passou (ele ja cumpriu a função):
Vercel -> avatar -> Settings -> Tokens -> apague o token.
