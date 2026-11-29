# Ambientes e implantação — futura

Não foi feito deploy, link remoto ou migration remota. `wrangler.jsonc` identifica somente `longanimosapp-local`, sem account_id, rotas ou domínio de cliente; workers.dev e previews desativados. Não há script npm de deploy nem job CI que publique.

| Ambiente        | Situação / isolamento                                                              |
| --------------- | ---------------------------------------------------------------------------------- |
| Desenvolvimento | Worker em workerd local, frontend Vite, Supabase local Docker                      |
| Homologação     | provisionar projeto Supabase e Worker próprios na conta do cliente                 |
| Produção        | projeto Supabase, Worker, segredos e domínio independentes; ainda não configurados |

Não reutilizar banco, buckets, segredos, usuários ou dados pessoais entre ambientes. Criar configurações Wrangler por ambiente quando os identificadores reais forem aprovados. Chaves publicáveis frontend são variáveis de build; segredos somente armazenamento seguro do provedor. Nenhuma chave `service_role` no bundle.

Pipeline proposto de promoção: PR revisado → CI → migration/testes em homologação → smoke/segurança → backup e validação de restore → aprovação de produção → migration compatível → aplicação → smoke/monitoramento. Revisar política CSP, cache, observabilidade, autenticação, MFA e rate limiting antes de qualquer publicação. Reverter versão do Worker não reverte banco; preferir migrations forward-fix e expand/contract.

A desenvolvedora precisa confirmar repositório privado e proteções de branch (não verificados via API), membros e permissões, plano/custos Cloudflare/Supabase, região, domínio, projetos isolados, SMTP para convites, URLs exatas de callback, secret bindings e responsáveis operacionais. Nenhuma credencial deve ser enviada em chat. Não adicionar provedor de SMTP pago ou outro serviço sem autorização.

CI GitHub Actions usa checkout sem credenciais persistidas, permissão contents:read, Node fixado e npm ci. Testa código, build, browser, auditoria e banco local. Execução no GitHub só ocorrerá após envio autorizado; validações locais não provam execução do workflow remoto.

## Preparação da conexão remota

Identificadores informados pelo cliente:

- Supabase URL: `https://qvdmvhlditslwkvbuijy.supabase.co`.
- Supabase project ref: `qvdmvhlditslwkvbuijy`.
- Cloudflare Account ID: `2ef0fe614e8cc835b4aea3b939875e14`.

Homologação foi recomendada; confirmar a finalidade do projeto antes de qualquer escrita remota. Os identificadores têm formato válido, mas propriedade, existência e acesso remoto ainda não foram verificados. A consulta de leitura ao endpoint Auth foi bloqueada pelo proxy do ambiente (CONNECT 403).

O rascunho do ambiente Codex recebeu VITE_SUPABASE_URL, CLOUDFLARE_ACCOUNT_ID, o campo VITE_SUPABASE_PUBLISHABLE_KEY e o requisito secreto CLOUDFLARE_API_TOKEN. Foram propostos os destinos exatos do projeto Supabase e api.cloudflare.com. Salvar o rascunho não ativa rede/credenciais nem publica a aplicação.

No Supabase, obter a chave Publishable em Settings → API Keys (prefixo sb_publishable_) e inseri-la no campo VITE_SUPABASE_PUBLISHABLE_KEY das configurações do ambiente. Nunca usar chave secret/service_role. Na Cloudflare, criar token personalizado restrito à conta informada com Account Settings:Read para validar acesso à conta; armazená-lo somente no campo secreto CLOUDFLARE_API_TOKEN. Essa permissão não autoriza deploy. Permissões futuras de Workers serão solicitadas apenas quando necessárias à etapa autorizada.

Após salvar os valores e aplicar a configuração, validar leitura de /auth/v1/settings com a chave publicável e GET /client/v4/accounts/{account_id} com o token. Não registrar valores ou resposta contendo informações pessoais desnecessárias. Nenhum token administrativo Supabase ou senha do banco é necessário para essa verificação. A factory Supabase ainda não é instanciada pela aplicação; esta preparação não implementa login nem confirma acesso a tabelas.

Ainda não executados: supabase link, migrations remotas, criação/publicação de Worker, alterações de Auth, DNS ou push Git.

## Tentativa de deploy autorizada — 2026-11-26

O usuário autorizou publicar a fundação em Cloudflare. `wrangler.jsonc` agora seleciona `longanimosapp-homologacao` na conta informada e habilita workers.dev; sem domínio customizado ou migrations remotas. Isso substitui a configuração inicial exclusivamente local descrita acima.

Build, lint, formatação, typecheck e 25 testes unitários passaram na preparação. Na retomada, os 6 testes E2E passaram novamente. Comando executado: `npm exec wrangler -- deploy --config dist/longanimosapp_homologacao/wrangler.json` (com XDG_CONFIG_HOME e WRANGLER_SEND_METRICS conforme README).

Deploy não realizado: API retornou HTTP 403, No access to the specified resource, em /workers/scripts/longanimosapp-homologacao/deployments. A consulta à conta e a listagem de Workers retornaram HTTP 200; a conta ainda não possui Workers. Não houve upload confirmado nem URL pública gerada. Próximo requisito: token com Account / Workers Scripts / Edit na mesma conta, preservando Account Settings / Read; salvar no segredo existente, sem expor valor em chat. Repetir o deploy após a atualização.

A consulta Supabase /auth/v1/settings passou com HTTP 200 na preparação; o retorno indicou disable_signup=false. Cadastro público remoto ainda precisa ser desabilitado antes de implementar o fluxo Auth. Nenhuma configuração remota do Supabase foi modificada.

