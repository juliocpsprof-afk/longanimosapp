import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Search,
  UserRound,
} from 'lucide-react';
import { z } from 'zod';
import { supabase } from '../infrastructure/supabase/browser';
import { useOperationalCompany } from '../modules/company/operations-context';
import { operate, operationError } from '../modules/operations/client';
const extra = [
  'trade_name',
  'registration',
  'email',
  'whatsapp',
  'contact_name',
  'postal_code',
  'street',
  'address_number',
  'complement',
  'district',
  'city',
  'uf',
  'worksite',
] as const;
const schema = z.object({
  id: z.uuid(),
  name: z.string(),
  phone: z.string(),
  notes: z.string().optional(),
  active: z.boolean(),
  person_type: z.enum(['PF', 'PJ']).nullable().optional(),
  document: z.string().nullable().optional(),
  profile_revision: z.number().optional(),
  trade_name: z.string().optional(),
  registration: z.string().optional(),
  email: z.string().optional(),
  whatsapp: z.string().optional(),
  contact_name: z.string().optional(),
  postal_code: z.string().optional(),
  street: z.string().optional(),
  address_number: z.string().optional(),
  complement: z.string().optional(),
  district: z.string().optional(),
  city: z.string().optional(),
  uf: z.string().optional(),
  worksite: z.string().optional(),
});
type Customer = z.infer<typeof schema>;
const ufs = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];
function documentValue(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function displayDocument(value?: string | null) {
  if (!value) return '—';
  return value.length === 11
    ? value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
    : value.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');
}
function errorMessage(e: unknown) {
  if (
    typeof e === 'object' &&
    e !== null &&
    'message' in e &&
    e.message === 'Customer changed'
  )
    return 'Este cadastro foi atualizado por outra pessoa. Feche e abra o registro novamente.';
  if (typeof e === 'object' && e !== null && 'code' in e && e.code === '23505')
    return 'Já existe um cliente com esse documento nesta empresa.';
  return operationError(e);
}
function Field({
  name,
  label,
  value = '',
  max = 120,
  type = 'text',
  required = false,
}: {
  name: string;
  label: string;
  value?: string | undefined;
  max?: number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="v2-field" htmlFor={`customer-${name}`}>
      <span>
        {label}
        {required && <span className="v2-required"> *</span>}
      </span>
      <input
        id={`customer-${name}`}
        name={name}
        aria-label={label}
        defaultValue={value}
        type={type}
        maxLength={max}
        minLength={required ? 2 : undefined}
        required={required}
      />
    </label>
  );
}
function CustomerEditor({
  customer,
  enhanced,
  onClose,
  onSaved,
}: {
  customer?: Customer | undefined;
  enhanced: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const company = useOperationalCompany();
  const cache = useQueryClient();
  const [kind, setKind] = useState(customer?.person_type ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const request = useRef(crypto.randomUUID());
  const pending = useRef<Record<string, unknown> | null>(null);
  const submitting = useRef(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    let payload: Record<string, unknown> = {
      name: get('name'),
      phone: get('phone'),
      notes: get('notes'),
    };
    if (enhanced) {
      const doc = documentValue(get('document'));
      const cep = get('postal_code').replace(/\D/g, '');
      if (
        doc &&
        (!kind ||
          (kind === 'PF'
            ? !/^\d{11}$/.test(doc)
            : !/^[A-Z0-9]{12}\d{2}$/.test(doc)))
      ) {
        setError('Informe o tipo de pessoa e um CPF/CNPJ com formato válido.');
        return;
      }
      if (cep && cep.length !== 8) {
        setError('Informe um CEP com 8 dígitos.');
        return;
      }
      payload = {
        ...payload,
        ...Object.fromEntries(extra.map((key) => [key, get(key)])),
        person_type: kind,
        document: doc,
        postal_code: cep,
        profile_revision: customer?.profile_revision ?? 0,
      };
    }
    if (uncertain && pending.current) payload = pending.current;
    pending.current = payload;
    submitting.current = true;
    setBusy(true);
    try {
      if (enhanced) {
        if (!supabase) throw Error();
        const { data, error } = await supabase.rpc('save_customer_v2', {
          p_company: company.id,
          p_request: request.current,
          p_customer: customer?.id ?? null,
          p_data: payload,
        });
        if (error) throw error;
        z.object({ id: z.uuid() }).parse(data);
      } else
        await operate(company.id, request.current, 'customer.create', payload);
      await cache.invalidateQueries({ queryKey: ['operations'] });
      onSaved();
    } catch (e) {
      const code =
        typeof e === 'object' && e !== null && 'code' in e
          ? String(e.code)
          : '';
      setUncertain(!code || code.startsWith('PGRST'));
      setError(errorMessage(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="v2-page">
      <div className="v2-page-heading">
        <div>
          <button
            className="v2-back"
            type="button"
            disabled={busy || uncertain}
            onClick={onClose}
          >
            <ArrowLeft size={17} /> Voltar aos clientes
          </button>
          <h1>{customer ? 'Editar cliente' : 'Cadastrar cliente'}</h1>
          <p>
            {customer
              ? 'Atualize os dados do cadastro.'
              : 'Preencha as informações para iniciar o relacionamento comercial.'}
          </p>
        </div>
      </div>
      {!enhanced && (
        <p className="v2-notice">
          Cadastro básico disponível. CPF/CNPJ, endereço, contatos adicionais e
          edição serão habilitados após a migration de clientes V2 ser validada
          e aplicada ao banco.
        </p>
      )}
      <form className="v2-editor" onSubmit={(e) => void save(e)}>
        <fieldset disabled={busy || uncertain}>
          <section className="v2-panel v2-form-section">
            <div className="v2-section-title">
              <span>01</span>
              <div>
                <h2>Identificação</h2>
                <p>Dados principais do cliente</p>
              </div>
            </div>
            <div className="v2-fields">
              {enhanced && (
                <label className="v2-field">
                  <span>Tipo de pessoa</span>
                  <select
                    aria-label="Tipo de pessoa"
                    name="person_type"
                    value={kind}
                    onChange={(e) =>
                      setKind(e.target.value as '' | 'PF' | 'PJ')
                    }
                  >
                    <option value="">Não informado</option>
                    <option value="PF">Pessoa física</option>
                    <option value="PJ">Pessoa jurídica</option>
                  </select>
                </label>
              )}
              <Field
                name="name"
                label={kind === 'PJ' ? 'Razão social' : 'Nome do cliente'}
                value={customer?.name}
                required
              />
              {enhanced && (
                <>
                  <Field
                    name="document"
                    label={
                      kind === 'PF'
                        ? 'CPF'
                        : kind === 'PJ'
                          ? 'CNPJ'
                          : 'CPF/CNPJ'
                    }
                    value={customer?.document ?? ''}
                    max={22}
                  />
                  <Field
                    name="trade_name"
                    label="Nome fantasia"
                    value={customer?.trade_name}
                  />
                  <Field
                    name="registration"
                    label={
                      kind === 'PJ' ? 'Inscrição estadual' : 'RG / inscrição'
                    }
                    value={customer?.registration}
                    max={40}
                  />
                </>
              )}
            </div>
          </section>
          <section className="v2-panel v2-form-section">
            <div className="v2-section-title">
              <span>02</span>
              <div>
                <h2>Contato</h2>
                <p>Meios de comunicação</p>
              </div>
            </div>
            <div className="v2-fields">
              <Field
                name="phone"
                label="Telefone"
                type="tel"
                max={40}
                value={customer?.phone}
              />
              {enhanced && (
                <>
                  <Field
                    name="whatsapp"
                    label="WhatsApp"
                    type="tel"
                    max={40}
                    value={customer?.whatsapp}
                  />
                  <Field
                    name="email"
                    label="E-mail"
                    type="email"
                    max={254}
                    value={customer?.email}
                  />
                  <Field
                    name="contact_name"
                    label="Contato principal"
                    value={customer?.contact_name}
                  />
                </>
              )}
            </div>
          </section>
          {enhanced && (
            <section className="v2-panel v2-form-section">
              <div className="v2-section-title">
                <span>03</span>
                <div>
                  <h2>Endereço e local de atendimento</h2>
                  <p>Dados para entrega e retirada</p>
                </div>
              </div>
              <div className="v2-fields">
                <Field
                  name="postal_code"
                  label="CEP"
                  max={9}
                  value={customer?.postal_code}
                />
                <Field
                  name="street"
                  label="Logradouro"
                  max={160}
                  value={customer?.street}
                />
                <Field
                  name="address_number"
                  label="Número"
                  max={30}
                  value={customer?.address_number}
                />
                <Field
                  name="complement"
                  label="Complemento"
                  max={100}
                  value={customer?.complement}
                />
                <Field
                  name="district"
                  label="Bairro"
                  max={100}
                  value={customer?.district}
                />
                <Field
                  name="city"
                  label="Cidade"
                  max={100}
                  value={customer?.city}
                />
                <label className="v2-field">
                  <span>UF</span>
                  <select
                    aria-label="UF"
                    name="uf"
                    defaultValue={customer?.uf ?? ''}
                  >
                    <option value="">Selecione</option>
                    {ufs.map((uf) => (
                      <option key={uf}>{uf}</option>
                    ))}
                  </select>
                </label>
                <Field
                  name="worksite"
                  label="Endereço da obra (referência)"
                  max={300}
                  value={customer?.worksite}
                />
              </div>
            </section>
          )}
          <section className="v2-panel v2-form-section">
            <div className="v2-section-title">
              <span>{enhanced ? '04' : '03'}</span>
              <div>
                <h2>Observações</h2>
                <p>Informações relevantes ao atendimento</p>
              </div>
            </div>
            <label className="v2-field">
              <span>Observações</span>
              <textarea
                name="notes"
                defaultValue={customer?.notes ?? ''}
                maxLength={1000}
                rows={3}
              />
            </label>
          </section>
        </fieldset>
        {error && (
          <p role="alert" className="v2-alert">
            {error}
          </p>
        )}
        {uncertain && (
          <p className="v2-notice">
            Não foi possível confirmar o resultado. Tente novamente para repetir
            a mesma solicitação sem duplicar o registro.
          </p>
        )}
        <div className="v2-form-footer">
          <span>* Campo obrigatório</span>
          <button
            type="button"
            className="v2-btn v2-btn-secondary"
            disabled={busy || uncertain}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="v2-btn v2-btn-primary"
            disabled={busy}
          >
            {busy ? 'Salvando…' : uncertain ? 'Tentar novamente' : 'Salvar'}
          </button>
        </div>
      </form>
    </section>
  );
}
export function V2Customers() {
  const company = useOperationalCompany();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [field, setField] = useState<'name' | 'phone' | 'document'>('name');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<Customer | null>(null);
  const [edit, setEdit] = useState<Customer | null>(null);
  const [notice, setNotice] = useState('');
  const capability = useQuery({
    queryKey: ['customer-v2-capability', company.id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const { data, error, status } = await supabase.rpc(
        'customer_v2_available',
      );
      if (error) {
        if (
          status === 404 ||
          error.code === 'PGRST202' ||
          error.code === '42883'
        )
          return false;
        throw error;
      }
      return data === true;
    },
  });
  const enhanced = capability.data === true;
  const query = useQuery({
    queryKey: [
      'operations',
      company.id,
      'v2-customers',
      enhanced,
      field,
      search,
      status,
      page,
    ],
    enabled: capability.isSuccess,
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error();
      const columns =
        'id,name,phone,notes,active' +
        (enhanced
          ? ',person_type,document,profile_revision,' + extra.join(',')
          : '');
      let q = supabase
        .from('customers')
        .select(columns)
        .eq('company_id', company.id)
        .order('name')
        .order('id')
        .range(page * 50, page * 50 + 49);
      if (status !== 'all') q = q.eq('active', status === 'active');
      const term = field === 'document' ? documentValue(search) : search.trim();
      if (term) q = q.ilike(field, `%${term.replace(/[\\%_]/g, '\\$&')}%`);
      const { data, error } = await q;
      if (error) throw error;
      return schema.array().parse(data);
    },
  });
  const close = () => {
    setParams({}, { replace: true });
    setEdit(null);
  };
  const saved = () => {
    close();
    setNotice('Cadastro salvo.');
    setView(null);
  };
  if (capability.isPending)
    return <p role="status">Carregando cadastro de clientes…</p>;
  if (capability.isError)
    return (
      <div className="v2-panel">
        <p role="alert">
          Não foi possível verificar a configuração do cadastro.
        </p>
        <button
          className="v2-btn v2-btn-secondary"
          onClick={() => void capability.refetch()}
        >
          Tentar novamente
        </button>
      </div>
    );
  if (params.get('novo') === '1' || edit)
    return (
      <CustomerEditor
        key={edit?.id ?? 'new'}
        customer={edit ?? undefined}
        enhanced={enhanced}
        onClose={close}
        onSaved={saved}
      />
    );
  if (view)
    return (
      <section className="v2-page">
        <div className="v2-page-heading">
          <div>
            <button className="v2-back" onClick={() => setView(null)}>
              <ArrowLeft size={17} /> Voltar aos clientes
            </button>
            <h1>{view.name}</h1>
            <p>{view.active ? 'Cliente ativo' : 'Cliente inativo'}</p>
          </div>
          {enhanced && (
            <button
              className="v2-btn v2-btn-primary"
              onClick={() => setEdit(view)}
            >
              <Pencil size={17} />
              Editar cadastro
            </button>
          )}
        </div>
        <section className="v2-panel v2-form-section">
          <h2>Dados do cliente</h2>
          <dl className="v2-details">
            {[
              ['Nome', view.name],
              ['Telefone', view.phone],
              ...(enhanced
                ? [
                    ['Tipo', view.person_type],
                    ['Documento', displayDocument(view.document)],
                    ['Nome fantasia', view.trade_name],
                    ['RG / inscrição', view.registration],
                    ['WhatsApp', view.whatsapp],
                    ['E-mail', view.email],
                    ['Contato', view.contact_name],
                    [
                      'Endereço',
                      [
                        view.street,
                        view.address_number,
                        view.complement,
                        view.district,
                        view.city,
                        view.uf,
                        view.postal_code,
                      ]
                        .filter(Boolean)
                        .join(', '),
                    ],
                    ['Local da obra', view.worksite],
                  ]
                : []),
              ['Observações', view.notes],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>
      </section>
    );
  return (
    <section className="v2-page">
      <div className="v2-page-heading">
        <div>
          <h1>Clientes</h1>
          <p>Gerencie os cadastros e consulte os dados de atendimento.</p>
        </div>
        <button
          type="button"
          className="v2-btn v2-btn-primary"
          onClick={() => {
            setNotice('');
            setParams({ novo: '1' });
          }}
        >
          <Plus size={19} />
          Novo cliente
        </button>
      </div>
      {notice && (
        <p role="status" className="v2-success">
          {notice}
        </p>
      )}
      <section className="v2-panel">
        <div className="v2-panel-head">
          <div>
            <h2>Carteira de clientes</h2>
            <p>
              {query.isSuccess
                ? `${query.data.length} registros nesta página`
                : 'Consulta por empresa'}
            </p>
          </div>
          <UserRound size={24} aria-hidden="true" />
        </div>
        <div className="v2-filterbar">
          <label className="v2-field">
            <span>Buscar por</span>
            <select
              value={field}
              onChange={(e) => {
                setField(e.target.value as typeof field);
                setSearch('');
                setPage(0);
              }}
            >
              <option value="name">Nome</option>
              <option value="phone">Telefone</option>
              {enhanced && <option value="document">CPF/CNPJ</option>}
            </select>
          </label>
          <label className="v2-field v2-search">
            <span>Pesquisa</span>
            <span className="v2-search-input">
              <Search size={18} />
              <input
                type="search"
                value={search}
                maxLength={120}
                placeholder="Digite para pesquisar"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </span>
          </label>
          <label className="v2-field">
            <span>Situação</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="all">Todas</option>
              <option value="active">Ativos</option>
              <option value="inactive">Inativos</option>
            </select>
          </label>
        </div>
        {query.isPending ? (
          <p role="status" className="v2-empty">
            Carregando clientes…
          </p>
        ) : query.isError ? (
          <div className="v2-empty">
            <p role="alert">Não foi possível consultar clientes.</p>
            <button
              className="v2-btn v2-btn-secondary"
              onClick={() => void query.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            <div className="v2-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Cliente</th>
                    {enhanced && <th>CPF/CNPJ</th>}
                    <th>Telefone</th>
                    <th>Situação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      {enhanced && <td>{displayDocument(row.document)}</td>}
                      <td>{row.phone || '—'}</td>
                      <td>
                        <span
                          className={
                            row.active ? 'v2-chip v2-chip-active' : 'v2-chip'
                          }
                        >
                          {row.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="v2-btn v2-btn-secondary"
                          aria-label={`Ver cliente ${row.name}`}
                          onClick={() => setView(row)}
                        >
                          <Eye size={16} />
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {query.data.length === 0 && (
              <div className="v2-empty">
                <UserRound size={30} />
                <strong>Nenhum cliente encontrado</strong>
                <p>Altere os filtros ou cadastre um novo cliente.</p>
              </div>
            )}
            <div className="v2-pagination">
              <button
                type="button"
                className="v2-btn v2-btn-secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={17} />
                Anterior
              </button>
              <span>Página {page + 1}</span>
              <button
                type="button"
                className="v2-btn v2-btn-secondary"
                disabled={query.data.length < 50}
                onClick={() => setPage((p) => p + 1)}
              >
                Próxima
                <ChevronRight size={17} />
              </button>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
