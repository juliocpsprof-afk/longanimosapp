# Continuar o LonganimosAPP no VS Code

Este documento entrega o código no estado atual. O layout foi considerado insatisfatório pelo proprietário e deve ser revisto. Não tratar o visual atual como aprovado nem o sistema como ERP concluído.

## 1. Instalar e baixar

Instale Git, VS Code e Node.js **24.x** (a versão exata usada está em `.nvmrc`). Docker é opcional: só é necessário para testes do banco local. Não precisa reinstalar Supabase ou Cloudflare no computador para usar a homologação existente.

No terminal (PowerShell no Windows, Terminal no macOS/Linux):

```sh
git clone https://github.com/juliocpsprof-afk/longanimosapp.git
cd longanimosapp
code .
node --version
npm install --global npm@11.19.1
npm ci
```

Se `code` não for reconhecido, abra VS Code → Arquivo → Abrir Pasta e selecione `longanimosapp`. Se PowerShell bloquear `npm.ps1`, use `npm.cmd` nos comandos ou o terminal Prompt de Comando, sem precisar alterar a política de execução do Windows.

Alternativa: baixar o ZIP entregue, extrair e abrir a pasta. O ZIP não inclui a pasta `.git`; prefira `git clone` para manter o vínculo com o GitHub. O bundle Git entregue separadamente permite clonar o histórico offline.

## 2. Configurar conexão com a homologação

Projeto existente: `qvdmvhlditslwkvbuijy`.

- URL Supabase: `https://qvdmvhlditslwkvbuijy.supabase.co`
- Painel: https://supabase.com/dashboard/project/qvdmvhlditslwkvbuijy
- Site: https://longanimosapp-homologacao.longanimosapp.workers.dev
- Worker: `longanimosapp-homologacao`
- Conta Cloudflare: `2ef0fe614e8cc835b4aea3b939875e14` (identificador público, não token)

Copie os exemplos pelo explorador de arquivos ou, no PowerShell:

```powershell
Copy-Item .env.example .env.local
Copy-Item .dev.vars.example .dev.vars
```

No macOS/Linux:

```sh
cp .env.example .env.local
cp .dev.vars.example .dev.vars
```

Preencha os valores nos arquivos locais, sem compartilhá-los no chat ou em commits:

| Arquivo      | Variável                        | Valor / origem                                                           |
| ------------ | ------------------------------- | ------------------------------------------------------------------------ |
| `.env.local` | `VITE_SUPABASE_URL`             | URL do projeto acima                                                     |
| `.env.local` | `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave publishable (`sb_publishable_…`) em Supabase → Settings → API Keys |
| `.dev.vars`  | `SUPABASE_URL`                  | Mesma URL                                                                |
| `.dev.vars`  | `SUPABASE_PUBLISHABLE_KEY`      | Mesma chave publishable                                                  |
| `.dev.vars`  | `SUPABASE_SECRET_KEY`           | Chave secret (`sb_secret_…`) do mesmo projeto, usada apenas pelo Worker  |

As credenciais não acompanham o código. As variáveis/segredos configurados no ambiente de nuvem ou no painel Cloudflare não são transferidos automaticamente para seu computador. O token `SUPABASE_ACCESS_TOKEN` é de gerenciamento e não substitui `SUPABASE_SECRET_KEY`. Nunca coloque uma chave secret em variável `VITE_`.

Este modo de desenvolvimento usa os dados reais do projeto de **homologação**: cadastros e recebimentos feitos pelo localhost são gravados lá. Para experimentar sem afetá-los, crie outro projeto Supabase de desenvolvimento e aplique as migrations nele por procedimento revisado. Não execute o bootstrap inicial contra a homologação já provisionada.

## 3. Abrir localmente

```sh
npm run dev
```

Abra http://localhost:5173. Login: `administrador`, com a senha que você definiu. Não existe MFA obrigatório. O primeiro administrador e a empresa já estão no Supabase; não precisam ser recriados.

Vite executa frontend e Worker juntos. O middleware exclusivo de desenvolvimento fornece ao Worker o IP da conexão para o limitador de login; não está no bundle de produção. Configure os dois arquivos de ambiente antes de iniciar e reinicie o servidor após mudar variáveis.

Sem credenciais, o servidor ainda exibe a tela, mas não autentica. Se o login retornar indisponível, confira as três variáveis do Worker, as duas do frontend e se todas apontam para o mesmo projeto. O Worker atual aceita URL HTTPS `*.supabase.co` e chaves modernas; Auth totalmente local via Docker ainda precisa de adaptação específica. Não remover controles de produção para contornar configuração local.

## 4. O que existe hoje

- Usuário/senha, sessão apenas em memória (recarregar exige login), logo original no login e menu.
- Dois perfis: Administrador e Atendimento e vendas.
- Administração de usuários: criar, mudar perfil, bloquear/reativar, impedir remoção do último administrador.
- Clientes e equipamentos: cadastro, busca e paginação.
- Locações: um equipamento por registro, período e valor total acordado.
- Entrega, devolução, recebimentos parciais, saldo pendente e quitação.
- Cancelamento de reserva e estorno de recebimento pelo administrador, com justificativa.
- Histórico com responsável; isolamento por empresa, idempotência e bloqueio de reservas conflitantes.

## 5. O que ainda falta / limitações conhecidas

- Redesenhar layout, disposição das ferramentas e navegação, conforme insatisfação expressa do proprietário.
- Edição dos cadastros iniciais, contratos com múltiplos equipamentos, prorrogações, cálculo de diárias/multas, cauções e documentos comerciais.
- Vendas/PDV, estoque de mercadorias/peças, compras, manutenção/OS e relatórios consolidados.
- Recuperação de senha/fator, troca obrigatória da senha inicial, persistência de sessão e reconciliação de cadastros de usuário interrompidos.
- O formulário mantém a chave de repetição em memória durante falha ambígua. Não fechar/recriar a operação antes de reconciliar o resultado.
- Bundle principal acima do limiar de 500 kB; otimização de carregamento pendente.
- Testes de interface usam APIs simuladas; testes de banco e smoke remoto fornecem evidência separada. Não alegar auditoria de segurança completa ou prontidão para produção.

## 6. Onde mexer

| Caminho                                                    | Responsabilidade                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/app/router.tsx`, `shell.tsx`, `operations-layout.tsx` | Rotas, menu, composição e empresa selecionada                      |
| `src/styles.css`                                           | Layout e tokens visuais                                            |
| `src/assets/longanimos-logo.png`                           | Logo original sem redesenho                                        |
| `src/modules/auth`                                         | Login/sessão                                                       |
| `src/modules/access`                                       | Usuários/perfis                                                    |
| `src/modules/operations`                                   | Cadastros iniciais e formulário transacional                       |
| `src/modules/rentals`                                      | Listagem, detalhe, entrega/devolução e recebimentos                |
| `worker`                                                   | Login por username e provisionamento administrativo                |
| `supabase/migrations`                                      | Histórico versionado do banco; não reescrever migrations aplicadas |
| `supabase/tests/database`                                  | Testes pgTAP de permissões e negócio                               |
| `tests/e2e`                                                | Testes desktop/mobile                                              |

