# Preparação da autenticação privada — Grazia Babys

## Estado atual

- `grazia-admin-worker.js` é uma base inicial, ainda não publicada no Cloudflare.
- O painel atual (`admin.html` / `admin.js`) continua usando o token do GitHub diretamente no navegador.
- Portanto, a senha nova ainda não protege o painel. Não use esta base como autenticação concluída.

## O que falta antes de ativar

1. Criar um Worker no Cloudflare e publicar o código deste diretório.
2. Cadastrar como secrets no Cloudflare, nunca no GitHub: `ADMIN_PASSWORD`, `GITHUB_TOKEN` e `SESSION_SECRET` (mínimo 32 caracteres).
3. Configurar `ALLOWED_ORIGINS` com o domínio oficial do site.
4. Configurar HTTPS, endereço do Worker, cookies e CORS.
5. Ativar limitação de tentativas de login.
6. Atualizar `admin.js` para usar `/auth/login`, `/auth/logout`, `/api/catalogo` e `/api/image`, com `credentials: "include"`.
7. Testar login, sessão, logout, edição, envio de foto e publicação do catálogo.
8. Só então remover a entrada do token antigo do HTML.

## Segurança

Nunca coloque senha, token ou segredo em arquivos do repositório, issues, prints ou mensagens. Use uma senha exclusiva e forte. A sessão planejada expira em oito horas.

## Fluxo planejado

GitHub Pages (vitrine e interface) → Cloudflare Worker (senha, sessão e API privada) → GitHub Contents API (catálogo e fotos).
