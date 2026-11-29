# Ativação de autenticação e empresa

## Estado

Implementado: login para usuários já provisionados, logout, sessão em memória com refresh, cadastro/verificação TOTP e consulta real de empresas. RLS exige aal2 para todos, vínculo ativo e company.read. Company.update é uma permissão de banco testada; UI de edição ainda não existe. Não há usuários/dados reais no código nem seed automático.

## Local

1. Usar Node/npm e variáveis de caminho do README.
2. `npm ci`, `npm run db:start:database`.
3. `npx --no-install supabase migration up` aplica pendências **locais por padrão na CLI fixada**. Não usar --remote.
4. `npm run db:test`, `npm run check`, `npm run test:e2e`.
5. Para login real local, também iniciar Auth/API com `npm run db:start`. Configurar URL/chave publicável locais em ambiente de build. Testes Playwright simulam o endpoint de login e as APIs Supabase em memória do runner; banco é testado separadamente por pgTAP.

## Pré-requisitos de homologação

- Confirmado pelo usuário: o projeto qvdmvhlditslwkvbuijy é de homologação; aplicação das duas migrations autorizada nesta conversa.
- Desabilitar signup público em Supabase Auth; a última consulta retornou disable_signup=false. Manter login anônimo desabilitado e TOTP habilitado.
- Aplicação das duas migrations autorizada; antes de executar, revisar schema existente, histórico e possibilidade de recuperação. Não executar SQL ad hoc para contornar migrations.
- Provisionar primeiro usuário pelo administrador autorizado no Supabase, usando mecanismo seguro para a senha; não solicitar senha em chat nem versionar. Login atual requer usuário existente com senha definida; callback de convite/recuperação ainda não implementado.
- Em procedimento administrativo aprovado e transacional, cadastrar empresa real, vínculo para o UUID verificado de auth.users e grants company.read/company.update necessários. Papéis não concedem permissões implicitamente. Não expor esse bootstrap em endpoint público nem habilitar inserts de usuários para fazê-lo.
- Primeiro login: configurar autenticador com a chave TOTP exibida, informar seis dígitos, verificar consulta da empresa. Usuário não vinculado não vê dados.
- Validar de ponta a ponta com conta autorizada, revogação, logout e recuperação. A recuperação de senha/fator e convites devem ser concluídos antes de produção.

## Pendências

Arquivo original da logo (PNG/SVG) não está disponível no workspace; somente a referência visual foi usada nas cores. Não foi gerada imitação. Este incremento não foi publicado, pois banco remoto e bootstrap ainda não estão preparados. O deploy existente continua sendo a fundação anterior.

## Migrations aplicadas em homologação — 2026-11-27

Token administrativo recebido e validado. Projeto qvdmvhlditslwkvbuijy confirmado pelo usuário como homologação. Inspeção prévia encontrou schema público sem tabelas e histórico de migrations inexistente. Aplicadas as migrations 20261125180000_security_baseline e 20261127000000_company_access em transação única via Management API, com role postgres e histórico padrão supabase_migrations.schema_migrations na mesma transação. Os SQLs registrados foram comparados aos arquivos locais e são idênticos. Metadados de privilégios anteriores foram capturados temporariamente; isso não é um backup completo do projeto.

Verificação remota: quatro tabelas com RLS habilitado; anon sem SELECT em companies; authenticated sem INSERT em memberships/membership_permissions e sem SELECT na auditoria; UPDATE de name explicitamente permitido e condicionado à RLS. Consulta anônima real à API companies devolveu HTTP 401 / SQLSTATE 42501, conforme esperado. Nenhum grant foi ampliado para fazer a consulta anônima passar.

Não foram criados usuários, empresas ou dados fictícios. Os testes pgTAP positivos/negativos continuam sendo evidência do banco local; esta etapa fez verificação de schema, histórico, ACL e API anônima remotos, não login completo em homologação. A autorização de migrations foi cumprida. Pendentes: desabilitar signup remoto, provisionar administrador/empresa por procedimento aprovado, validar login/MFA real e publicar o incremento.

## Login por usuário e dois perfis — incremento local

Os únicos perfis são `administrator` (Administrador) e `service_sales` (Atendimento e vendas). A migration 20261128000000 migra o papel antigo, impede company.update para atendimento mesmo com grant residual e adiciona identidade privada por username. Foi aplicada somente no banco local; não em homologação.

A tela solicita usuário e senha. O Worker resolve o nome em email interno e autentica no Supabase; nunca retorna o email na resposta de resolução. Sessões e MFA continuam no Supabase. A função de resolução só pode ser executada pelo servidor. Cotas compartilhadas no PostgreSQL: cinco tentativas por username/minuto e trinta por IP/minuto, inclusive usuários desconhecidos. IP armazenado somente como HMAC. A atribuição de nomes exige administrador com MFA em todas as empresas do usuário e gera auditoria com autor e usuário afetado.

Antes de publicar, aplicar a nova migration com autorização e configurar no Worker SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e o segredo SUPABASE_SECRET_KEY (sb_secret_...). O token de gerenciamento SUPABASE_ACCESS_TOKEN não substitui esse segredo. Não usar prefixo VITE para segredo; configurar diretamente no armazenamento seguro da Cloudflare. O endpoint falha fechado se configuração ou IP Cloudflare estiver ausente. Em desenvolvimento, usar ambiente de teste controlado; não remover essa proteção para contornar a falta de header local.

Provisionamento inicial ainda exige procedimento administrativo seguro para Auth, empresa, vínculo, permissões e username. A RPC assign_username administra nomes de usuários existentes; não cria contas Auth. A tela de criação/bloqueio foi implementada no incremento seguinte, descrito abaixo. Recuperação assistida, aprovações e relatório de auditoria ainda estão pendentes. Não publicar este incremento antes de preparar o primeiro administrador e validar o fluxo real.

