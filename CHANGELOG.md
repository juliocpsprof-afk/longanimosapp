# Changelog

## Homologação — migrations aplicadas em 2026-11-27

- Duas migrations autorizadas aplicadas atomicamente no Supabase e registradas com versões locais.
- RLS das quatro tabelas, privilégios mínimos e bloqueio de leitura anônima verificados remotamente.
- Nenhum usuário ou empresa criado; autenticação ponta a ponta e publicação do incremento permanecem pendentes.

## Em desenvolvimento — autenticação e acesso à empresa

- Login/logout Supabase, sessão em memória, refresh automático e TOTP.
- Rotas protegidas e consulta real de empresas autorizadas.
- Migration local de empresas, vínculos, permissões e auditoria com RLS/MFA obrigatório.
- Tokens de cor baseados na logo fornecida; arquivo original da logo pendente.
- React Hook Form e resolvers adicionados para o formulário real de login.
- Nenhum deploy deste incremento ou migration remota.

## Deploy de homologação — 2026-11-26

- Publicada a fundação em https://longanimosapp-homologacao.longanimosapp.workers.dev.
- Versão Cloudflare: 887b687a-6a5c-4133-a0dd-2e6d7a279782, com 100% do tráfego confirmado pela API.
- Nenhuma migration remota, push ou módulo comercial incluído.

## Em andamento — deploy autorizado

- Tentativa em 2026-11-26 bloqueada por HTTP 403 da API Cloudflare; nenhum Worker publicado.
- Seis testes E2E passaram novamente; falta permissão de edição de Workers no token.

- Preparada publicação manual da fundação no Worker longanimosapp-homologacao, via workers.dev, na conta informada.
- Nenhuma migration remota ou módulo comercial incluído.

## Em andamento — conexão aos provedores

- Identificadores remotos registrados e requisitos de rede/configuração salvos no rascunho do ambiente.
- Conexões ainda aguardam chave publicável, token de leitura e aplicação da configuração; nenhum deploy ou migration remota.

## 0.1.0 — Fundação técnica

- Estrutura React/TypeScript strict, Vite e plugin oficial Cloudflare Workers com Static Assets.
- Rota técnica com verificação real de disponibilidade; menu recolhível e tokens neutros.
- ESLint, Prettier, Vitest, Playwright e pipeline CI sem deploy.
- Supabase CLI local, cadastro público desabilitado, baseline de privilégios e testes SQL transacionais.
- Utilitário monetário exato e documentação de domínios, segurança, integridade e operação.
- Nenhum módulo comercial, login ou integração fiscal implementado.

Evidências e limitações de execução estão em `docs/TESTING.md`.

## Incremento local — usuários e perfis

- Login por username via Worker, com resolução privada e cotas distribuídas no banco.
- Dois papéis: Administrador e Atendimento e vendas; proteção de configurações no banco.
- Atribuição administrativa de username com auditoria do autor e destinatário.
- Migration nova aplicada somente localmente. Cadastro administrativo completo e ativação remota pendentes.

## 2026-11-28 — Administração de usuários (local)

- Tela exclusiva de administradores para listar/criar usuários, alterar perfil e bloquear/reativar por empresa.
- Criação Auth pelo Worker, autorização com MFA, reserva única, cota distribuída e conclusão transacional.
- Proteção do último administrador, isolamento por empresa e auditoria de criação/alteração de acesso.
- Recuperação de cadastros interrompidos e limitações de ativação documentadas. Nenhuma publicação ou migration remota neste incremento.

## 2026-11-28 — Publicação autorizada para teste

Auth e administração publicados em homologação; migrations pendentes aplicadas, signup público desabilitado e segredos configurados no Worker. Health remoto HTTP 200. Primeiro administrador e empresa ainda dependem do provisionamento inicial.

## 2026-11-28 — Primeiro administrador ativado

Conta criada pelo proprietário vinculada à Longanimos Equipamentos como administrador, com username administrador, permissões explícitas e auditoria do bootstrap. Primeiro acesso exige configuração TOTP pelo proprietário.

## 2026-11-28 — Login convencional publicado

Removida etapa de autenticador por solicitação explícita. Login apenas por username/senha, com RLS/perfis, cotas e auditoria preservados. Nova migration aplicada e frontend publicado; credenciais existentes mantidas. Logo pendente do reenvio do arquivo original PNG/SVG.

## Logo aplicada — 2026-11-28

Arquivo original PNG 1600×1600 recebido em anexo 7z e extraído sem alterações na imagem. Integrado em src/assets/longanimos-logo.png, tela de login e menu lateral (expandido/recolhido), com proporções preservadas e texto alternativo. Esta entrega resolve a pendência anterior do arquivo da marca.

## 2026-11-28 — Primeiro fluxo operacional de locação

- Clientes e equipamentos com cadastro, busca, paginação e segregação por empresa.
- Locação com patrimônio, período e total combinado; entrega e devolução com histórico por responsável.
- Recebimentos parciais/quitação, saldo exato e estorno administrativo; cancelamento com motivo.
- Exclusão de reservas conflitantes, idempotência e testes com conexões simultâneas.
- Página inicial passa a Locações; menu móvel recolhido inicialmente para ampliar a área de trabalho.

## Transição para GitHub e VS Code

Código, logo, migrations e documentação organizados para entrega. Guia de instalação/configuração local, estado funcional e limitações em docs/CONTINUAR_NO_VSCODE.md. Vite dev fornece IP da conexão ao limitador de login; comportamento do Worker publicado preservado. Nenhum deploy nesta transição.

## Incremento local — central de operações e reestruturação proposta

- Página inicial com atalhos para módulos existentes e locações recentes consultadas pela RPC autorizada.
- Detalhe operacional existente reutilizado; rota de locações preservada.
- Plano de reestruturação e critérios registrados em docs/REESTRUTURACAO_ERP.md.
- Teste E2E adaptado ao novo caminho inicial, sem remover o fluxo comercial anterior.
- Sem alterações de banco ou deploy.

## Incremento local — design operacional profissional (011-B)

- Menu responsivo por areas de trabalho, com icones, estado ativo e acesso administrativo preservado.
- Camada visual para login, central, tabelas e formularios existentes; sem dados ficticios ou novas regras comerciais.
- Validacao automatizada local prevista; sem migration, commit, push ou deploy.

## V2 — R01: aplicação e cadastro de clientes

- Nova estrutura src/v2, painel com dados reais e módulo de clientes independente.
- Migration aditiva de perfis, edição, contatos e endereços; ativação remota pendente.
- Testes E2E e SQL incluídos. Nenhum deploy ou migration remota.
