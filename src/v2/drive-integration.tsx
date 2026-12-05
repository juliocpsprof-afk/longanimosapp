import { useState } from 'react';
import { Cloud, ExternalLink, HardDrive, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '../modules/auth/auth-context';
import { useAdminCompanies } from '../modules/access/admin-access';

const base = '/api/integrations/google-drive';
const statusSchema = z.object({
  status: z.enum(['connected', 'disconnected', 'reauthorize']),
  account: z.string().optional(),
  quota: z.object({
    limit: z.string().optional(),
    usage: z.string().optional(),
  }).optional(),
});
async function call(path: string, company: string, token: string) {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({ company_id: company }),
  });
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(await response.json());
    if (error.success && error.data.error === 'configuration_required')
      throw Error('Falta configurar os segredos de integração na Cloudflare.');
    if (response.status === 403) throw Error('Acesso exclusivo do administrador.');
    throw Error('Integração indisponível. Confira a migration e as configurações.');
  }
  return response.json();
}
function gb(value?: string) {
  if (!value || !Number.isFinite(Number(value))) return 'Não informado';
  return (Number(value) / 1e9).toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
  }) + ' GB';
}
export function DriveIntegration() {
  const { session } = useAuth();
  const admin = useAdminCompanies();
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const company = admin.data?.find((item) => item.company_id === selected) ??
    admin.data?.[0];
  const companyId = company?.company_id ?? '';
  const token = session?.access_token ?? '';
  const status = useQuery({
    queryKey: ['drive-integration', session?.user.id, companyId],
    enabled: !!companyId && !!token,
    retry: false,
    queryFn: async () => statusSchema.parse(await call('/status', companyId, token)),
  });
  async function connect() {
    setError('');
    setBusy(true);
    try {
      const data = z.object({ url: z.url() }).parse(await call('/start', companyId, token));
      const target = new URL(data.url);
      if (target.origin !== 'https://accounts.google.com' ||
          target.pathname !== '/o/oauth2/v2/auth') throw Error('Endereço de autorização inválido.');
      window.location.assign(target.href);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível conectar.');
      setBusy(false);
    }
  }
  if (!company || !session) return null;
  const state = status.data?.status;
  return (
    <section className="v2-panel" aria-labelledby="drive-heading">
      <div className="v2-panel-head">
        <Cloud aria-hidden="true" />
        <div>
          <h2 id="drive-heading">Google Drive</h2>
          <p>Armazenamento privado de imagens e documentos da empresa.</p>
        </div>
      </div>
      <label className="v2-field">
        <span>Empresa da integração</span>
        <select value={companyId} onChange={(e) => setSelected(e.target.value)}>
          {admin.data?.map((item) => (
            <option key={item.company_id} value={item.company_id}>{item.companies.name}</option>
          ))}
        </select>
      </label>
      <dl>
        <div>
          <dt>Conexão</dt>
          <dd>{status.isPending ? 'Verificando…' : status.isError ? 'Indisponível' :
            state === 'connected' ? 'Conectado' :
            state === 'reauthorize' ? 'Renovar autorização' : 'Não conectado'}</dd>
        </div>
        <div><dt>Conta autorizada</dt><dd>{status.data?.account ?? '—'}</dd></div>
        <div><dt>Armazenamento usado</dt><dd>{gb(status.data?.quota?.usage)}</dd></div>
        <div><dt>Limite da conta</dt><dd>{gb(status.data?.quota?.limit)}</dd></div>
      </dl>
      {status.isError && <p className="v2-alert" role="alert">{status.error.message}</p>}
      {error && <p className="v2-alert" role="alert">{error}</p>}
      <p><ShieldCheck size={17} aria-hidden="true" /> Somente administradores podem vincular a conta. Os funcionários não precisam conhecer a senha do Google.</p>
      <p><HardDrive size={17} aria-hidden="true" /> As pastas e os registros fotográficos serão habilitados em um próximo incremento.</p>
      <div className="section-actions">
        <button type="button" className="v2-btn v2-btn-primary" disabled={busy || status.isPending || status.isError || state === 'connected'} onClick={() => void connect()}>
          <ExternalLink size={16} aria-hidden="true" /> {busy ? 'Abrindo Google…' : state === 'reauthorize' ? 'Renovar conexão' : 'Conectar Google Drive'}
        </button>
        <button type="button" className="v2-btn v2-btn-secondary" disabled={busy || status.isFetching} onClick={() => void status.refetch()}>
          Verificar conexão
        </button>
      </div>
      <p className="muted">Use apenas o Gmail da Longanimos. Após autorizar, será necessário entrar novamente no ERP.</p>
    </section>
  );
}