O acesso externo por celular/computador é permitido. A URL é acessível pela internet; os dados exigem autenticação, MFA e autorização. Não há promessa de site restrito à rede da empresa. A rastreabilidade comercial será implementada junto com cada módulo; hoje estão auditadas alterações da empresa e atribuição de username.

## Administração de usuários — 2026-11-28

Implementada a rota /usuarios, visível somente a administradores com vínculo ativo e MFA. Permite listar até 500 usuários por empresa, criar username/senha/perfil, trocar entre os dois perfis e bloquear/reativar o vínculo da empresa. O último administrador ativo não pode ser bloqueado ou rebaixado. Mudanças em vínculos são serializadas por empresa e auditadas; não apagam o histórico. Consultas e alterações usam o JWT do usuário e RPCs com autorização interna, sem conceder escrita direta em memberships.

Criação usa POST /api/admin/users: valida origem, tamanho, dados, JWT via Auth e MFA/perfil no banco; reserva solicitação única antes de criar no Auth. Senha inicial de 15 a 128 caracteres, nunca persistida pela aplicação ou registrada em auditoria. A conta recebe email técnico exclusivo em users.longanimos.invalid, sem envio de mensagens. O segredo do Worker é usado somente para criar a identidade Auth e concluir a reserva validada. Não usar chave privilegiada para consultas operacionais. Cota distribuída de dez reservas por administrador/hora. A conclusão verifica novamente o administrador e vincula apenas o Auth UUID com email correspondente à reserva; não aceita anexar identidades existentes arbitrárias.

Migration 20261128140000_user_administration aplicada **somente localmente**, depois da migration de usernames. Nenhuma nova conta ou alteração remota foi executada neste incremento. Para homologação ainda faltam as duas novas migrations, configuração dos segredos do Worker, bootstrap do primeiro admin/empresa, desabilitar signup e validação real com Auth antes da publicação.

### Cadastro interrompido

Auth e PostgreSQL não compartilham transação. A reserva privada permanece para diagnóstico se a operação falhar; a tela bloqueia repetição automática após resultado incerto. Uma conta Auth sem conclusão não tem username nem vínculo e não acessa dados da empresa. Não excluir automaticamente após timeout: a transação pode ter sido concluída.

Recuperação exige operador técnico autorizado: localizar a reserva por request ID no ambiente correto; conferir completed_user_id, empresa, ator e o Auth user cujo email corresponde exatamente à reserva. Se concluída, confirmar pela lista de usuários. Se incompleta, verificar que não há execução em andamento; conferir vínculo atual do administrador e janela de 15 minutos antes de concluir pela RPC com credencial de servidor. Fora da janela ou com credenciais iniciais desconhecidas, tratar por procedimento de recuperação revisado; não reutilizar/excluir reserva nem conta às cegas. Não há interface de reconciliação nem recuperação de senha/fator nesta etapa. Este é um gate antes de produção.

A senha inicial deve ser entregue privadamente; ainda não há troca obrigatória no primeiro acesso. TOTP continua obrigatório. Revisar recuperação assistida e troca de senha antes do uso operacional.

## Atualização de ativação — 2026-11-28

Após autorização “publique para testar”, as duas migrations novas foram aplicadas em homologação e o incremento foi publicado. Segredos do Worker configurados, signup desabilitado e senha mínima elevada para 15. Este registro substitui as pendências de deploy/migrations dos incrementos históricos acima. Falta o primeiro usuário, empresa e vínculo administrador; nenhum login autenticado real foi validado ainda. Detalhes e versão em DEPLOYMENT.

Primeiro acesso: no painel seguro Supabase Authentication > Users > Add user > Create new user, o proprietário pode usar o email técnico administrador@users.longanimos.invalid, definir senha de pelo menos 15 caracteres e marcar confirmação automática. Não compartilhar a senha em chat. Após identificar o UUID dessa conta, provisionar empresa Longanimos Equipamentos, vínculo administrador, grants e username administrador em procedimento transacional administrativo. Então entrar pelo username e configurar TOTP. Nunca criar endpoint público de bootstrap.

## Primeiro administrador ativado — 2026-11-28

Após o proprietário confirmar a criação da conta técnica, verificados confirmação de email e existência de senha sem acessar seu conteúdo. Bootstrap autorizado executado em transação pelo script scripts/bootstrap-first-admin.sql: empresa Longanimos Equipamentos, username administrador, vínculo ativo administrator, grants company.read/company.update e evento system.initial_admin_bootstrapped. Ator nulo no evento indica procedimento administrativo externo, sem simular sessão do usuário. Estado e auditoria conferidos após commit. Script recusa execução em ambiente já provisionado. Senha e Auth não foram alterados. Primeiro login e cadastro TOTP devem ser realizados pelo proprietário; não foram simulados nem dispensados.

## Atualização — login convencional (2026-11-28)

Por solicitação explícita do proprietário, o login usa apenas username e senha. Não exigir autenticador/TOTP de nenhum perfil. A migration 20261128160000 remove o requisito aal2 preservando usuário autenticado, vínculo ativo, escopo da empresa, papéis, permissões, cotas e auditoria. Esta decisão substitui os requisitos históricos de MFA acima. A logo original ainda precisa ser reenviada como arquivo PNG/SVG: a imagem no histórico não está disponível como arquivo no workspace.

## Logo aplicada — 2026-11-28

Arquivo original PNG 1600×1600 recebido em anexo 7z e extraído sem alterações na imagem. Integrado em src/assets/longanimos-logo.png, tela de login e menu lateral (expandido/recolhido), com proporções preservadas e texto alternativo. Esta entrega resolve a pendência anterior do arquivo da marca.
