import { textField } from '../operations/form-values';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Link } from 'react-router';
import { supabase } from '../../infrastructure/supabase/browser';
import { useOperationalCompany } from '../company/operations-context';
import { OperationForm } from '../operations/operation-form';
import { inputMoney, localInput } from './model';
const optionsSchema = z.array(
  z.object({ id: z.uuid(), name: z.string(), code: z.string().optional() }),
);
export function CreateRental({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (id: string) => void;
}) {
  const company = useOperationalCompany();
  const [initialTime] = useState(Date.now);
  const [customerSearch, setCustomerSearch] = useState('');
  const [equipmentSearch, setEquipmentSearch] = useState('');
  const [customer, setCustomer] = useState('');
  const [equipment, setEquipment] = useState('');
  const query = useQuery({
    queryKey: [
      'operations',
      company.id,
      'rental-options',
      customerSearch,
      equipmentSearch,
    ],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const escape = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
      const [c, e] = await Promise.all([
        supabase
          .from('customers')
          .select('id,name')
          .eq('company_id', company.id)
          .eq('active', true)
          .ilike('name', escape(customerSearch))
          .order('name')
          .limit(100),
        supabase
          .from('equipment')
          .select('id,name,code')
          .eq('company_id', company.id)
          .eq('active', true)
          .ilike('name', escape(equipmentSearch))
          .order('name')
          .limit(100),
      ]);
      if (c.error || e.error) throw Error();
      return {
        customers: optionsSchema.parse(c.data),
        equipment: optionsSchema.parse(e.data),
      };
    },
  });
  return (
    <OperationForm
      action="rental.create"
      onCancel={onCancel}
      onSuccess={onCreated}
      submitLabel="Confirmar locação"
      buildPayload={(form) => {
        const starts = textField(form, 'starts_at'),
          ends = textField(form, 'ends_at');
        if (ends <= starts)
          throw Error('O fim do período deve ser posterior ao início.');
        if (!customer || !equipment)
          throw Error('Selecione um cliente e um equipamento.');
        return {
          customer_id: customer,
          equipment_id: equipment,
          starts_at: starts,
          ends_at: ends,
          total: inputMoney(textField(form, 'total')),
          notes: textField(form, 'notes'),
        };
      }}
    >
      <h2>Nova locação</h2>
      <p>
        Um equipamento por locação. Valor total combinado para o período; sem
        cálculo automático de diárias ou multas.
      </p>
      <div className="form-grid">
        <div>
          <label htmlFor="customer-filter">Filtrar clientes</label>
          <input
            id="customer-filter"
            value={customerSearch}
            maxLength={120}
            onChange={(e) => {
              setCustomerSearch(e.target.value);
              setCustomer('');
            }}
          />
          <label htmlFor="rental-customer">Cliente</label>
          <select
            id="rental-customer"
            required
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
          >
            <option value="">Selecione</option>
            {query.data?.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Link to="/clientes">Cadastrar cliente</Link>
        </div>
        <div>
          <label htmlFor="equipment-filter">Filtrar equipamentos</label>
          <input
            id="equipment-filter"
            value={equipmentSearch}
            maxLength={120}
            onChange={(e) => {
              setEquipmentSearch(e.target.value);
              setEquipment('');
            }}
          />
          <label htmlFor="rental-equipment">Equipamento</label>
          <select
            id="rental-equipment"
            required
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
          >
            <option value="">Selecione</option>
            {query.data?.equipment.map((e) => (
              <option key={e.id} value={e.id}>
                {e.code} — {e.name}
              </option>
            ))}
          </select>
          <Link to="/equipamentos">Cadastrar equipamento</Link>
        </div>
      </div>
      {query.isPending && <p role="status">Carregando opções…</p>}
      {query.isError && (
        <p role="alert">Não foi possível carregar clientes e equipamentos.</p>
      )}
      <p className="muted">
        Até 100 resultados por busca. Horários da empresa: {company.time_zone}.
      </p>
      <div className="form-grid">
        <div>
          <label htmlFor="rental-start">Início previsto</label>
          <input
            id="rental-start"
            name="starts_at"
            type="datetime-local"
            required
            defaultValue={localInput(new Date(initialTime), company.time_zone)}
          />
        </div>
        <div>
          <label htmlFor="rental-end">Devolução prevista</label>
          <input
            id="rental-end"
            name="ends_at"
            type="datetime-local"
            required
            defaultValue={localInput(
              new Date(initialTime + 86400000),
              company.time_zone,
            )}
          />
        </div>
      </div>
      <label htmlFor="rental-total">Valor total (R$)</label>
      <input
        id="rental-total"
        name="total"
        inputMode="decimal"
        placeholder="0,00"
        required
        maxLength={17}
      />
      <label htmlFor="rental-notes">Observações</label>
      <textarea id="rental-notes" name="notes" maxLength={1000} />
    </OperationForm>
  );
}
