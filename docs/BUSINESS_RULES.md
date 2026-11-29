# Regras críticas de negócio

O fluxo inicial de locação implementa empresa/ator, reserva exclusiva, dinheiro exato, transações idempotentes, entrega/devolução e recebimentos/estornos. As demais regras são requisitos dos módulos futuros.

1. Todo registro pertence à empresa autorizada; autorização nunca se baseia apenas em um `company_id` enviado pelo cliente. Usuário e vínculos ativos vêm da identidade verificada e do banco.
2. Mercadorias para venda, patrimônio locável e peças são categorias distintas. Patrimônio tem identificador individual e série quando existente; não confundir quantidade com disponibilidade de um equipamento.
3. Estoque muda somente por movimentos rastreáveis, com referência ao documento, ator, justificativa e instante. Saldo derivado; nenhum endpoint de edição arbitrária. Proibir estoque negativo por padrão; decisão diferente exige aprovação documentada.
4. Operação concluída não é apagada: cancelar ou estornar com movimento inverso, justificativa e permissões. Repetir cancelamento não pode duplicar efeito.
5. Venda/locação/serviço e seus efeitos financeiros e de estoque são uma única transação de banco. Chave idempotente única por empresa/operação, hash do pedido e resultado persistido; mesma chave com payload diferente deve falhar. Retry devolve o resultado anterior.
6. Valores monetários em `numeric(16,2)` para totais e `numeric(20,6)` proposto para custo unitário/cálculos intermediários. Transporte por string, nunca ponto flutuante. Função atual em centavos bigint cobre valores de duas casas; divisão, rateio e impostos ainda não implementados. Política proposta: arredondamento half-up no fechamento, resíduos distribuídos determinística e explicitamente. Validar com cliente/contabilidade antes dos módulos.
7. Desconto e ajuste exigem permissão específica e limite; registrar responsável pela aprovação. Manter snapshots históricos de descrição, preço, custo, tributos informativos e condições, mesmo se o cadastro mudar.
8. Reserva e locação confirmadas não se sobrepõem por equipamento. Proposta: `tstzrange` semiaberto `[início,fim)`, exclusão GiST por empresa/equipamento em estados bloqueantes. Prorrogação e devolução parcial são transacionais. Datas inválidas, manutenção bloqueante e concorrência devem ter testes reais de duas sessões.
9. Disponibilidade não é garantida por consulta na interface; banco decide ao confirmar. Calendário exibe o timezone da empresa. Instantes são `timestamptz`, datas civis são `date`; evitar converter vencimentos em meia-noite UTC.
10. Caução é obrigação segregada, nunca receita de locação. Retenção por avaria requer aprovação e lançamento separado. Parcelas e pagamentos combinados reconciliam exatamente com o total e deixam trilha.
11. Caixa tem abertura, responsável, fechamento e movimentos; sangrias e suprimentos são autorizados. Operação fechada não é editada silenciosamente. DRE é gerencial, não contabilidade fiscal.
12. OS interna e assistência de clientes são tipos distintos. Peças baixam estoque apenas em transição válida; diagnóstico, orçamento, aceite, execução, teste e entrega têm autoria e histórico.
13. XML de NF-e é entrada do usuário: parser sem DTD/entidades externas, limite de tamanho/complexidade, schema e conteúdo validados. Importação idempotente por chave e empresa. Não consultar órgãos fiscais automaticamente.
14. Arquivos e fotos são privados, pertencem à entidade e empresa corretas e exigem autorização. Comprovantes comerciais devem trazer identificação inequívoca de NÃO FISCAL.
15. Exportações obedecem às mesmas permissões e protegem contra injeção de fórmulas CSV. Auditoria não registra segredos nem dados pessoais desnecessários.

Pendências: regras exatas de período/franquia de locação, atraso, tolerância, fretes, retenção de caução, comissões, arredondamento, limites de aprovação, centros de custo e retenção documental.

## Escopo operacional do primeiro fluxo

Um equipamento por locação; valor total manual acordado, sem rateio/diária automática. Horários digitados são interpretados no fuso da empresa pelo servidor. Reservas usam [início,fim), sem sobreposição; a entrega só ocorre dentro do período previsto e nunca enquanto o patrimônio ainda estiver entregue em outra locação. Devolução registra o instante real, libera o equipamento e preserva saldo a receber. Entrega/devolução são lançamentos atuais, não retroativos.

Recebimentos positivos até o saldo, por Pix/dinheiro/cartão/transferência. Valores numeric(16,2), entradas e saídas da UI em strings; aritmética de exibição bigint. Estorno administrativo exige justificativa e gera lançamento negativo que referencia o recebimento original (único). Cancelamento administrativo somente enquanto reservada e sem recebimento líquido; conserva histórico. Não existe exclusão física pela aplicação. Caixa, caução, descontos, alteração de preço, avaria e multas não são simulados.

Cadastro de cliente exige nome; telefone e observações são opcionais. Patrimônio exige código único por empresa e nome, série opcional. Histórico da locação mantém nomes/código e valor congelados; cada ação tem ator e instante, e recebimentos também preservam o username do responsável. Nenhum dado fictício é persistido em homologação pelos testes.
