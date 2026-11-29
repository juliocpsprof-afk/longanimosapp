# Segurança

Não utilizar esta fundação com dados reais ou em produção. Objetivo: requisitos aplicáveis do OWASP ASVS 5.0 nível 2, sem alegação de conformidade nesta fase.

Relatar suspeitas de vulnerabilidade por canal privado acordado com a desenvolvedora. O contato oficial precisa ser definido antes da operação. Não abrir issue pública contendo dados pessoais, credenciais ou instruções exploráveis contra produção.

Não versionar `.env`, `.dev.vars`, dumps, tokens, chaves privadas nem dados de clientes. Chaves `service_role` e `sb_secret_` jamais podem ser expostas no frontend. Incidente com segredo exige revogação/rotação e investigação; apagar um arquivo não revoga acesso.

Toda mudança de autorização deve incluir testes positivos e negativos no servidor/banco. Não enfraquecer validações, RLS, TLS, assinaturas ou checksums para fazer testes passarem. Dependências críticas conhecidas bloqueiam integração; a CI bloqueia também vulnerabilidades altas detectadas pelo npm audit.

Consultar `docs/SECURITY_MODEL.md` e `docs/BACKUP_RECOVERY.md`.
