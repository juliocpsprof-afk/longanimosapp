# Integração Google Drive — primeira etapa

- Projeto Google Cloud `longanimosapp`, escopo `drive.file`, OAuth web.
- Callback: https://longanimosapp-homologacao.longanimosapp.workers.dev/api/integrations/google-drive/callback
- Secrets de execução do Worker: GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_TOKEN_KEY (32 bytes aleatórios, em 64 caracteres hexadecimais, independente do Client Secret).
- Não rotacionar TOKEN_KEY sem estratégia de recifragem ou nova autorização da mesma conta. Nunca versionar esses valores.
- Migration 20261204220000_google_drive_oauth.sql deve ser aplicada ao banco antes da autorização; não substitui a migration de clientes.
- Acesso administrativo revalidado no banco, estado de uso único, cookie HttpOnly/Secure/SameSite=Lax, PKCE, expiração de 10 minutos. Token de renovação cifrado AES-GCM, associado à empresa, guardado em schema privado; sem acesso direto de authenticated/anon. Sem token no cliente ou logs. Não trocar a conta Google silenciosamente.
- Em Sistema, selecione empresa e conecte exclusivamente o Gmail da Longanimos. A sessão ERP é em memória; após retorno entre novamente e verifique a conexão.
- Em modo Testando do Google, refresh token expira em sete dias. Configuração de produção OAuth e requisitos de branding ainda devem ser resolvidos.
- Esta etapa não cria pastas, não recebe imagens, não implementa permissões de arquivos ou revogação. Não usar em operação até validar a autorização real e o isolamento.
- Não habilitar faturamento nem serviços pagos. Não usar Storage do Supabase para fotografias.
