# Banco de dados

## Atualização — acesso à empresa

Migration `20261127000000_company_access.sql` aplicada localmente e em homologação com autorização. Cria companies, memberships, membership_permissions e company_audit_events, todas com RLS. Permissões company.read/company.update são explícitas, vinculadas a usuário ativo e exigem aal2. O papel administrator não implica grant automático. UPDATE de empresa permite somente nome/timezone; timezone validado contra catálogo PostgreSQL; trigger registra ator e campos alterados sem copiar valores. Usuários não administram vínculos/permissões por Data API. Bootstrap do primeiro administrador continua sendo procedimento administrativo. A administração posterior é implementada pelas RPCs descritas abaixo.

Testes pgTAP verificam isolamento, MFA, revogação imediata, escrita autorizada e negada, timezone, auditoria e ausência de autoatribuição. Não há provisionamento remoto nem dados reais criados.

## Fundação anterior

Supabase CLI local, PostgreSQL major 17 proposto e migration `20261125180000_security_baseline.sql`: schema `private` não exposto, revogação de criação pública e defaults de acesso a novos objetos criados por `postgres`. Nenhuma tabela de negócio. As duas migrations iniciais foram aplicadas em homologação; incrementos seguintes permanecem locais.

`api.auto_expose_new_tables=false` reforça a negação por padrão local. Migration também revoga grants automáticos de tabelas/sequências e execução de funções. Novos owners exigem defaults equivalentes. Cada futura tabela exposta deve habilitar RLS na mesma migration e conceder somente privilégios necessários. RLS não substitui GRANT e vice-versa. Views precisam de `security_invoker` e revisão; funções privilegiadas, quando inevitáveis, têm `search_path` fechado, autorização interna e EXECUTE explícito.

Testes pgTAP criam fixture dentro de transação revertida, verificando privilégios e RLS com role autenticada. Não representam RBAC de empresa implementado. Não alterar schemas internos de Auth/Storage manualmente.

## Modelo proposto — ainda não implementado

| Agregado / entidades                               | Relações e invariantes propostas                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| companies, profiles, memberships                   | profile referencia auth.users; membership une usuário/empresa, ativo, único por par     |
| roles, permissions, role_permissions, member_roles | RBAC granular por empresa; nenhuma autoatribuição                                       |
| customers, suppliers, contacts, addresses          | empresa obrigatória; retenção/anonimização segundo base legal                           |
| products, product_categories                       | itens de venda/peça, unidade, preço e custos precisos                                   |
| equipment, equipment_events                        | patrimônio individual com série e vínculo opcional a modelo/produto                     |
| purchase_orders, purchase_items, receipts          | fornecedores, snapshots e recebimentos parciais                                         |
| stock_locations, stock_movements                   | movimentos imutáveis; saldo materializado apenas como projeção transacional verificável |
| sales, sale_items, sale_payments                   | documentos, snapshots, parcelas, devoluções e referência idempotente                    |
| rentals, rental_items, equipment_allocations       | equipamento individual, intervalo e exclusão concorrente; entrega/retorno parcial       |
| inspections, inspection_items, attachments         | fotos privadas e checks de saída/retorno, autoria                                       |
| work_orders, service_items, work_order_parts       | tipo interno/cliente, equipamento, aprovação, técnicos e consumo                        |
| financial_entries, installments, settlements       | fonte única, referência comercial, contas a pagar/receber e estornos                    |
| deposits, cash_sessions, cash_movements            | caução segregada, caixa auditável e fechamento                                          |
| documents, document_versions                       | snapshot imutável, número por empresa/tipo, storage privado                             |
| audit_events, idempotency_keys                     | ator, operação, entidade, instante, hash e resultado; sem segredo                       |

FKs compostas incluindo `company_id` impedem vínculos cruzados entre empresas. Índices iniciando por empresa e campos de busca/paginação; revisar com EXPLAIN e carga representativa antes de otimizar. UUIDs são identificadores, não autorização. `created_at`/`updated_at` como `timestamptz`, timezone de apresentação configurável (America/Bahia inicial). Datas de vencimento como `date`.

Valores totais `numeric(16,2)`, quantidades/custos intermediários `numeric(20,6)` propostos, com checks de escala/limites e política de arredondamento explícita. Dinheiro jamais `real`, `double precision` ou `Number` para cálculo. Na API, numeric via string para evitar perda ao decodificar JSON.

## Protocolo de migrations

Criar migration versionada, revisar SQL e privilégios, aplicar primeiro em banco local descartável, executar testes positivos/negativos e concorrência; depois homologação com aprovação. Produção exige backup restaurável e plano expand/contract. Não editar migration já aplicada nem modificar schema de produção manualmente. `supabase db reset` é destrutivo local: apenas em banco descartável com autorização; não necessário no setup normal. Não incluir seed automático nesta fase.

## Perfis, usernames e administração

Migrations locais 20261128000000 e 20261128140000: perfis fixos administrator/service_sales; identidade e cotas em tabelas privadas com RLS e sem acesso direto; provisioning privado com reserva única e vínculo ao ator. list_company_users e update_company_user exigem administrador com aal2 na empresa informada. Atualizações serializam no registro da empresa, protegem o último administrador e ajustam grants conforme os dois perfis. Auditoria inclui autor, usuário afetado, instante, ação e campos alterados (sem senha).

begin_user_provisioning exige JWT autenticado e cota de dez reservas/hora. complete_user_provisioning somente service_role, exige reserva válida, admin ainda ativo e Auth email exato da reserva; grava vínculo, grants, username e auditoria em uma transação. Repetir conclusão com mesmo UUID não duplica efeito. Reservas incompletas não são removidas automaticamente; reconciliação documentada em AUTH_COMPANY_SETUP.

## Primeiro fluxo de locação

Migrations 20261128180000 e 20261128181000 criam customers, equipment, rentals, rental_payments, rental_events e private.operation_requests. Tabelas públicas com RLS, leitura apenas de empresa autorizada e sem escrita direta. A RPC execute_rental_operation exige vínculo ativo, role permitido e company.read, revalida autorização antes do replay, bloqueia requests concorrentes e compara SHA-256 do payload canônico. Operação, efeitos financeiros e auditoria são transacionais.

FKs compostas impedem referências cruzadas. Exclusão GiST (btree_gist) impede reservas sobrepostas em estados bloqueantes; índice único impede duas entregas simultâneas do patrimônio. Locks em equipamento/locação serializam entrega, retorno e recebimentos; saldo é soma de movimentos imutáveis. Estorno único por recebimento. list_rentals e rental_detail são SECURITY INVOKER, respeitam RLS e devolvem dinheiro em texto. Eventos e pagamentos incluem snapshots do username para atribuição histórica. Operações administrativas de cancelamento/estorno exigem administrator.
