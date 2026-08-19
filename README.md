# Meu Portal de Leitura (Protótipo)

Protótipo simples usando Astro + Tailwind (estrutura estática). Arquivos criados neste protótipo:

- `src/components/Reader.astro` — Componente de leitura com overlay, controles de fonte e tema.
- `src/pages/index.astro` — Página inicial com galeria que abre o reader.
- `src/content/livros.json` — Conteúdo estático de exemplo.

Para iniciar o projeto (executar no terminal do VS Code):

```bash
# 1) Crie o projeto Astro (se ainda não criou):
npm create astro@latest meu-portal-leitura

# 2) Entre na pasta do projeto criado (ou copie estes arquivos para a pasta do seu projeto):
cd meu-portal-leitura

# 3) Instale dependências e Tailwind (opcional, recomenda-se):
npm install
npx astro add tailwind

# 4) Rodar em desenvolvimento:
npm run dev
```

Observações:
- Este repositório contém um protótipo estático. Para uploads e área do autor você precisará adicionar backend (Node.js/PHP) e um banco de dados (ex.: MySQL) quando migrar para Hostinger.
- O `Reader` usa eventos do browser: a página dispara `open-reader` com o objeto do livro (veja `src/pages/index.astro`).

Quer que eu adicione um formulário de envio (frontend) e um exemplo de endpoint em Node.js para fazer upload e gravar metadados no MySQL?

Server local (Express) — instruções rápidas

1. Entre na pasta `server`:

```bash
cd server
```

2. Instale dependências:

```bash
npm install
```

3. Crie e configure um arquivo `.env` baseado em `server/.env.example` e aplique o `server/schema.sql` no seu MySQL.

4. Rode o servidor:

```bash
npm run dev
```

O endpoint de upload estará disponível em `http://localhost:3000/api/upload` e os arquivos são servidos em `http://localhost:3000/uploads/<filename>`.

Observação: em desenvolvimento você pode rodar o servidor Node ao lado do Astro; ajuste o `fetch`/proxy se necessário.

Segurança e autenticação

Você pode proteger o endpoint de upload definindo `AUTH_TOKEN` em `server/.env`. O servidor esperará o token no cabeçalho `Authorization: Bearer <token>` ou no cabeçalho `x-api-key`.

Exemplo de uso com `curl`:

```bash
curl -F "title=Meu Livro" -F "author=Fulano" -F "file=@./meu-livro.pdf" -H "Authorization: Bearer <seu-token>" http://localhost:3000/api/upload
```

Autenticação do usuário

- Página de login do usuário: `/login` — contém login por email/senha, login por celular via SMS, botões de login social (placeholders) e recuperação de conta por email/telefone.
- Página de login do admin: `/admin/login` — área separada para administradores.

Endpoints disponíveis (servidor Express):
- `POST /api/auth/register` — body: `{ email, password, name?, phone? }`
- `POST /api/auth/login` — body: `{ email, password }` retorna `{ token, user }`
- `POST /api/auth/send-code` — body: `{ target, method }` (method = `email` or `sms`) envia código
- `POST /api/auth/verify-code` — body: `{ target, code }` valida o código e retorna `{ token, user }`
- `GET /api/auth/social/:provider` — placeholder para OAuth providers

OAuth (Google / Facebook)

1. Crie credenciais no console do Google e no Facebook Developers. Configure os callbacks para:
	- Google: `http://localhost:3000/api/auth/oauth/google/callback`
	- Facebook: `http://localhost:3000/api/auth/oauth/facebook/callback`

2. Defina no `server/.env`:
	- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
	- `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_CALLBACK_URL`

3. Reinicie o servidor Node. Ao clicar nos botões sociais em `/login`, o fluxo OAuth será iniciado e, em caso de sucesso, o usuário será redirecionado para `/?token=<jwt>`.


Observação sobre SMS/e-mail:
- Se não configurar SMTP/Twilio, o servidor fará o envio em modo "mock" (imprime código no console). Configure `server/.env` com `SMTP_*` e `TWILIO_*` para envio real.

