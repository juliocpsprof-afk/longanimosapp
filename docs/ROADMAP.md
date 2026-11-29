# Roadmap incremental

O usuário autorizou priorizar o fluxo comercial completo após testar a base. Login convencional e administração já publicados; primeiro incremento comercial implementa clientes → equipamentos → locação → entrega → devolução → recebimento, com histórico e autorização por empresa. Recuperação de conta continua pendente, sem impedir a construção do fluxo solicitado. O roadmap abaixo descreve a expansão do ERP, não recursos já entregues.

1. **Fundação técnica (atual):** ferramentas, arquitetura, tokens, segurança básica, migrations/testes locais e CI sem deploy.
2. **Identidade e empresa:** Auth por convite, sessão/refresh/logout, bootstrap admin seguro, login por username/senha, empresa/timezone, memberships e RBAC. Gate: testes positivos/negativos de servidor e RLS, cross-company e escalonamento; preservar autorização e rastreabilidade em cada incremento.
3. **Cadastros fundamentais:** clientes, fornecedores, produtos, categorias, unidades e patrimônio. Gate: formulários/tabelas acessíveis, paginação/validação, auditoria e LGPD.
4. **Compras/estoque:** movimentos, conferência, custo médio, inventário, XML seguro. Gate: concorrência, idempotência, rastreabilidade e proibição de edição de saldo.
5. **Financeiro básico e vendas:** contas, parcelas, caixa, pagamentos combinados, PDV, estornos e documentos não fiscais. Gate: transações comerciais integradas, rateios exatos e reconciliação.
6. **Locações:** agenda, exclusão de conflitos, preços por período, contratos, cauções, vistorias/fotos, entrega/retorno parcial e avarias. Gate: conflitos de duas sessões, prorrogações e caução segregada.
7. **Manutenção:** OS interna e clientes, orçamento/aceite, peças, testes, garantias e rentabilidade. Gate: transições autorizadas e estoque integrado.
8. **Documentos e relatórios:** A4/80 mm/PDF, etiquetas, exportações autorizadas, rentabilidade e DRE gerencial.
9. **Homologação e produção:** revisão ASVS L2 requisito a requisito, testes de carga, auditoria, backup/restore exercitado, LGPD, monitoramento e implantação aprovada.

Transversal: segurança desde cada primeira migration/endpoint; nenhuma permissão permissiva temporária, nenhuma integração fiscal ou serviço pago não autorizado. Ajustar tamanho das etapas conforme feedback sem declarar planejamento como implementação.

## Atualização — login convencional (2026-11-28)

Por solicitação explícita do proprietário, o login usa apenas username e senha. Não exigir autenticador/TOTP de nenhum perfil. A migration 20261128160000 remove o requisito aal2 preservando usuário autenticado, vínculo ativo, escopo da empresa, papéis, permissões, cotas e auditoria. Esta decisão substitui os requisitos históricos de MFA acima. Logo original aplicada no login e menu.
