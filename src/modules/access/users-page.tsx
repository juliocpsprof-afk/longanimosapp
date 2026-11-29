import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { useAuth } from '../auth/auth-context';
import { useAdminCompanies } from './admin-access';
import { roleLabels, type Role } from './roles';
const roles = z.enum(['administrator', 'service_sales']);
const userSchema = z.object({
  user_id: z.uuid(),
  username: z.string().nullable(),
  role: roles,
  active: z.boolean(),
});
type Member = z.infer<typeof userSchema>;
const createSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z][a-z0-9._-]{2,31}$/,
      'Use de 3 a 32 caracteres, começando por letra.',
    ),
  password: z.string().min(15, 'Use pelo menos 15 caracteres.').max(128),
  role: roles,
});
export function UsersPage() {
  const access = useAdminCompanies();
  const [selected, setSelected] = useState('');
  if (access.isPending) return <p role="status">Verificando acesso…</p>;
  if (access.isError)
    return (
      <>
        <p role="alert">Não foi possível verificar o acesso.</p>
        <Button onClick={() => void access.refetch()}>Tentar novamente</Button>
      </>
    );
  if (!access.data.length)
    return (
      <>
        <h1>Usuários</h1>
        <p>Acesso exclusivo do administrador.</p>
      </>
    );
  const company =
    access.data.find((c) => c.company_id === selected) ?? access.data[0]!;
  return (
    <section>
      <h1>Usuários</h1>
      <label htmlFor="user-company">Empresa</label>
      <select
        id="user-company"
        value={company.company_id}
        onChange={(e) => setSelected(e.target.value)}
      >
        {access.data.map((c) => (
          <option key={c.company_id} value={c.company_id}>
            {c.companies.name}
          </option>
        ))}
      </select>
      <CompanyUsers key={company.company_id} companyId={company.company_id} />
    </section>
  );
}
function CompanyUsers({ companyId }: { companyId: string }) {
  const { session } = useAuth();
  const cache = useQueryClient();
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<Member | null>(null);
  const [adding, setAdding] = useState(false);
  const query = useQuery({
    queryKey: ['company-users', companyId, session?.user.id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const { data, error } = await supabase.rpc('list_company_users', {
        p_company: companyId,
      });
      if (error) throw error;
      return z.array(userSchema).parse(data);
    },
  });
  async function refresh() {
    await cache.invalidateQueries({ queryKey: ['company-users', companyId] });
    await cache.invalidateQueries({ queryKey: ['admin-companies'] });
  }
  return (
    <>
      <div className="section-actions">
        <Button
          onClick={() => {
            setAdding(true);
            setEditing(null);
            setMessage('');
          }}
        >
          Novo usuário
        </Button>
      </div>
      {message && <p role="status">{message}</p>}
      {adding && (
        <CreateUser
          companyId={companyId}
          onCancel={() => setAdding(false)}
          onCreated={async () => {
            setAdding(false);
            setMessage(
              'Usuário criado. Entregue o nome de usuário e a senha de forma privada.',
            );
            await refresh();
          }}
        />
      )}
      {editing && (
        <EditUser
          key={editing.user_id}
          member={editing}
          companyId={companyId}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            setMessage('Acesso atualizado.');
            await refresh();
          }}
        />
      )}
      {query.isPending ? (
        <p role="status">Carregando usuários…</p>
      ) : query.isError ? (
        <>
          <p role="alert">Não foi possível consultar usuários.</p>
          <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
        </>
      ) : (
        <div className="table-container">
          <table>
            <caption>Usuários da empresa (até 500 registros)</caption>
            <thead>
              <tr>
                <th scope="col">Usuário</th>
                <th scope="col">Perfil</th>
                <th scope="col">Situação</th>
                <th scope="col">Ação</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((member) => (
                <tr key={member.user_id}>
                  <td>{member.username ?? 'Nome ainda não definido'}</td>
                  <td>{roleLabels[member.role]}</td>
                  <td>{member.active ? 'Ativo' : 'Bloqueado'}</td>
                  <td>
                    <Button
                      variant="ghost"
                      aria-label={`Editar ${member.username ?? 'usuário'}`}
                      onClick={() => {
                        setEditing(member);
                        setAdding(false);
                        setMessage('');
                      }}
                    >
                      Editar acesso
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
function RoleSelect({
  value,
  onChange,
}: {
  value: Role;
  onChange: (role: Role) => void;
}) {
  return (
    <select
      id="user-role"
      value={value}
      onChange={(e) => onChange(roles.parse(e.target.value))}
    >
      {Object.entries(roleLabels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
function CreateUser({
  companyId,
  onCancel,
  onCreated,
}: {
  companyId: string;
  onCancel: () => void;
  onCreated: () => Promise<void>;
}) {
  const { session } = useAuth();
  const [requestId] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: 'service_sales' },
  });
  return (
    <form
      className="user-form"
      onSubmit={handleSubmit(async (values) => {
        setMessage('');
        try {
          const response = await fetch('/api/admin/users', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session?.access_token ?? ''}`,
            },
            body: JSON.stringify({
              ...values,
              company_id: companyId,
              request_id: requestId,
            }),
          });
          if (!response.ok) {
            setUncertain(response.status >= 500 || response.status === 409);
            setMessage(
              response.status === 403
                ? 'Você não tem autorização para criar usuários.'
                : response.status === 409
                  ? 'Nome indisponível ou solicitação já recebida. Consulte a lista antes de iniciar outro cadastro.'
                  : response.status === 429
                    ? 'Limite de cadastros atingido. Aguarde uma hora.'
                    : 'Não foi possível confirmar o cadastro. Consulte a lista e solicite verificação administrativa antes de repetir.',
            );
            return;
          }
          await onCreated();
        } catch {
          setUncertain(true);
          setMessage(
            'Não foi possível confirmar o cadastro. Solicite verificação administrativa antes de repetir.',
          );
        }
      })}
      noValidate
    >
      <h2>Novo usuário</h2>
      <label htmlFor="new-username">Nome de usuário</label>
      <input
        id="new-username"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        {...register('username')}
        aria-invalid={!!errors.username}
      />
      {errors.username && <p role="alert">{errors.username.message}</p>}
      <label htmlFor="new-password">Senha inicial</label>
      <input
        id="new-password"
        type="password"
        autoComplete="new-password"
        {...register('password')}
        aria-invalid={!!errors.password}
      />
      {errors.password && <p role="alert">{errors.password.message}</p>}
      <label htmlFor="user-role">Perfil</label>
      <select id="user-role" {...register('role')}>
        {Object.entries(roleLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <p className="muted">Compartilhe a senha somente com o usuário.</p>
      {message && <p role="alert">{message}</p>}
      <div className="section-actions">
        <Button type="submit" disabled={isSubmitting || uncertain}>
          {isSubmitting ? 'Criando…' : 'Criar usuário'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Fechar
        </Button>
      </div>
    </form>
  );
}
function EditUser({
  member,
  companyId,
  onCancel,
  onSaved,
}: {
  member: Member;
  companyId: string;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [role, setRole] = useState(member.role);
  const [active, setActive] = useState(member.active);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <form
      className="user-form"
      onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          setBusy(true);
          setMessage('');
          try {
            if (!supabase) throw Error();
            const { error } = await supabase.rpc('update_company_user', {
              p_company: companyId,
              p_user: member.user_id,
              p_role: role,
              p_active: active,
            });
            if (error) {
              setMessage(
                error.code === '23514'
                  ? 'Mantenha pelo menos um administrador ativo.'
                  : 'Não foi possível alterar o acesso. Verifique sua permissão e tente novamente.',
              );
              return;
            }
            await onSaved();
          } catch {
            setMessage('Não foi possível conectar. Tente novamente.');
          } finally {
            setBusy(false);
          }
        })();
      }}
    >
      <h2>Editar acesso: {member.username ?? 'usuário'}</h2>
      <label htmlFor="user-role">Perfil</label>
      <RoleSelect value={role} onChange={setRole} />
      <label htmlFor="user-status">Situação</label>
      <select
        id="user-status"
        value={active ? 'active' : 'blocked'}
        onChange={(e) => setActive(e.target.value === 'active')}
      >
        <option value="active">Ativo</option>
        <option value="blocked">Bloqueado</option>
      </select>
      <p className="muted">
        Bloquear retira o acesso a esta empresa, preservando o histórico.
      </p>
      {message && <p role="alert">{message}</p>}
      <div className="section-actions">
        <Button disabled={busy} type="submit">
          {busy ? 'Salvando…' : 'Salvar acesso'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
