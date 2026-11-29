import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { useAuth } from '../auth/auth-context';
const companiesSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    time_zone: z.string(),
    currency: z.literal('BRL'),
  }),
);
export function CompanyPage() {
  const { session } = useAuth();
  const query = useQuery({
    queryKey: ['companies', session?.user.id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw new Error('Conexão indisponível');
      const { data, error } = await supabase
        .from('companies')
        .select('id,name,time_zone,currency')
        .order('name')
        .limit(100);
      if (error) throw error;
      return companiesSchema.parse(data);
    },
  });
  return (
    <section>
      <h1>Empresas</h1>
      {query.isPending ? (
        <p role="status">Carregando empresas…</p>
      ) : query.isError ? (
        <>
          <p role="alert">
            Não foi possível consultar as empresas. Verifique com o
            administrador se o ambiente está configurado.
          </p>
          <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
        </>
      ) : query.data.length === 0 ? (
        <p>
          Nenhuma empresa disponível para seu usuário. Solicite acesso ao
          administrador.
        </p>
      ) : (
        <div className="table-container">
          <table>
            <caption>Empresas às quais você tem acesso</caption>
            <thead>
              <tr>
                <th scope="col">Empresa</th>
                <th scope="col">Fuso horário</th>
                <th scope="col">Moeda</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((company) => (
                <tr key={company.id}>
                  <td>{company.name}</td>
                  <td>{company.time_zone}</td>
                  <td>{company.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
