# Escopo do produto

## Incremento atual

O proprietário autorizou priorizar um fluxo comercial utilizável. Implementados: login convencional, gestão de usuários, clientes, patrimônio individual, reserva/locação de um equipamento por registro, entrega, devolução, recebimentos parciais e quitação, cancelamento e estorno administrativos, histórico por ator. Consultas por empresa, busca e paginação. Não há cálculo automático de diária/atraso/caução, venda, estoque de mercadorias/peças ou manutenção neste incremento.

## Fundação entregue anteriormente

Fundação de desenvolvimento e documentação. Página técnica, endpoint de saúde, segurança HTTP, utilitários exatos, configuração local e automação de qualidade. Nenhuma tela de operação comercial ou autenticação foi entregue.

## Escopo permanente planejado

| Domínio                 | Responsabilidades futuras                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Autenticação / usuários | Supabase Auth, convites administrativos, MFA, sessões e RBAC granular                                                                          |
| Empresa / dashboard     | Configurações, timezone e indicadores autorizados com dados reais                                                                              |
| Clientes / fornecedores | Cadastros, contatos, vínculos e tratamento LGPD                                                                                                |
| Produtos / equipamentos | Mercadorias, peças, patrimônio individual, série, garantia, baixa e histórico                                                                  |
| Compras / estoque       | Pedidos, notas de entrada, XML fornecido pelo usuário, conferência, custo médio, preços, mínimos, inventários e movimentos                     |
| Vendas / PDV            | Orçamentos, descontos autorizados, pagamentos combinados, parcelas, devoluções, comissões opcionais e rentabilidade                            |
| Locações                | Reservas, calendário, diárias e períodos, contratos, cauções, fretes, entrega, vistoria com fotos, prorrogações, devoluções parciais e avarias |
| Manutenção              | Equipamentos próprios versus assistência a clientes; OS, diagnóstico, orçamento, aprovação, técnicos, peças, mão de obra, testes e garantias   |
| Financeiro              | Contas, parcelas, caixa, sangria, suprimento, centros de custo, categorias, inadimplência, conciliação manual, fluxo e DRE gerencial           |
| Documentos              | Comprovantes não fiscais, orçamentos, contratos, OS, recibos, cauções, retirada/devolução, checklists, garantias e etiquetas                   |
| Relatórios / auditoria  | Consultas operacionais, financeiras, rentabilidade, histórico e futuras exportações                                                            |

Preparar futuramente A4, térmica 80 mm, PDF, códigos de barras e QR Code. Não integrar SEFAZ, Receita Federal ou prefeituras, nem imitar documento fiscal oficial. Sem serviços externos adicionais ou pagos sem autorização.

## Limite desta entrega

Entrega incremental para homologação autorizada pelo proprietário, incluindo atualização do site existente. Não representar os módulos planejados como implementados. Cada locação contém um patrimônio e valor total acordado. Recuperação de conta, edição de cadastros, prorrogações, múltiplos equipamentos por contrato e relatórios consolidados continuam pendentes. Não realizar push para main sem autorização.
