# Instruções permanentes — LonganimosAPP

## Escopo e preservação

Leia README e docs/ROADMAP antes de implementar. O produto é ERP de venda, locação e manutenção; nunca landing page. Escopo permanente em docs/PRODUCT_SCOPE e regras em docs/BUSINESS_RULES. A fundação foi entregue e o usuário autorizou continuar a construção. Etapa atual autorizada explicitamente pelo usuário: fluxo comercial de clientes/equipamentos/locação/entrega/devolução/recebimento. Priorizar operação funcional e rastreabilidade; manter recuperação de conta como pendência separada sem bloquear essa entrega. Inspecione arquivos e git status, preserve trabalho existente. Reutilize o checkout isolado: não crie worktree sem pedido explícito. Não faça push direto para main sem autorização; não execute ações destrutivas nem migrations/deploy remotos sem autorização específica.

## Arquitetura e qualidade

Monólito modular por domínio; separar UI, regras, casos de uso, dados, autorização e infraestrutura. Identificadores técnicos em inglês; toda interface pt-BR. TypeScript strict, evitar any, ciclos, componentes excessivos e abstrações sem uso. Shared não depende de módulos; domínio não importa React/Supabase; cross-domain só por contratos explícitos. Não importar Worker no frontend. Use stack e versões fixadas no package-lock, npm ci para setup. Leia documentação oficial antes de configurar/atualizar tecnologia. Não instalar dependência abandonada ou não necessária; Table/RHF entram quando usados. Nenhum serviço adicional/pago sem autorização.

## Segurança desde a fundação

Objetivo OWASP ASVS 5.0 L2 aplicável, não alegar conformidade sem evidência. Negação por padrão e menor privilégio. Supabase Auth; sem signup público, convites somente por admin autorizado, Login convencional por usuário/senha por decisão explícita do proprietário; não impor MFA. RBAC no servidor e RLS em toda tabela exposta com dados de aplicação; migration deve incluir RLS, grants e testes positivos/negativos. Não confiar em IDs/roles do cliente nem usar service_role para operações normais. Verificar JWT/sessão no servidor, validar inputs e métodos, proteger contra IDOR/escalonamento/SQLi/XSS e CSRF quando aplicável. Rate limit distribuído em operações sensíveis; CSP/CORS restritivos. Nunca reduzir segurança para resolver falhas.

Segredos somente armazenamento seguro; nunca frontend, Git, logs, chat ou docs. `.env.example` apenas nomes e placeholders não secretos. Não versionar .env real, .dev.vars real, dumps ou dados pessoais. Uploads privados com autorização, validação real de conteúdo/tamanho/extensão e URLs curtas. Parser XML sem DTD/entidades externas; exportações CSV protegidas. Auditar operações sensíveis sem senhas/tokens/PII desnecessária. Planejar LGPD, retenção, backups do banco E arquivos e restauração testada.

## Integridade

BRL, pt-BR, America/Bahia inicial configurável. Instantes timestamptz, datas civis date. Dinheiro via numeric/string/bigint ou decimal exato; jamais cálculo financeiro em ponto flutuante. Constraints, FKs compostas por empresa, índices, transações, locking e exclusão de conflitos de locação no banco. Idempotência com escopo único e hash do payload para operações críticas. Estoque/financeiro por movimentos rastreáveis; sem edição arbitrária de saldo. Cancelar/estornar em vez de apagar concluídos. Preservar preços/contratos/documentos históricos. Caução separada de receita. Não criar dados fictícios em produção. Migrations SQL versionadas; não editar migration já aplicada nem schema de produção manualmente.

## UX/UI

Desktop-first responsivo; tokens centralizados e logo original em src/assets/longanimos-logo.png; preservar desenho e proporções. Navegação lateral recolhível, tabelas compactas, filtros/paginação, formulários eficientes, teclado/foco/labels, feedback contextual e ações reais. Sem slogans, promoções, banners, subtítulos decorativos, emojis, gradientes excessivos, animações inúteis, botões sem efeito, dados simulados disfarçados, cards grandes ou telas fictícias. Somente rotas implementadas no menu. Documentos comerciais explicitamente não fiscais; não integrar SEFAZ/Receita/prefeituras.

## Validação e manutenção

Execute checks proporcionais e significativos: npm run check, build antes de npm run test:e2e; migrations exigem npm run db:test no Supabase local. Não resetar banco existente sem autorização. Não falsear resultados, mascarar exit status, ignorar asserts ou tratar zero testes como sucesso. Investigue falhas e distinga ambiente de defeito. Atualize CHANGELOG e docs afetados; mantenha todos os documentos obrigatórios existentes. Registre decisões, dependências, limitações e aprovações. Nunca descrever roadmap como implementado. Reporte versões e resultados reais, incluindo testes não executados. Nenhum deploy automático em CI nesta etapa.

## Perfis definidos pelo usuário

Somente Administrador e Atendimento e vendas. Administrador mantém usuários, permissões, configurações, aprovações e relatórios. Atendimento e vendas reúne operações comerciais cotidianas; alterações sensíveis exigem administrador. Login por username individual; acesso responsivo externo permitido, sem restrição à rede da empresa. Rastreabilidade por ator em cada operação implementada. Não apresentar módulos futuros como concluídos.

## Transição para desenvolvimento local

O proprietário solicitou salvar o estado no GitHub e continuar pelo VS Code. Layout atual não aprovado; priorizar as próximas instruções do proprietário. Guia atual em docs/CONTINUAR_NO_VSCODE.md. Não assumir que arquivos/credenciais/containers do ambiente de nuvem existem no computador local. Segredos não acompanham o repositório. A autorização desta transição inclui o primeiro commit e push no repositório solicitado.
