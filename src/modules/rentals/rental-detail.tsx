import { textField } from '../operations/form-values';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOperationalCompany } from '../company/operations-context';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { parseBrl, formatBrl } from '../../shared/lib/money';
import { OperationForm } from '../operations/operation-form';
import {
  detailSchema,
  displayDate,
  displayMoney,
  stateLabels,
  methodLabels,
  eventLabels,
  inputMoney,
  type RentalDetail,
} from './model';
type Action = {
  kind:
    | 'rental.deliver'
    | 'rental.return'
    | 'rental.cancel'
    | 'payment.receive'
    | 'payment.reverse';
  paymentId?: string;
};
export function RentalDetailPanel({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const company = useOperationalCompany();
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState('');
  const query = useQuery({
    queryKey: ['operations', company.id, 'rental-detail', id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const { data, error } = await supabase.rpc('rental_detail', {
        p_company: company.id,
        p_rental: id,
      });
      if (error) throw error;
      return detailSchema.parse(data);
    },
  });
  if (query.isPending) return <p role="status">Carregando locação…</p>;
  if (query.isError)
    return (
      <>
        <p role="alert">Locação indisponível ou sem permissão de acesso.</p>
        <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
        <Button variant="ghost" onClick={onClose}>
          Voltar
        </Button>
      </>
    );
  const rental = query.data;
  const balance =
    rental.state === 'cancelled'
      ? 0n
      : parseBrl(rental.total) - parseBrl(rental.received);
  const begin = (next: Action) => {
    setAction(next);
    setNotice('');
  };
  return (
    <section className="rental-detail">
      <div className="page-heading">
        <h2>Locação #{rental.number}</h2>
        <Button variant="ghost" onClick={onClose}>
          Voltar à lista
        </Button>
      </div>
      <dl>
        <div>
          <dt>Cliente</dt>
          <dd>{rental.customer_name}</dd>
        </div>
        <div>
          <dt>Equipamento</dt>
          <dd>
            {rental.equipment_code} — {rental.equipment_name}
          </dd>
        </div>
        <div>
          <dt>Situação</dt>
          <dd>{stateLabels[rental.state]}</dd>
        </div>
        <div>
          <dt>Período previsto</dt>
          <dd>
            {displayDate(rental.starts_at, company.time_zone)} a{' '}
            {displayDate(rental.ends_at, company.time_zone)}
          </dd>
        </div>
        <div>
          <dt>Valor combinado</dt>
          <dd>{displayMoney(rental.total)}</dd>
        </div>
        <div>
          <dt>Recebido líquido</dt>
          <dd>{displayMoney(rental.received)}</dd>
        </div>
        <div>
          <dt>Saldo a receber</dt>
          <dd>{formatBrl(balance)}</dd>
        </div>
        {rental.delivered_at && (
          <div>
            <dt>Entregue em</dt>
            <dd>{displayDate(rental.delivered_at, company.time_zone)}</dd>
          </div>
        )}
        {rental.returned_at && (
          <div>
            <dt>Devolvido em</dt>
            <dd>{displayDate(rental.returned_at, company.time_zone)}</dd>
          </div>
        )}
      </dl>
      {rental.notes && <p className="record-notes">{rental.notes}</p>}
      <div className="section-actions">
        {rental.state === 'reserved' && (
          <Button onClick={() => begin({ kind: 'rental.deliver' })}>
            Registrar entrega
          </Button>
        )}
        {rental.state === 'out' && (
          <Button onClick={() => begin({ kind: 'rental.return' })}>
            Registrar devolução
          </Button>
        )}
        {rental.state !== 'cancelled' && balance > 0n && (
          <Button onClick={() => begin({ kind: 'payment.receive' })}>
            Registrar recebimento
          </Button>
        )}
        {company.isAdmin && rental.state === 'reserved' && (
          <Button
            variant="ghost"
            onClick={() => begin({ kind: 'rental.cancel' })}
          >
            Cancelar locação
          </Button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {action && (
        <RentalAction
          key={`${action.kind}-${action.paymentId ?? ''}`}
          action={action}
          rental={rental}
          onCancel={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            setNotice('Operação registrada no histórico.');
          }}
        />
      )}
      <h3>Recebimentos e estornos</h3>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Valor</th>
              <th scope="col">Forma</th>
              <th scope="col">Responsável</th>
              <th scope="col">Detalhes</th>
              {company.isAdmin && <th scope="col">Ação</th>}
            </tr>
          </thead>
          <tbody>
            {rental.payments.map((p) => (
              <tr key={p.id}>
                <td>{displayDate(p.created_at, company.time_zone)}</td>
                <td>{displayMoney(p.amount)}</td>
                <td>{methodLabels[p.method]}</td>
                <td>{p.actor_name}</td>
                <td>
                  {p.reverses_id
                    ? `Estorno: ${p.reason}`
                    : rental.payments.some(
                          (reversal) => reversal.reverses_id === p.id,
                        )
                      ? 'Estornado'
                      : 'Recebimento'}
                </td>
                {company.isAdmin && (
                  <td>
                    {!p.reverses_id &&
                      !rental.payments.some(
                        (reversal) => reversal.reverses_id === p.id,
                      ) && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            begin({ kind: 'payment.reverse', paymentId: p.id })
                          }
                        >
                          Estornar
                        </Button>
                      )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {rental.payments.length === 0 && (
          <p className="empty-state">Nenhum recebimento registrado.</p>
        )}
      </div>
      <h3>Histórico de ações</h3>
      <ol className="audit-list">
        {rental.events.map((event) => (
          <li key={event.id}>
            <strong>{eventLabels[event.action] ?? event.action}</strong>
            <span>
              {event.actor_name} ·{' '}
              {displayDate(event.created_at, company.time_zone)}
            </span>
            {event.notes && <p>{event.notes}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
function RentalAction({
  action,
  rental,
  onCancel,
  onSaved,
}: {
  action: Action;
  rental: RentalDetail;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const isMoney = action.kind === 'payment.receive';
  const reasonRequired =
    action.kind === 'rental.cancel' || action.kind === 'payment.reverse';
  const titles = {
    'rental.deliver': 'Confirmar entrega',
    'rental.return': 'Confirmar devolução',
    'rental.cancel': 'Confirmar cancelamento',
    'payment.receive': 'Confirmar recebimento',
    'payment.reverse': 'Confirmar estorno',
  };
  const balance = parseBrl(rental.total) - parseBrl(rental.received);
  const inputDefault = `${balance / 100n},${(balance % 100n).toString().padStart(2, '0')}`;
  return (
    <OperationForm
      action={action.kind}
      submitLabel={titles[action.kind]}
      onCancel={onCancel}
      onSuccess={onSaved}
      buildPayload={(form) => ({
        rental_id: rental.id,
        ...(action.paymentId ? { payment_id: action.paymentId } : {}),
        ...(isMoney
          ? {
              amount: inputMoney(textField(form, 'amount')),
              method: textField(form, 'method'),
            }
          : {}),
        notes: textField(form, 'notes'),
      })}
    >
      <h3>{titles[action.kind]}</h3>
      {isMoney ? (
        <>
          <label htmlFor="payment-amount">Valor recebido (R$)</label>
          <input
            id="payment-amount"
            name="amount"
            inputMode="decimal"
            required
            maxLength={17}
            defaultValue={inputDefault}
          />
          <label htmlFor="payment-method">Forma de pagamento</label>
          <select id="payment-method" name="method" required>
            {Object.entries(methodLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </>
      ) : (
        <p>
          {action.kind === 'rental.deliver'
            ? 'Confirme somente após entregar o equipamento ao cliente.'
            : action.kind === 'rental.return'
              ? 'Confirme após receber e conferir o equipamento. A devolução libera o patrimônio e não quita o saldo financeiro.'
              : action.kind === 'payment.reverse'
                ? 'O estorno cria um movimento inverso e preserva o recebimento original.'
                : 'O cancelamento libera a reserva e preserva o histórico.'}
        </p>
      )}
      <label htmlFor="action-notes">
        {reasonRequired ? 'Justificativa' : 'Observações da operação'}
      </label>
      <textarea
        id="action-notes"
        name="notes"
        required={reasonRequired}
        minLength={reasonRequired ? 5 : undefined}
        maxLength={action.kind === 'payment.reverse' ? 500 : 1000}
      />
    </OperationForm>
  );
}
