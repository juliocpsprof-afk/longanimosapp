# Backup e recuperação — plano, não serviço ativo

A fundação não contém dados de produção e não configura backups remotos. Antes da operação, definir responsáveis, retenção, RPO/RTO e orçamento com o cliente. Proposta inicial para discussão: RPO 24 h e RTO 8 h; não tratar como SLA aceito.

Banco e arquivos exigem backups separados: dump/PITR do PostgreSQL não garante cópia dos bytes do Storage. Inventariar objetos com versão/checksum e metadados autorizados. Verificar cobertura real do plano Supabase; não contratar upgrade automaticamente. Criptografar backups e limitar acesso; segredos de recuperação armazenados separadamente em mecanismo seguro.

Runbook futuro:

1. Identificar incidente, interromper gravações se necessário, preservar evidências sem dados excessivos.
2. Selecionar ponto de recuperação conhecido e verificar integridade/checksums.
3. Restaurar banco em projeto isolado, nunca sobre produção durante exercício.
4. Restaurar Storage e conferir referências, contagens e amostra de checksums.
5. Verificar roles, RLS, Auth, MFA, grants, migrations, documentos e reconciliação de estoque/financeiro.
6. Executar testes negativos e smoke; medir RPO/RTO efetivos e obter aprovação para cutover.
7. Rotacionar credenciais afetadas, registrar ocorrência e corrigir a causa.

Exercício de restore obrigatório antes da produção e periodicamente (frequência a aprovar). Registrar data, responsável, versão, duração, perda observada e evidências. Nenhum restore foi executado nesta etapa.
