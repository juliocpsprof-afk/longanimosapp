# Decisões técnicas

## ADR 001 — Monólito modular

Aceito para fundação. Um repositório, frontend e Worker, PostgreSQL como limite transacional. Evita operações distribuídas desnecessárias e permite testar invariantes no banco. Os módulos estão documentados, não simulados.

## ADR 002 — Ferramentas fixadas

Node 24 e npm 11; versões estáveis consultadas no registry e dependências diretas fixadas, lockfile obrigatório. Vite 8 compatível com plugin Cloudflare 1.70 e plugin React 6 pelos peerDependencies. TypeScript strict com noUncheckedIndexedAccess e exactOptionalPropertyTypes. Revisar upgrades em PR com todos os checks; não atualizar silenciosamente durante setup.

## ADR 003 — Worker também aplica headers aos assets

`run_worker_first=true` e binding ASSETS, fallback SPA; `/api/*` nunca cai no HTML. Política CSP restritiva é exercitada no build com browser real. Implica invocação do Worker para assets e revisão de custo antes da produção. Nenhum deploy configurado. Em desenvolvimento, nonce efêmero gerado com randomBytes por inicialização autoriza o preâmbulo React/HMR via html.cspNonce do Vite; sem unsafe-inline e ausente do build/preview.

## ADR 004 — Supabase local sem dados comerciais

CLI fixada e configuração gerada pela versão instalada, reduzida aos serviços necessários. PostgreSQL 17 local; confirmar versão do futuro projeto antes de migrar. API sem autoexposição, signup desabilitado, TOTP habilitado sem alegar enforcement. Migration de privilégios apenas; schema completo aguarda etapa de domínio. API client público preparado, sessão não implementada.

## ADR 005 — Dependências sob demanda

TanStack Query e Router utilizados já. TanStack Table, React Hook Form e resolvers serão adicionados quando houver tabelas/formulários. Sem pacotes não usados apenas para aparentar estrutura. shadcn/ui preparado via components.json e Button local adaptado; não requer serviço externo em runtime.

## ADR 006 — Dinheiro e tempo

Transporte monetário em string; bigint em centavos para operações atuais. Custos fracionários futuros exigem decimal exato/SQL numeric e política aprovada. Instantes timestamptz, datas civis date, timezone inicial America/Bahia configurável, locale pt-BR e BRL.

## ADR 007 — Ambiente restrito

Caches de npm/Wrangler/Supabase em `/workspace/.cache`, sem alterar HOME. Chromium existente como override explícito de Playwright, pois o download de navegador foi bloqueado. CI usa o navegador fixado do Playwright. Não desabilitar validação TLS nem contornar a política de rede.

## Fontes oficiais consultadas

Sites de documentação bloquearam acesso por política de rede. Conteúdo oficial foi lido dos repositórios dos próprios projetos via raw.githubusercontent.com:

- [Cloudflare Vite get started](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/workers/vite-plugin/get-started.mdx) e [React + Vite](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/workers/framework-guides/web-apps/react.mdx).
- [Vite guide](https://github.com/vitejs/vite/blob/main/docs/guide/index.md).
- [Supabase CLI getting started](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/local-development/cli/getting-started.mdx) e ajuda da CLI instalada.
- [Tailwind Vite plugin](https://github.com/tailwindlabs/tailwindcss/blob/main/packages/%40tailwindcss-vite/README.md).
- [shadcn/ui Vite](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/installation/vite.mdx).
- [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/tree/master/5.0/en), especialmente encoding/sanitization.

Consulta em 2026-11-25. Fontes de branches móveis devem ser revalidadas em upgrades; o lockfile fixa a instalação desta entrega.

## Aprovações e informações futuras

Logomarca, configuração de projetos/contas, região e custos, regras finais de locação e arredondamento, contato de segurança, retenção LGPD, RPO/RTO e SMTP. Não são necessárias credenciais para esta fundação; inserir segredos futuros somente no provedor seguro. Repositório privado e proteções de main precisam de verificação administrativa antes do primeiro envio.

## Versões principais fixadas

| Dependência             | Versão  |
| ----------------------- | ------- |
| react                   | 19.3.1  |
| react-router            | 8.5.3   |
| @tanstack/react-query   | 5.108.4 |
| @supabase/supabase-js   | 2.119.2 |
| zod                     | 4.6.7   |
| typescript              | 6.0.3   |
| vite                    | 8.3.8   |
| @cloudflare/vite-plugin | 1.70.2  |
| wrangler                | 4.168.0 |
| tailwindcss             | 4.3.5   |
| vitest                  | 5.1.2   |
| @playwright/test        | 1.65.1  |
| supabase                | 3.4.0   |

## ADR 008 — Primeiro incremento de autenticação

Usuário autorizou continuar a construção após fornecer a logo. Implementados login/logout, sessão em memória e TOTP pelo SDK oficial; sem cookies ou armazenamento persistente de tokens, recarga exige login. MFA exigido para todos no primeiro modelo de acesso, simplificando negação por padrão; restrição aplicada no banco, não só no componente. Supabase Data API valida JWT e RLS filtra company.read/company.update por membership ativo. Permissões não são inferidas do nome do papel.

React Hook Form e @hookform/resolvers adicionados porque há formulário real. Implementada apenas consulta de empresas; convites, recuperação e administração de usuários não são simulados. Sem atualização do banco remoto ou deploy desta etapa.

Fontes oficiais consultadas: [TOTP](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/auth/auth-mfa/totp.mdx), [passwords](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/auth/passwords.mdx) e implementação/tipos do SDK fixado.

Dependências adicionadas: react-hook-form 7.92.0; @hookform/resolvers 7.0.9.

## 2026-11-28 — Cadastro administrativo sem email pessoal

Dois perfis fixos e login por username conforme solicitação. Supabase continua gerenciando credenciais, com email técnico exclusivo por reserva. Admin API somente no Worker após validação do usuário/MFA/empresa; sem alterações SQL em auth.users no código de aplicação. Auth e banco são sistemas distintos: reservar antes da chamada e finalizar por RPC privilegiada restrita; falhas ambíguas exigem reconciliação, sem repetir criação ou excluir conta automaticamente.

Referência oficial consultada: https://supabase.com/docs/reference/javascript/auth-admin-createuser (uso somente no servidor; email_confirm no provisionamento administrativo). Nenhuma dependência nova.

## Atualização — login convencional (2026-11-28)

Por solicitação explícita do proprietário, o login usa apenas username e senha. Não exigir autenticador/TOTP de nenhum perfil. A migration 20261128160000 remove o requisito aal2 preservando usuário autenticado, vínculo ativo, escopo da empresa, papéis, permissões, cotas e auditoria. Esta decisão substitui os requisitos históricos de MFA acima. A logo original ainda precisa ser reenviada como arquivo PNG/SVG: a imagem no histórico não está disponível como arquivo no workspace.