## Deploy concluído após atualização do token — 2026-11-26

O mesmo comando de deploy concluiu com exit 0 após a atualização de permissão pelo usuário. Foram publicados o Worker e três assets. O Wrangler registrou o subdomínio workers.dev da conta durante a publicação.

- URL: https://longanimosapp-homologacao.longanimosapp.workers.dev
- Versão: `887b687a-6a5c-4133-a0dd-2e6d7a279782`.
- Deployment: `9c17f505-c665-487e-abf6-3f30de637195`.
- API Cloudflare confirmou workers.dev enabled=true e 100% do tráfego na versão publicada.
- Primeiras consultas públicas: HTTP 503 de conexão upstream via proxy; navegador encontrou ERR_CERT_AUTHORITY_INVALID. Não foi desativada a validação TLS. A publicação está confirmada pela API, mas esses primeiros testes não demonstram funcionamento público.

Esta é apenas a fundação técnica de homologação. Nenhum login/módulo comercial foi implementado; nenhuma migration remota ou alteração de Auth/DNS customizado foi executada. A autorização do deploy manual substitui a restrição inicial de não publicar nesta etapa, sem habilitar deploy automático na CI.

## Próximo deploy — Auth/empresa ainda local

A versão publicada continua sendo a fundação. O build atual inclui Auth/consulta de empresas, mas não foi enviado à Cloudflare: necessita das migrations revisadas e bootstrap em homologação. Não sobrescrever o deploy com esse build antes dos pré-requisitos de docs/AUTH_COMPANY_SETUP.md. O usuário ainda não autorizou migrations remotas.

## Atualização de homologação — 2026-11-27

Após autorização explícita e configuração do token, ambas as migrations foram aplicadas e verificadas no projeto qvdmvhlditslwkvbuijy. Esta atualização substitui as pendências anteriores referentes à autorização e aplicação das migrations. Nenhum novo deploy Cloudflare foi executado nesta operação. Bootstrap de usuário/empresa e configuração remota de Auth continuam pendentes; ver docs/AUTH_COMPANY_SETUP.md.

## Homologação publicada — 2026-11-28

Autorização do usuário: “publique para testar”. Build validado e publicado em https://longanimosapp-homologacao.longanimosapp.workers.dev. Versão efc03bde-83d7-404a-8ab2-34bec78454e4, deployment 33a26e2d-0ea5-4bbc-9518-e67220d9624f, tráfego 100% confirmado pela API Cloudflare.

Histórico remoto anterior conferido com os arquivos locais; banco sem usuários/empresas/vínculos. Migrations 20261128000000 e 20261128140000 aplicadas em transação com histórico e reload do PostgREST. Signup público desabilitado, senha mínima 15 e TOTP habilitado. Segredos SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e SUPABASE_SECRET_KEY configurados diretamente no Worker, sem imprimir ou salvar valores em arquivos. Bindings preservados e confirmados depois do deploy.

GET / e /api/health retornaram HTTP 200 com CSP esperada e health ok. Requisições com User-Agent padrão Python receberam Cloudflare 1010; a verificação com User-Agent de navegador respondeu corretamente, sem desativar TLS ou controles do servidor.

Não há conta nem empresa inicial. Antes de testar operações autenticadas, o proprietário deve definir a primeira senha na interface segura do Supabase Auth. O vínculo de administrador e empresa será provisionado após identificar essa conta. Recuperação de senha/fator continua pendente; esta é homologação, não produção.

## Login convencional publicado — 2026-11-28

Solicitação explícita do proprietário para remover autenticador. Migration 20261128160000 aplicada com histórico conferido; Auth TOTP enroll/verify desabilitados. RLS validada em transação revertida com identidade do administrador e aal1: uma empresa visível. Publicada versão 39f28d45-6a5d-4e60-b071-16afe7a3e0e1; sem alteração de senha/usuário. Logo pendente do arquivo original.

## Logo original publicada — 2026-11-28

Versão 2d332941-4bdc-423e-a57a-79e116f58872 publicada com a logo original no login e menu expandido/recolhido. Site e asset retornaram HTTP 200; bytes do PNG remoto conferidos com o arquivo original. Check completo e 16 testes E2E passaram; inspeção de login mobile confirmou imagem carregada e ausência de overflow. Nenhuma mudança de banco ou autenticação.

## Primeiro fluxo operacional publicado — 2026-11-28

Continuidade solicitada pelo proprietário para entregar o fluxo utilizável no ambiente de teste já autorizado. Aplicadas migrations 20261128180000_rental_workflow e 20261128181000_payment_actor em transação, após comparação do histórico aplicado com os arquivos locais. Cinco novas tabelas públicas com RLS e negação de escrita direta. Não houve alteração nas contas existentes ou persistência de dados fictícios. Smoke comercial remoto executado com rollback.

Cloudflare versão c5922945-680c-4676-a9e8-1e6e79476797 publicada em https://longanimosapp-homologacao.longanimosapp.workers.dev. Tela inicial agora Locações; clientes/equipamentos em rotas próprias. Homepage, rotas comerciais e API health responderam HTTP 200 com assets novos. Segredos existentes preservados pelo deploy.

Para testar: entrar normalmente, cadastrar cliente em Clientes, cadastrar patrimônio em Equipamentos, abrir Nova locação em Locações. Informar período e total combinado. Abrir detalhe para entregar, receber parcialmente, devolver e quitar o saldo. Cancelar/estornar disponíveis somente ao administrador com justificativa. Esta entrega é o fluxo inicial de um equipamento por locação, sem venda/estoque de mercadorias/manutenção, cobrança automática de atraso, prorrogação ou recuperação de conta.
