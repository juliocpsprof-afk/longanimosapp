import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  PackageCheck,
  RefreshCw,
  Users,
  Wrench,
} from 'lucide-react';
import { supabase } from '../infrastructure/supabase/browser';
import { useOperationalCompany } from '../modules/company/operations-context';
import {
  displayDate,
  displayMoney,
  listSchema,
  stateLabels,
} from '../modules/rentals/model';
import { RentalDetailPanel } from '../modules/rentals/rental-detail';
import { parseBrl } from '../shared/lib/money';
type Filter = 'all' | 'reserved' | 'out' | 'late' | 'balance';
export function V2Dashboard() {
  const company = useOperationalCompany();
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const query = useQuery({
    queryKey: ['operations', company.id, 'v2-dashboard'],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error('Conexão indisponível');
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
  const rows = query.data ?? [];
  const late = (r: (typeof rows)[number]) =>
    r.state === 'out' && new Date(r.ends_at).getTime() < now;
  const balance = (r: (typeof rows)[number]) => parseBrl(r.balance) > 0n;
  const metrics = [
    {
      id: 'reserved',
      label: 'Reservadas',
      value: rows.filter((r) => r.state === 'reserved').length,
      icon: CalendarDays,
      tone: 'blue',
    },
    {
      id: 'out',
      label: 'Com o cliente',
      value: rows.filter((r) => r.state === 'out').length,
      icon: PackageCheck,
      tone: 'teal',
    },
    {
      id: 'late',
      label: 'Em atraso',
      value: rows.filter(late).length,
      icon: Clock,
      tone: 'red',
    },
    {
      id: 'balance',
      label: 'Com saldo a receber',
      value: rows.filter(balance).length,
      icon: Users,
      tone: 'amber',
    },
  ] as const;
  const visible = rows.filter(
    (r) =>
      filter === 'all' ||
      (filter === 'late'
        ? late(r)
        : filter === 'balance'
          ? balance(r)
          : r.state === filter),
  );
  if (selected)
    return (
      <RentalDetailPanel
        key={selected}
        id={selected}
        onClose={() => setSelected(null)}
      />
    );
  return (
    <section className="v2-page">
      <div className="v2-page-heading">
        <div>
          <h1>Central de operações</h1>
          <p>
            {company.name} ·{' '}
            {new Intl.DateTimeFormat('pt-BR', {
              dateStyle: 'long',
              timeZone: company.time_zone,
            }).format(now)}
          </p>
        </div>
        <button
          type="button"
          className="v2-btn v2-btn-secondary"
          onClick={() => {
            setNow(Date.now());
            void query.refetch();
          }}
          disabled={query.isFetching}
        >
          <RefreshCw size={16} />
          Atualizar
        </button>
      </div>
      <div className="v2-quick-grid">
        <Link
          to="/locacoes"
          aria-label="Consultar locações"
          className="v2-quick v2-quick-primary"
        >
          <CalendarDays size={24} />
          <span>
            <strong>Locações</strong>
            <small>Contratos e movimentações</small>
          </span>
          <ArrowRight size={18} />
        </Link>
        <Link to="/clientes?novo=1" className="v2-quick">
          <Users size={24} />
          <span>
            <strong>Novo cliente</strong>
            <small>Iniciar atendimento</small>
          </span>
          <ArrowRight size={18} />
        </Link>
        <Link to="/equipamentos" className="v2-quick">
          <Wrench size={24} />
          <span>
            <strong>Equipamentos</strong>
            <small>Consultar patrimônio</small>
          </span>
          <ArrowRight size={18} />
        </Link>
      </div>
      <div className="v2-subheading">
        <h2>Acompanhamento de locações</h2>
        <p>
          Resumo das até 50 locações mais recentes. Não é o total da empresa.
        </p>
      </div>
      {query.isError && (
        <p role="alert" className="v2-alert">
          Não foi possível consultar as locações. Use Atualizar para tentar
          novamente.
        </p>
      )}
      <div className="v2-metrics">
        {metrics.map(({ id, label, value, icon: Icon, tone }) => (
          <button
            key={id}
            type="button"
            data-tone={tone}
            className="v2-metric"
            aria-pressed={filter === id}
            disabled={!query.isSuccess}
            onClick={() => setFilter((f) => (f === id ? 'all' : id))}
          >
            <span className="v2-metric-icon">
              <Icon size={21} />
            </span>
            <small>{label}</small>
            <strong>{query.isSuccess ? value : '—'}</strong>
            <span className="v2-metric-hint">Filtrar registros</span>
          </button>
        ))}
      </div>
      <section className="v2-panel">
        <div className="v2-panel-head">
          <div>
            <h2>Locações recentes</h2>
            <p>
              {query.isSuccess
                ? `${visible.length} registros nesta consulta`
                : 'Consulta operacional'}
            </p>
          </div>
          <Link className="v2-btn v2-btn-secondary" to="/locacoes">
            Ver todas <ArrowRight size={16} />
          </Link>
        </div>
        <div className="v2-tabs" aria-label="Filtrar locações">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'reserved', label: 'Reservadas' },
              { id: 'out', label: 'Entregues' },
              { id: 'late', label: 'Em atraso' },
              { id: 'balance', label: 'Com saldo' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={filter === t.id}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {query.isPending ? (
          <p role="status" className="v2-empty">
            Carregando locações…
          </p>
        ) : query.isSuccess && visible.length === 0 ? (
          <p className="v2-empty">
            {rows.length === 0
              ? 'Nenhuma locação registrada.'
              : 'Nenhuma locação neste filtro.'}
          </p>
        ) : (
          query.isSuccess && (
            <div className="v2-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Cliente / contrato</th>
                    <th>Equipamento</th>
                    <th>Devolução prevista</th>
                    <th>Situação</th>
                    <th>A receber</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.customer_name}</strong>
                        <small>#{r.number}</small>
                      </td>
                      <td>
                        {r.equipment_name}
                        <small>{r.equipment_code}</small>
                      </td>
                      <td>{displayDate(r.ends_at, company.time_zone)}</td>
                      <td>
                        <span className={`status-badge status-${r.state}`}>
                          {stateLabels[r.state]}
                        </span>
                        {late(r) && (
                          <small className="overdue">Em atraso</small>
                        )}
                      </td>
                      <td className="money-cell">{displayMoney(r.balance)}</td>
                      <td>
                        <button
                          type="button"
                          className="v2-btn v2-btn-secondary"
                          aria-label={`Abrir locação ${r.number}`}
                          onClick={() => setSelected(r.id)}
                        >
                          Abrir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>
    </section>
  );
}
