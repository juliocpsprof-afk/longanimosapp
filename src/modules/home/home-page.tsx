import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Users, Wrench, ArrowRight } from 'lucide-react';
import { useOperationalCompany } from '../company/operations-context';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { RentalDetailPanel } from '../rentals/rental-detail';
import {
  displayDate,
  displayMoney,
  listSchema,
  stateLabels,
} from '../rentals/model';
import './home.css';

const shortcuts = [
  {
    to: '/locacoes',
    title: 'Consultar locações',
    description: 'Reservas, entregas, devoluções e recebimentos',
    icon: CalendarDays,
  },
  {
    to: '/clientes',
    title: 'Consultar clientes',
    description: 'Buscar e cadastrar clientes',
    icon: Users,
  },
  {
    to: '/equipamentos',
    title: 'Consultar equipamentos',
    description: 'Buscar e cadastrar patrimônios',
    icon: Wrench,
  },
];

export function HomePage() {
  const company = useOperationalCompany();
  const [selected, setSelected] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['operations', company.id, 'home-rentals'],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const { data, error } = await supabase.rpc('list_rentals', {
        p_company: company.id,
        p_search: '',
        p_state: '',
        p_offset: 0,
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
    <section className="operations-home">
      <div className="operations-home-heading">
        <h1>Central de operações</h1>
        <p>{company.name}</p>
      </div>
      <div className="operations-home-shortcuts">
        {shortcuts.map(({ to, title, description, icon: Icon }) => (
          <Link
            className="operations-home-shortcut"
            to={to}
            key={to}
            aria-label={title}
          >
            <Icon size={22} aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <section
        className="operations-home-panel"
        aria-labelledby="recent-rentals"
      >
        <div className="operations-home-panel-heading">
          <div>
            <h2 id="recent-rentals">Locações recentes</h2>
            <p>Até seis registros mais recentes, em ordem de criação.</p>
          </div>
          <Link to="/locacoes">Ver todas</Link>
        </div>
        {query.isPending ? (
          <p role="status">Carregando locações…</p>
        ) : query.isError ? (
          <div>
            <p role="alert">Não foi possível consultar as locações.</p>
            <Button onClick={() => void query.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : query.data.length === 0 ? (
          <p className="empty-state">Nenhuma locação registrada.</p>
        ) : (
          <ul className="operations-home-list">
            {query.data.slice(0, 6).map((r) => (
              <li key={r.id}>
                <div>
                  <strong>
                    #{r.number} · {r.customer_name}
                  </strong>
                  <small>
                    {r.equipment_code} · {r.equipment_name}
                  </small>
                </div>
                <div>
                  <span className={`status-badge status-${r.state}`}>
                    {stateLabels[r.state]}
                  </span>
                  <small>
                    Devolução prevista:{' '}
                    {displayDate(r.ends_at, company.time_zone)}
                  </small>
                </div>
                <div>
                  <small>Saldo a receber</small>
                  <strong>{displayMoney(r.balance)}</strong>
                </div>
                <Button
                  variant="ghost"
                  aria-label={`Abrir locação ${r.number}`}
                  onClick={() => setSelected(r.id)}
                >
                  Abrir
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
