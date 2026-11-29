# Entrega da etapa 1

Fundação técnica implementada localmente; sem módulos comerciais, deploy, push ou migrations remotas. Repositório inicialmente vazio. Arquivos novos, nenhum arquivo anterior de aplicação sobrescrito.

Arquitetura: monólito modular, React/Vite + Cloudflare Worker e Supabase local. Documentação obrigatória completa; versões fixadas no lockfile e listadas em DECISIONS.md. Segurança HTTP, baseline de privilégios SQL e fixtures RLS testadas. As pastas de domínio documentam fronteiras futuras; não contêm telas falsas.

Resultados: 25 testes unitários, 6 E2E e 10 testes pgTAP passaram; lint, formatação, typecheck, build e npm ci passaram; npm audit reportou zero vulnerabilidades. Detalhes e limites em TESTING.md.

Pendência de ambiente: health checks de Auth/Storage recebem 403 do proxy nos containers. PostgreSQL isolado funciona. Não considerar a stack completa pronta. CI foi escrita, mas não executada no GitHub. Autenticação, RBAC empresarial, MFA obrigatório, operações comerciais e conformidade ASVS completa são etapas futuras.

Foram salvos install_script e start_skill no rascunho do ambiente Codex. Para reutilização, revisar/salvar as configurações e publicar o ambiente pela interface; isto publica o ambiente de desenvolvimento, não faz deploy da aplicação no cliente. Publicação e restauração em uma nova tarefa ainda não foram verificadas.

A desenvolvedora deverá aprovar a próxima etapa, confirmar privacidade/proteções do GitHub, fornecer identidade visual e definir projetos/contas separados, região, domínio, SMTP, requisitos LGPD e RPO/RTO. Nenhum segredo necessário nesta entrega. Próximo incremento recomendado: Auth, empresa, memberships e RBAC com MFA administrativo e testes negativos. Não iniciado automaticamente.

## Inventário de arquivos criados

- `.dev.vars.example`
- `.env.example`
- `.github/workflows/ci.yml`
- `.gitignore`
- `.npmrc`
- `.nvmrc`
- `.prettierignore`
- `.prettierrc.json`
- `AGENTS.md`
- `CHANGELOG.md`
- `README.md`
- `SECURITY.md`
- `components.json`
- `docs/ARCHITECTURE.md`
- `docs/BACKUP_RECOVERY.md`
- `docs/BUSINESS_RULES.md`
- `docs/DATABASE.md`
- `docs/DECISIONS.md`
- `docs/DEPLOYMENT.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/FOUNDATION_DELIVERY.md`
- `docs/PRODUCT_SCOPE.md`
- `docs/ROADMAP.md`
- `docs/SECURITY_MODEL.md`
- `docs/TESTING.md`
- `eslint.config.js`
- `index.html`
- `package-lock.json`
- `package.json`
- `playwright.config.ts`
- `src/app/router.tsx`
- `src/app/shell.tsx`
- `src/app/system-page.tsx`
- `src/infrastructure/supabase/client.test.ts`
- `src/infrastructure/supabase/client.ts`
- `src/main.tsx`
- `src/modules/access/README.md`
- `src/modules/audit/README.md`
- `src/modules/auth/README.md`
- `src/modules/company/README.md`
- `src/modules/customers/README.md`
- `src/modules/dashboard/README.md`
- `src/modules/documents/README.md`
- `src/modules/equipment/README.md`
- `src/modules/finance/README.md`
- `src/modules/inventory/README.md`
- `src/modules/maintenance/README.md`
- `src/modules/products/README.md`
- `src/modules/purchasing/README.md`
- `src/modules/rentals/README.md`
- `src/modules/reports/README.md`
- `src/modules/sales/README.md`
- `src/modules/suppliers/README.md`
- `src/shared/components/ui/button.tsx`
- `src/shared/lib/company-defaults.ts`
- `src/shared/lib/money.test.ts`
- `src/shared/lib/money.ts`
- `src/shared/lib/utils.ts`
- `src/styles.css`
- `supabase/.gitignore`
- `supabase/config.jsonc`
- `supabase/migrations/20261125180000_security_baseline.sql`
- `supabase/tests/database/security_baseline.test.sql`
- `tests/e2e/foundation.spec.ts`
- `tsconfig.json`
- `tsconfig.worker.json`
- `vite.config.ts`
- `vitest.config.ts`
- `worker/index.test.ts`
- `worker/index.ts`
- `wrangler.jsonc`
