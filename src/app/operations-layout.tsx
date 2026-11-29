import { useState } from 'react';
import { Outlet } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../infrastructure/supabase/browser';
import { useAuth } from '../modules/auth/auth-context';
import { OperationsContext } from '../modules/company/operations-context';
import { Button } from '../shared/components/ui/button';
export function OperationsLayout() {
  const { session } = useAuth();
  const [selected, setSelected] = useState('');
  const query = useQuery({
    queryKey: ['operational-companies', session?.user.id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const [companies, members] = await Promise.all([
        supabase.from('companies').select('id,name,time_zone').order('name'),
        supabase
          .from('memberships')
          .select('company_id,role')
          .eq('active', true),
      ]);
      if (companies.error || members.error) throw Error();
      const rows = z
        .array(
          z.object({ id: z.uuid(), name: z.string(), time_zone: z.string() }),
        )
        .parse(companies.data);
      const roles = z
        .array(z.object({ company_id: z.uuid(), role: z.string() }))
        .parse(members.data);
      return rows.map((c) => ({
        ...c,
        isAdmin: roles.some(
          (m) => m.company_id === c.id && m.role === 'administrator',
        ),
      }));
    },
  });
  if (query.isPending) return <p role="status">Carregando empresa…</p>;
  if (query.isError)
    return (
      <>
        <p role="alert">Não foi possível carregar a empresa.</p>
        <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
      </>
    );
  const company = query.data.find((c) => c.id === selected) ?? query.data[0];
  if (!company)
    return (
      <p>
        Nenhuma empresa disponível para seu usuário. Solicite acesso ao
        administrador.
      </p>
    );
  return (
    <>
      <div className="company-selector">
        <label htmlFor="operation-company">Empresa</label>
        <select
          id="operation-company"
          value={company.id}
          onChange={(e) => setSelected(e.target.value)}
        >
          {query.data.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <OperationsContext.Provider key={company.id} value={company}>
        <Outlet />
      </OperationsContext.Provider>
    </>
  );
}
