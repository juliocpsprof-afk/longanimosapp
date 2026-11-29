# Modelo de segurança

Objetivo: OWASP ASVS 5.0, requisitos aplicáveis de nível 2. **Não há certificação nem conformidade completa nesta fundação.**

## Incremento Auth/empresa

Login por senha para usuário existente, auto-refresh do SDK, logout local com revogação do refresh token via Auth e sessão exclusivamente em memória. Sem cookies autenticados, localStorage de sessão, signup, callback ou recuperação ainda. Recarregar exige novo login. JWT enviado pelo SDK ao PostgREST, que valida a identidade; RLS exige vínculo ativo, permissão explícita e aal2 para acesso às empresas. Tokens já emitidos podem durar até expiração; revogar membership impede acesso no banco imediatamente.

MFA obrigatório para todos os usuários neste incremento, incluindo administradores. Cadastro TOTP por chave manual e challenge/verify reais do SDK; segredo fica somente no estado da tela até conclusão/saída. Não há remoção de fator verificado. Inscrições incompletas do próprio usuário são limpas quando ele solicita novo cadastro. Não há fluxo de recuperação de fator, bloqueando produção até definição administrativa segura.

CSP permite connect-src somente self e a origem Supabase validada no build. Continua sem unsafe-inline no build. A autorização não depende da ocultação de botões: o banco impõe as restrições. Sem endpoint privilegiado no Worker. Rate limiting das operações de senha/TOTP é responsabilidade do Supabase Auth; validar limites remotos antes de ativar este fluxo. O projeto remoto foi observado com signup habilitado e deve ser corrigido antes de uso real.

## Superfície da fundação anterior

Página técnica pública sem dados pessoais e GET/HEAD `/api/health`, sem entradas de negócio. API desconhecida negada por padrão; métodos mutantes negados. Nenhum endpoint sensível implementado. Headers em assets e API: CSP sem scripts/estilos inline no build, frame-ancestors none, nosniff, referrer no-referrer, permissões de câmera/microfone/localização negadas e HSTS somente HTTPS. Nenhum CORS permissivo. HMR é comportamento exclusivo de desenvolvimento: nonce criptográfico efêmero por inicialização do dev server autoriza apenas os scripts/estilos locais do Vite. Não há unsafe-inline; o nonce não é incluído no build/preview. O dev server não deve ser exposto em produção. Segurança do build é testada pelo preview local.

Supabase local: signup e login anônimo desabilitados, confirmação de e-mail, troca segura de senha, mínimo de 15 caracteres e TOTP habilitado. Habilitar TOTP **não obriga MFA**: enforcement de `aal2` para administradores e bootstrap seguro serão implementados na etapa Auth, obrigatórios antes de produção. Nenhum usuário provisionado ou bucket público criado.

## Ameaças e controles por etapa

| Área ASVS                              | Controle atual                                         | Gate ainda pendente                                                               |
| -------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| V1 encoding/sanitization               | React sem HTML arbitrário, CSP, nenhum parser XML      | validação de XML sem DTD/XXE; CSV seguro; validação de uploads                    |
| V2 validation/business logic           | Zod em contrato/configuração, dinheiro exato testado   | schemas de entrada no servidor, concorrência, limites, idempotência               |
| V3 web frontend                        | headers e testes no build                              | revisão WCAG/DOM XSS completa por fluxo                                           |
| V4 API/web service                     | API mínima, allowlist de método/rota, sem CORS aberto  | rate limit distribuído em endpoints sensíveis e limites de body                   |
| V6/V7/V9 autenticação/sessão/tokens    | Auth preparado localmente, sem fluxo de login          | validar assinatura/issuer/audience/expiração/revogação; refresh/logout; MFA admin |
| V8 autorização                         | defaults SQL negados e testes de fixture RLS           | RBAC real, membership ativo, testes cross-company e escalonamento                 |
| V11/V12 criptografia/transporte        | HTTPS exigido para URL remota, TLS preservado          | gestão de chaves/rotação e configurações remotas                                  |
| V13/V14 configuração/proteção de dados | exemplos sem segredos, lockfile, CI/audit              | inventário LGPD, retenção, direitos do titular e contratos                        |
| V15/V16 arquitetura/logs               | limites documentados, nenhum log de requisição pessoal | trilha de auditoria imutável, alertas, revisão de ameaças                         |

Mapear cada requisito aplicável à evidência na etapa correspondente. Estes grupos não substituem checklist requisito a requisito. Fonte ASVS consultada no repositório oficial OWASP/ASVS, diretório `5.0/en`.

## Regras de implementação

Identidade verificada no servidor e RLS no banco, com menor privilégio. Não aceitar role/empresa apenas do body ou metadata editável pelo usuário. `getSession` no browser não é validação de autorização do servidor. Privilégios administrativos verificados a cada operação sensível. Testar anônimo, usuário sem permissão, usuário de outra empresa, admin sem MFA e admin autorizado.

Serviços normais usam identidade do usuário; nunca `service_role` para contornar RLS. Chaves publicáveis são públicas e não concedem autoridade sozinhas; a factory atual rejeita chaves secretas e legado JWT. No futuro limitar `connect-src` aos hosts exatos do projeto Supabase, sem curingas amplos. Alteração para sessões por cookie exige HttpOnly/Secure/SameSite, CSRF e validação de origem; modelo atual não usa cookies autenticados.

Rate limiting será aplicado em Auth/convites/recuperação/uploads/exportações; não usar Map em memória de Worker como controle distribuído. Confirmar disponibilidade/custo de binding nativo Cloudflare ou estratégia transacional Supabase, sem serviços pagos adicionais não aprovados.

Uploads privados: MIME e magic bytes, extensão, tamanho, quantidade, autorização de objeto/empresa e URLs assinadas curtas. Não servir SVG/HTML ativo de origem privilegiada. Plano de inspeção de malware precisa ser aprovado sem contratar serviço automaticamente.

LGPD: minimizar dados, registrar finalidade/base legal, definir retenção, segregação de acesso, exportação/correção/exclusão compatíveis com obrigações legais. Auditoria append-only com ator/entidade/motivo/request_id, sem senha, JWT, chave, payload pessoal integral ou cartão. Não armazenar PAN/CVV; pagamentos futuros registram apenas referências necessárias.

## Administração de usuários — incremento de 2026-11-28

Menu restrito é somente UX: cada RPC verifica admin, MFA e empresa no servidor. Endpoint de criação verifica JWT com Auth, origem exata, método, JSON limitado a 4 KiB, campos válidos e cota distribuída antes do uso de credencial administrativa. Chave secreta não vai ao frontend. Provisionamento reservado, conclusão atômica e proteção do último admin estão testados localmente. Bloqueio é por empresa: sessões já emitidas podem continuar autenticadas, mas RLS recusa acesso à empresa bloqueada. O acesso a outra empresa autorizada é preservado.

Não há recuperação de conta/fator, troca obrigatória da senha inicial ou reconciliação automática. Não considerar este incremento pronto para produção. Evidências atuais em TESTING e limitações operacionais em AUTH_COMPANY_SETUP substituem descrições históricas da fundação acima.

## Atualização — login convencional (2026-11-28)

Por solicitação explícita do proprietário, o login usa apenas username e senha. Não exigir autenticador/TOTP de nenhum perfil. A migration 20261128160000 remove o requisito aal2 preservando usuário autenticado, vínculo ativo, escopo da empresa, papéis, permissões, cotas e auditoria. Esta decisão substitui os requisitos históricos de MFA acima. A logo original ainda precisa ser reenviada como arquivo PNG/SVG: a imagem no histórico não está disponível como arquivo no workspace.
