# Reestruturação proposta — LonganimosAPP

Estado: proposta de produto, sujeita à aprovação do proprietário e validação com a empresa. Não representa funcionalidades concluídas.

## Referências

- Sisloc: https://sisloc.com/solucoes/ — contratos, remessas, devoluções, manutenção e logística.
- Booqable: https://booqable.com/ — fluxo de pedidos e disponibilidade.
- Odoo: https://www.odoo.com/documentation/19.0/applications/sales/rental.html — orçamento, locação, retirada, retorno e preços.
- TOTVS Rental: https://www.totvs.com/prestadores-de-servicos/totvs-rental/ — programação e manutenção de ativos.
- Brist: https://www.brist.com.br/ — locação, oficina e vendas.
- Rentman: https://rentman.io/solutions/inventory-management — calendário e movimentações.

## Estrutura de produto

- Início: central de trabalho, pendências reais, atalhos conforme autorização.
- Locações: orçamentos, contratos multi-item, disponibilidade, prorrogações, expedição, retorno, vistorias.
- Vendas: orçamento, PDV, pedido, pagamento, entrega, troca e estorno.
- Oficina: manutenção própria e assistência de terceiros; diagnóstico, orçamento, aceite, peças, execução, teste e entrega.
- Estoque: produtos, peças, compras, fornecedores, inventário e movimentos; separar estoque de patrimônio.
- Financeiro: caixa, contas a pagar/receber, parcelas, recebimentos, cauções segregadas, conciliação e relatórios autorizados.
- Cadastros: clientes, endereços, catálogo, patrimônio e fornecedores.
- Administração: dois perfis existentes, configurações, auditoria e relatórios gerenciais.

## Processos e invariantes

Locação: orçamento opcional -> confirmação/reserva atômica -> separação/vistoria de saída -> entrega/retirada -> acompanhamento/prorrogação -> retorno parcial ou total -> vistoria de entrada -> liberação ou manutenção. Estado operacional, financeiro e técnico independentes; contrato pode permanecer com saldo mesmo após devolução.

Venda: orçamento opcional -> confirmação -> baixa de estoque e obrigação financeira transacionais -> entrega -> troca/estorno por movimentos. Oficina de terceiros: entrada e checklist -> diagnóstico -> orçamento -> aceite -> execução/consumo de peças -> teste -> entrega e cobrança. Oficina interna: bloqueio técnico -> OS -> execução/teste -> liberação autorizada; sem receita fictícia.

Reserva futura não garante entrega se item atrasado ou bloqueado. Banco deve impedir conflitos e transições inválidas sob concorrência. Dinheiro exato; RLS, auditoria, idempotência, permissões e histórico preservados. Sem exclusões físicas de movimentos. Sem migrations remotas ou deploy sem autorização. Documentos comerciais não fiscais.

## UX

Navegação por tarefas; ações primárias por contexto; formulários com pesquisa e cadastro contextual; mobile com alvos de toque adequados, listas compactas e ações de campo. Estados de carregamento, erro, vazio e sucesso explícitos. Não exibir módulos não implementados como funcionais. Logo original e tokens de marca preservados; sem dados fictícios.

## Sequência proposta

1. Central de operações inicial e design system; validação visual e de navegação.
2. Catálogo/patrimônio, clientes, disponibilidade e bloqueio técnico, com migrations aditivas e testes.
3. Contrato multi-item, orçamento, precificação, expedição, retorno/vistoria e prorrogação; compatibilidade com locações legadas.
4. Núcleo de estoque e financeiro por movimentos; compras, vendas e PDV.
5. Oficina interna e externa integradas; documentos não fiscais, indicadores e homologação.

## Decisões abertas

Validar com a empresa: cobrança por diária/hora/semana/mês, fins de semana, tolerância, desconto, caução, avarias, frete, entrega antecipada, política de reservas, devoluções parciais, crédito, caixa, aprovação de OS, garantia e emissão fiscal fora do escopo atual. Não automatizar cobrança sem regra validada.

## Limites do primeiro incremento

A central usa a RPC autorizada existente list_rentals, exibe até seis registros recentes e abre o detalhe já funcional. Não calcula indicadores globais a partir de uma página de resultados, nem representa agenda, disponibilidade ou novas funcionalidades. Sem alterações de banco. Testes locais pendentes de execução pelo proprietário.
