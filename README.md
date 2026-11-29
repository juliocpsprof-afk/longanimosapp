# LonganimosAPP

**Para continuar no seu computador:** [guia de transição para o VS Code](docs/CONTINUAR_NO_VSCODE.md).

ERP para venda, locação e manutenção de equipamentos de construção civil. **Primeiro fluxo de locação implementado para homologação.** Login por usuário/senha, administração de usuários, clientes, equipamentos, locação, entrega, devolução, recebimentos parciais e histórico por responsável.

O fluxo atual trabalha com um equipamento por locação e valor total combinado para o período. Use Clientes → Equipamentos → Locações; abra o detalhe para entregar, devolver, receber e consultar o histórico. Administradores podem cancelar reservas sem recebimentos e estornar recebimentos com justificativa. Vendas, estoque de mercadorias/peças, manutenção, cauções, multas e documentos não fiscais ainda não estão implementados.

## Desenvolvimento

Requisitos: Node.js 24 (versão validada em `.nvmrc`), npm 11, Docker para Supabase. No diretório do checkout:

```sh
npm ci
npm run dev
```

A aplicação usa a porta 5173. `/entrar` autentica usuários existentes no Supabase; `/` abre Locações; `/clientes` e `/equipamentos` oferecem cadastros; `/empresas` lista empresas autorizadas; `/sistema` verifica a API do Worker. Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em arquivo ignorado ou no ambiente. Os exemplos são fictícios. A sessão fica apenas em memória: recarregar exige novo login. Consulte `docs/AUTH_COMPANY_SETUP.md` para ativação.

```sh
npm run check
npm run test:e2e # requer build e Chromium
npm run db:start:database # PostgreSQL local, suficiente nesta etapa
npm run db:start # opcional: stack completa para a futura etapa Auth
npm run db:test
npm run db:stop # preserva dados locais por padrão
```

Instalação padrão do navegador: `npx playwright install --with-deps chromium`. No ambiente Codex atual, usar o Chromium existente com `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium`. Não desabilitar TLS ou baixar binários não verificados.

No Codex, o diretório pessoal é protegido. Usar:

```sh
export npm_config_cache=/workspace/.cache/npm
export XDG_CONFIG_HOME=/workspace/.cache/config
export SUPABASE_HOME=/workspace/.cache/supabase
export WRANGLER_SEND_METRICS=false
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
```

Os processos precisam ser iniciados em cada ambiente restaurado. Reutilizar o checkout existente; não criar worktrees sem pedido explícito. Migrations remotas e push para main exigem autorização. A fundação anterior já foi publicada com autorização; o incremento de Auth/administração foi publicado em homologação em 2026-11-28; primeiro administrador já está provisionado.

## Estrutura e documentação

- `src/app`: composição, roteamento e página técnica.
- `src/modules`: fronteiras documentadas dos domínios planejados.
- `src/shared`: componentes, tokens e funções puras reutilizáveis.
- `src/infrastructure`: adaptadores externos; cliente Supabase público com sessão em memória.
- `worker`: limite HTTP e política de segurança.
- `supabase`: configuração local, migration de privilégios e testes pgTAP transacionais.
- `tests/e2e`: testes do build no runtime local Cloudflare.
- `.github/workflows`: CI sem deploy e sem segredos de produção.

Leia [escopo](docs/PRODUCT_SCOPE.md), [arquitetura](docs/ARCHITECTURE.md), [segurança](docs/SECURITY_MODEL.md), [testes](docs/TESTING.md) e [roadmap](docs/ROADMAP.md). As versões exatas estão em `package.json` e `package-lock.json`; decisões e fontes oficiais em [DECISIONS](docs/DECISIONS.md).

Login por username requer também configuração privada do Worker: veja `.dev.vars.example` e `docs/AUTH_COMPANY_SETUP.md`. As migrations de perfis/username e administração foram aplicadas em homologação em 2026-11-28. `/usuarios` permite ao administrador criar contas e alterar perfil/situação por empresa.

## Atualização — login convencional (2026-11-28)

Por solicitação explícita do proprietário, o login usa apenas username e senha. Não exigir autenticador/TOTP de nenhum perfil. A migration 20261128160000 remove o requisito aal2 preservando usuário autenticado, vínculo ativo, escopo da empresa, papéis, permissões, cotas e auditoria. Esta decisão substitui os requisitos históricos de MFA acima. Logo original aplicada no login e menu.
