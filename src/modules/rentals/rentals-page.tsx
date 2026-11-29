import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOperationalCompany } from '../company/operations-context';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { CreateRental } from './create-rental';
import { RentalDetailPanel } from './rental-detail';
import { listSchema, displayDate, displayMoney, stateLabels } from './model';
export function RentalsPage() {
  const company = useOperationalCompany();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['operations', company.id, 'rentals', search, state, page],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const { data, error } = await supabase.rpc('list_rentals', {
        p_company: company.id,
        p_search: search,
        p_state: state,
        p_offset: page * 50,
      });
      if (error) throw error;
      return listSchema.parse(data);
    },
  });
  if (selected)
    return (
      <RentalDetailPanel
        key={selected}
        id={selected}
        onClose={() => setSelected(null)}
      />
    );
  return (
    <section>
      <div className="page-heading">
        <h1>Locações</h1>
        <Button onClick={() => setCreating(true)}>Nova locação</Button>
      </div>
      {creating && (
        <CreateRental
          onCancel={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setSelected(id);
          }}
        />
      )}
      <div className="filters form-grid">
        <div>
          <label htmlFor="rental-search">
            Buscar cliente, equipamento ou número
          </label>
          <input
            id="rental-search"
            type="search"
            maxLength={120}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <div>
          <label htmlFor="rental-state">Situação</label>
          <select
            id="rental-state"
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todas</option>
            {Object.entries(stateLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {query.isPending ? (
        <p role="status">Carregando locações…</p>
      ) : query.isError ? (
        <>
          <p role="alert">Não foi possível carregar as locações.</p>
          <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
        </>
      ) : (
        <>
          <div className="table-container">
            <table>
              <caption>
                Locações da empresa · horários em {company.time_zone}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Número / cliente</th>
                  <th scope="col">Equipamento</th>
                  <th scope="col">Período</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Total</th>
                  <th scope="col">A receber</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {query.data.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>#{r.number}</strong>
                      <br />
                      {r.customer_name}
                    </td>
                    <td>
                      {r.equipment_code}
                      <br />
                      {r.equipment_name}
                    </td>
                    <td>
                      {displayDate(r.starts_at, company.time_zone)}
                      <br />
                      {displayDate(r.ends_at, company.time_zone)}
                    </td>
                    <td>
                      <span className={`status-badge status-${r.state}`}>
                        {stateLabels[r.state]}
                      </span>
                      {r.state === 'out' &&
                        new Date(r.ends_at).getTime() < now && (
                          <span className="overdue">Devolução em atraso</span>
                        )}
                    </td>
                    <td className="money-cell">{displayMoney(r.total)}</td>
                    <td className="money-cell">{displayMoney(r.balance)}</td>
                    <td>
                      <Button
                        variant="ghost"
                        onClick={() => setSelected(r.id)}
                        aria-label={`Abrir locação ${r.number}`}
                      >
                        Abrir
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {query.data.length === 0 && (
              <p className="empty-state">
                Nenhuma locação encontrada. Cadastre clientes e equipamentos e
                abra a primeira locação.
              </p>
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