As sete migrations presentes até `20261128181000_payment_actor.sql` já estão aplicadas na homologação. Banco remoto, usuários, senhas e dados **não estão dentro do Git/ZIP**. As migrations reconstroem o schema, não substituem backup dos dados. Consulte `docs/BACKUP_RECOVERY.md` antes de alterações de banco.

## 7. Verificar alterações e salvar no GitHub

```sh
git switch -c melhoria-layout
npm run check
npx playwright install chromium
npm run test:e2e
git status
# Adicione somente os arquivos intencionais; confira antes de commitar.
git add src docs
git diff --cached
git commit -m "Melhora layout e navegação"
git push -u origin melhoria-layout
```

Para testes do banco (Docker em execução): `npm run db:start:database`, `npx supabase migration up` e `npm run db:test`. A CLI fixada usa banco local por padrão; não usar `--remote` sem intenção explícita. Não executar `db reset` na homologação. O teste extra `python scripts/test-rental-concurrency.py` é voltado ao container PostgreSQL local e requer Python.

O GitHub Actions executa verificações, **não publica automaticamente**. Nenhuma instalação/configuração foi feita no seu computador por este chat.

## 8. Publicar mudanças quando quiser

O site atual permanece na Cloudflare enquanto você trabalha no VS Code. Após testar, configure sua autenticação Cloudflare pelo terminal seguro (por exemplo, `npx wrangler login`) e execute:

```sh
npm run build
npx wrangler deploy --config dist/longanimosapp_homologacao/wrangler.json --keep-vars
```

Esses comandos alteram o site de homologação. As configurações do Worker apontam para a conta existente. Os segredos remotos já existem; preserve-os. Uma mudança de banco exige migration nova, validação local e aplicação explícita pelo procedimento revisado da equipe; deploy do frontend não aplica SQL automaticamente.

## 9. Continuar com ajuda do chat

Cole o objetivo e os arquivos relevantes. Sugestão de contexto:

> Estou continuando o LonganimosAPP no VS Code a partir do repositório juliocpsprof-afk/longanimosapp. Leia AGENTS.md e docs/CONTINUAR_NO_VSCODE.md. Login é somente usuário/senha; há dois perfis, Administrador e Atendimento e vendas. O proprietário não aprovou o layout atual. Preserve os dados do Supabase, as migrations já aplicadas e a logo original. Quero agora [descrever a alteração]. Entregue mudanças completas por arquivo e os comandos de validação. Não declare módulos futuros como prontos.
