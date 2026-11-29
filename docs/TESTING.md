# Estratégia de testes

## Comandos

`npm run check` executa formatação, lint, TypeScript, Vitest e build. `npm run test:e2e` exige build anterior, inicia preview isolado na porta 4173 e testa o Worker real. `npm run db:start:database && npm run db:test` usa apenas Supabase local e fixtures pgTAP com rollback; não aponta para produção.

No Codex usar as variáveis de caminho do README; Chromium instalado pode ser selecionado por `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Em CI instalar o navegador correspondente ao Playwright fixado. Dois workers limitam recursos. Não reutilizar servidor arbitrário durante E2E.

## Cobertura atual

- Vitest: precisão de centavos/limites/formatos inválidos; rejeição de configuração privilegiada e HTTP remoto; métodos e rotas HTTP, HEAD, headers e saúde.
- Playwright: estado real da API, ausência de erros JS/CSP, menu, viewport desktop/mobile sem overflow, fallback SPA, JSON 404 e recuperação após falha simulada explicitamente no teste.
- pgTAP: defaults de grants, schema privado, RLS deny-by-default, leitura/escrita própria e negação cross-user. Fixture não prova autorização empresarial ainda não implementada.

## Próximas etapas

Auth exige testes de sessão expirada/revogada, convites, MFA, força bruta e CSRF conforme modelo. Primeiro domínio exige RLS cross-company, RBAC positivo/negativo, validações do servidor, limites e índices. Operações críticas exigem duas sessões concorrentes, retries idempotentes, rollback parcial, arredondamento e reconciliação. Uploads/XML/exportação exigem entradas maliciosas e limites de recurso.

Não substituir testes de comportamento por snapshots triviais ou silenciar falhas. Não marcar suite sem casos como validada. A CI local e execução no GitHub são evidências distintas. Resultados efetivos desta etapa estão registrados abaixo.

## Limitações diagnosticadas do ambiente

A stack completa do Supabase falhou no health check de Auth/Storage: chamadas locais dos containers passaram pelo proxy e receberam HTTP 403. Não foram ignorados os health checks. O modo PostgreSQL isolado (`db:start:database`) iniciou e os testes SQL foram executados de fato. Auth/Storage completos precisam de correção da rede local de containers pelo ambiente antes da etapa 2.

O download de Chromium via cdn.playwright.dev foi bloqueado; testes usaram Chromium 156 instalado, com Playwright 1.65.1. O navegador oficial da versão de Playwright será usado na CI; esse par específico ainda não foi executado aqui.

O registry inicial public.ecr.aws foi bloqueado; a CLI fez fallback oficial para ghcr.io e baixou imagens verificadas. O runtime Cloudflare avisou que Request.cf remoto não estava disponível e usou metadados locais padrão; nenhuma funcionalidade da fundação depende desses metadados.

## Resultado real — 2026-11-25

| Verificação                                 | Resultado                                                 |
| ------------------------------------------- | --------------------------------------------------------- |
| npm ci                                      | instalação reproduzida pelo lockfile                      |
| Prettier                                    | passou                                                    |
| ESLint, max-warnings 0                      | passou                                                    |
| TypeScript browser/config e Worker          | passou                                                    |
| Vitest                                      | 3 arquivos, 25 testes passaram                            |
| Build Vite + Cloudflare                     | frontend e Worker passaram                                |
| Playwright                                  | 6 testes passaram, desktop e mobile no Chromium instalado |
| Dev server                                  | navegador mostrou Disponível, sem erros JS/CSP            |
| PostgreSQL local / migration                | iniciado saudável; baseline aplicada localmente           |
| pgTAP                                       | 1 arquivo, 10 testes passaram                             |
| Reinício lógico db:start:database           | repetido com stack existente, exit 0                      |
| npm audit                                   | 0 vulnerabilidades reportadas                             |
| Stack completa Auth/Storage                 | falhou em health checks por HTTP 403 do proxy             |
| GitHub Actions remoto                       | workflow criado; não executado no GitHub                  |
| Produção / backup restore / MFA / RBAC real | não executados nem implementados nesta etapa              |

Avisos: npm informa node-domexception transitivo obsoleto e scripts de instalação não aprovados para esbuild/workerd. Binários opcionais instalados pelo lockfile funcionaram no build e no runtime, sem liberar scripts globalmente nem desabilitar verificação. A auditoria não substitui revisão de segurança.

## Incremento Auth/empresa — 2026-11-26

25 testes Vitest passaram. Banco local: 25 testes pgTAP (10 baseline + 15 de acesso à empresa) passaram, inclusive após reinício preservando volumes. Lint, formatação, typecheck e build passaram. npm audit reportou 0 vulnerabilidades.

14 testes Playwright passaram (7 em desktop e 7 em mobile), incluindo cadastro TOTP e rejeição de código inválido. Playwright foi atualizado para rotas protegidas e API Supabase simulada no runner: login/logout, validação de formulário, MFA, negação aal1, erro de senha, indisponibilidade de empresas, sessão não persistente e API Worker real. Esses testes não provam entrega de e-mail, convites, refresh remoto nem autenticação contra Supabase real. A tentativa adicional de iniciar Auth local falhou com HTTP 403 no health check roteado pelo proxy. O PostgreSQL isolado foi restaurado sem reset e os testes de banco passaram novamente. Não usar ignore-health-check.

Build atual gerou aviso de chunk principal acima de 500 kB (aprox. 733 kB minificado, 217 kB gzip). Separação de rotas/bundles pendente de otimização; não foi aumentado o limite para ocultar o aviso.

## Administração de usuários — 2026-11-28

- 41 testes Vitest passaram: inclui autorização antes de provisionamento, origem, ausência de bearer, recusa de JWT, cotas, conflito, separação de credenciais e falha ambígua sem exclusão automática.
- 57 testes pgTAP passaram: inclui MFA/perfil, negação cross-company, bloqueio, último administrador, auditoria, reserva única, conclusão idempotente e revogação do administrador durante cadastro.
- 18 testes Playwright passaram (desktop/mobile): cadastro administrativo, perfil padrão Atendimento e vendas, feedback de último administrador e negação da rota para atendimento. APIs Auth/provisionamento são simuladas no runner; SQL é executado separadamente no PostgreSQL real local.
- Formatação, lint sem avisos, TypeScript e build passaram. Aviso de bundle principal permanece (~743 kB minificado, 218 kB gzip).
- Nenhuma migration, criação de conta ou publicação remota executada neste incremento. Integração completa com Auth real, recuperação de senha/fator e concorrência de duas conexões ainda exigem homologação dedicada antes de produção.

## Login convencional — 2026-11-28

41 testes Vitest, 57 pgTAP e 16 Playwright passaram. Os testes atuais validam sessão aal1 autorizada, isolamento/perfis preservados e ausência de chamadas para fatores MFA; os casos antigos específicos de TOTP foram substituídos conforme requisito do proprietário. Build, lint e TypeScript passaram. Em homologação, consulta sob role authenticated/aal1 confirmou acesso do administrador à empresa sem alterar dados.

## Fluxo operacional de locação — 2026-11-28

49 testes Vitest e 100 pgTAP passaram. 18 testes Playwright passaram em desktop/mobile, incluindo o caminho de atendimento: cliente → patrimônio → locação → entrega → recebimento parcial → devolução mantendo saldo → quitação → histórico. As APIs são simuladas no runner de UI; regras de negócio são exercitadas no PostgreSQL real local.

scripts/test-rental-concurrency.py usa duas conexões simultâneas no container PostgreSQL local, com fixtures por UUID e limpeza limitada à empresa de teste. Validou exclusão de duas reservas concorrentes e recusa do segundo recebimento concorrente que ultrapassaria o saldo. Fixtures removidas ao final. Testes SQL também verificam isolamento entre empresas, funcionário bloqueado, idempotência/payload diferente, dinheiro exato, estorno único, cancelamento administrativo e auditoria.

Em homologação, duas migrations aplicadas após comparação integral do histórico. Smoke transacional sob role authenticated/aal1 do admin criou dados temporários, percorreu entrega/recebimento/devolução, verificou replay e atribuição financeira e executou ROLLBACK. Nenhum cliente, equipamento ou locação de teste permaneceu. Esse smoke verifica banco/RLS e não representa login do usuário pelo navegador. Site/rotas/API e assets novos retornaram HTTP 200; consulta anônima à tabela rentals foi negada. Lint, TypeScript e build passaram; aviso do bundle principal (~764 kB minificado) permanece documentado.
