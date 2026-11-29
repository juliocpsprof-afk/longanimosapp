import { textField } from './form-values';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useOperationalCompany } from '../company/operations-context';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { OperationForm } from './operation-form';
const schema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    active: z.boolean(),
    phone: z.string().optional(),
    code: z.string().optional(),
    serial_number: z.string().optional(),
  }),
);
export function RegisterPage({ kind }: { kind: 'customers' | 'equipment' }) {
  const company = useOperationalCompany();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const isCustomer = kind === 'customers';
  const query = useQuery({
    queryKey: ['operations', company.id, kind, search, page],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      let q = supabase
        .from(kind)
        .select(
          isCustomer
            ? 'id,name,phone,active'
            : 'id,name,code,serial_number,active',
        )
        .eq('company_id', company.id)
        .order('name')
        .order('id')
        .range(page * 50, page * 50 + 49);
      if (search) q = q.ilike('name', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
      const { data, error } = await q;
      if (error) throw error;
      return schema.parse(data);
    },
  });
  return (
    <section>
      <div className="page-heading">
        <h1>{isCustomer ? 'Clientes' : 'Equipamentos'}</h1>
        <Button
          onClick={() => {
            setCreating(true);
            setNotice('');
          }}
        >
          {isCustomer ? 'Novo cliente' : 'Novo equipamento'}
        </Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {creating && (
        <OperationForm
          key={kind}
          action={isCustomer ? 'customer.create' : 'equipment.create'}
          onCancel={() => setCreating(false)}
          onSuccess={() => {
            setCreating(false);
            setNotice('Cadastro salvo.');
          }}
          buildPayload={(form) =>
            isCustomer
              ? {
                  name: textField(form, 'name'),
                  phone: textField(form, 'phone'),
                  notes: textField(form, 'notes'),
                }
              : {
                  name: textField(form, 'name'),
                  code: textField(form, 'code'),
                  serial_number: textField(form, 'serial_number'),
                }
          }
        >
          <h2>{isCustomer ? 'Cadastrar cliente' : 'Cadastrar equipamento'}</h2>
          <label htmlFor="register-name">
            {isCustomer ? 'Nome do cliente' : 'Nome do equipamento'}
          </label>
          <input
            id="register-name"
            name="name"
            required
            minLength={2}
            maxLength={120}
          />
          {isCustomer ? (
            <>
              <label htmlFor="register-phone">Telefone</label>
              <input
                id="register-phone"
                name="phone"
                type="tel"
                maxLength={40}
              />
              <label htmlFor="register-notes">Observações</label>
              <textarea id="register-notes" name="notes" maxLength={1000} />
            </>
          ) : (
            <>
              <label htmlFor="register-code">Código do patrimônio</label>
              <input
                id="register-code"
                name="code"
                required
                maxLength={40}
                placeholder="Ex.: BET-001"
              />
              <label htmlFor="register-serial">
                Número de série (opcional)
              </label>
              <input
                id="register-serial"
                name="serial_number"
                maxLength={100}
              />
            </>
          )}
        </OperationForm>
      )}
      <div className="filters">
        <label htmlFor="register-search">Buscar por nome</label>
        <input
          id="register-search"
          type="search"
          value={search}
          maxLength={120}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>
      {query.isPending ? (
        <p role="status">Carregando cadastros…</p>
      ) : query.isError ? (
        <>
          <p role="alert">Não foi possível carregar os cadastros.</p>
          <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
        </>
      ) : (
        <>
          <div className="table-container">
            <table>
              <caption>
                {isCustomer
                  ? 'Clientes cadastrados'
                  : 'Patrimônio cadastrado — a disponibilidade é validada ao reservar'}
              </caption>
              <thead>
                <tr>
                  {!isCustomer && <th scope="col">Código</th>}
                  <th scope="col">Nome</th>
                  <th scope="col">{isCustomer ? 'Telefone' : 'Série'}</th>
                </tr>
              </thead>
              <tbody>
                {query.data.map((row) => (
                  <tr key={row.id}>
                    {!isCustomer && <td>{row.code}</td>}
                    <td>{row.name}</td>
                    <td>
                      {(isCustomer ? row.phone : row.serial_number) || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {query.data.length === 0 && (
              <p className="empty-state">Nenhum cadastro encontrado.</p>
            )}
          </div>
          <div className="section-actions">
            <Button
              variant="ghost"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="ghost"
              disabled={query.data.length < 50}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
