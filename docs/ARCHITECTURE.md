# Arquitetura

Monólito modular: um frontend React e um Worker HTTP no mesmo repositório; Supabase fornece PostgreSQL, Auth e Storage. Sem microsserviços ou infraestrutura adicional.

```mermaid
flowchart LR
  UI[React / Router / Query] --> W[Worker: API e headers]
  W --> A[Static Assets]
  UI -. etapa futura .-> S[Supabase Auth / Data API]
  W -. identidade do usuário / etapa futura .-> S
  S --> P[PostgreSQL: RLS / transações]
  S --> F[Storage privado]
```

No Worker, apenas `/api/health` existe. O frontend agora usa Supabase Auth e Data API com identidade do usuário para login/TOTP e consulta de empresas. Não há serviço privilegiado genérico. A saúde verifica o processo HTTP, não a disponibilidade do banco. Rotas desconhecidas de API retornam JSON 404, métodos não permitidos 405. Assets passam pelo Worker para aplicar headers consistentemente. O custo desse roteamento deve ser reavaliado antes da produção; não ativar cobrança sem autorização.

## Dependências e limites

`app` compõe rotas/providers. `modules/<domain>` conterá `domain` (regras puras), `application` (casos de uso), `data` (adaptadores) e `ui` quando houver implementação real. Não gerar camadas vazias por antecipação. `shared` não pode depender de módulos. Domínios só compartilham contratos públicos; nunca importar detalhes internos de outro domínio. Não importar Worker no bundle do navegador (regra de lint). Validar fronteiras adicionais à medida que o primeiro módulo existir.

TanStack Query gerencia estado remoto; Router gerencia navegação. TanStack Table, React Hook Form e resolvers Zod serão instalados quando necessários. Zod já valida o contrato de saúde e configuração pública. shadcn/ui é código de componente local adaptável, não um serviço nem um pacote monolítico. Tokens provisórios neutros; sem identidade final inventada.

## Evolução segura

Operações críticas serão RPCs/transações PostgreSQL com identidade autenticada, constraints, locking e idempotência. Não tentar simular transação com múltiplas chamadas HTTP. Adapters Supabase normais usam JWT do usuário e RLS. Operações administrativas de convite terão limite servidor dedicado e segredo protegido, nunca cliente privilegiado genérico.

Cliente Supabase validado agora é instanciado pelo frontend quando configurado. Sessão exclusivamente em memória, refresh automático e logout explícito; sem cookies de sessão. Recarregar exige nova autenticação. Os hooks de UI não substituem autorização RLS.

Build separa ambientes browser e Worker, sem depender de APIs Node no runtime da aplicação. Sem `nodejs_compat`, já que não é necessário. Source maps do cliente não publicados; revisar mapas do Worker e observabilidade antes do deploy.

## Fluxo comercial inicial

OperationsLayout compõe a seleção de empresa e usa o contrato de contexto exportado por company. operations contém formulário transacional comum e adapter RPC; rentals contém modelos, valores monetários, formulários, listagem e histórico. Cadastros iniciais de cliente/patrimônio compartilham RegisterPage. Nenhum segredo privilegiado no fluxo comercial: Supabase usa JWT do usuário e RPCs autorizadas. Estado de sessão e cache são limpos no logout. Falhas ambíguas conservam request ID e payload no formulário para repetição idempotente; não fechar/recriar a operação antes de reconciliar uma falha ambígua.
