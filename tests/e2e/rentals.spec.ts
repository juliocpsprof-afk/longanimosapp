import { test, expect, type Page } from '@playwright/test';
const ids = {
  user: '20000000-0000-4000-8000-000000000001',
  company: '20000000-0000-4000-8000-000000000002',
  customer: '20000000-0000-4000-8000-000000000003',
  equipment: '20000000-0000-4000-8000-000000000004',
  rental: '20000000-0000-4000-8000-000000000005',
};
async function mockWorkflow(page: Page, admin = false) {
  const user = {
    id: ids.user,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'fixture@example.test',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
  };
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aal: 'aal1', exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) })}.Zml4dHVyZQ`;
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      json: { access_token: token, refresh_token: 'fixture-only' },
    }),
  );
  await page.route('**/auth/v1/user', (route) => route.fulfill({ json: user }));
  const customers: Record<string, unknown>[] = [];
  const equipment: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const payments: Record<string, unknown>[] = [];
  const actions: string[] = [];
  let rental: Record<string, unknown> | null = null;
  await page.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith('/companies'))
      return route.fulfill({
        json: [
          {
            id: ids.company,
            name: 'Empresa de teste',
            time_zone: 'America/Bahia',
            currency: 'BRL',
          },
        ],
      });
    if (path.endsWith('/memberships'))
      return route.fulfill({
        json:
          url.searchParams.get('role') && !admin
            ? []
            : [
                {
                  company_id: ids.company,
                  role: admin ? 'administrator' : 'service_sales',
                  companies: { name: 'Empresa de teste' },
                },
              ],
      });
    if (path.endsWith('/customers')) return route.fulfill({ json: customers });
    if (path.endsWith('/equipment')) return route.fulfill({ json: equipment });
    if (path.endsWith('/rpc/list_rentals'))
      return route.fulfill({ json: rental ? [rental] : [] });
    if (path.endsWith('/rpc/rental_detail'))
      return route.fulfill({
        json: rental ? { ...rental, events, payments } : null,
      });
    if (path.endsWith('/rpc/execute_rental_operation')) {
      const body = route.request().postDataJSON() as {
        p_action: string;
        p_request: string;
        p_company: string;
        p_data: Record<string, string>;
      };
      expect(body.p_company).toBe(ids.company);
      expect(body.p_request).toMatch(/^[\da-f-]{36}$/);
      const data = body.p_data;
      actions.push(body.p_action);
      let id = ids.rental;
      if (body.p_action === 'customer.create') {
        id = ids.customer;
        customers.push({ id, ...data, active: true });
      } else if (body.p_action === 'equipment.create') {
        id = ids.equipment;
        equipment.push({ id, ...data, active: true });
      } else if (body.p_action === 'rental.create') {
        expect(data.total).toBe('100.10');
        expect(data.customer_id).toBe(ids.customer);
        expect(data.equipment_id).toBe(ids.equipment);
        rental = {
          id,
          number: '1',
          customer_name: customers[0]?.name,
          equipment_name: equipment[0]?.name,
          equipment_code: equipment[0]?.code,
          starts_at: `${data.starts_at}:00-03:00`,
          ends_at: `${data.ends_at}:00-03:00`,
          state: 'reserved',
          total: '100.10',
          received: '0.00',
          balance: '100.10',
          notes: data.notes ?? '',
          delivered_at: null,
          returned_at: null,
        };
      } else if (body.p_action === 'rental.deliver' && rental) {
        rental.state = 'out';
        rental.delivered_at = new Date().toISOString();
      } else if (body.p_action === 'rental.return' && rental) {
        rental.state = 'returned';
        rental.returned_at = new Date().toISOString();
      } else if (body.p_action === 'payment.receive' && rental) {
        expect(data.amount).toBe(payments.length === 0 ? '40.05' : '60.05');
        payments.push({
          id: `20000000-0000-4000-8000-00000000001${payments.length}`,
          amount: data.amount,
          method: data.method,
          actor_name: 'atendente.teste',
          reverses_id: null,
          reason: '',
          created_at: new Date().toISOString(),
        });
        rental.received = payments.length === 1 ? '40.05' : '100.10';
        rental.balance = payments.length === 1 ? '60.05' : '0.00';
      }
      if (
        rental &&
        body.p_action !== 'customer.create' &&
        body.p_action !== 'equipment.create'
      )
        events.push({
          id: `20000000-0000-4000-8000-00000000002${events.length}`,
          actor_name: 'atendente.teste',
          action: body.p_action,
          notes: data.notes ?? '',
          created_at: new Date().toISOString(),
        });
      return route.fulfill({ json: { id } });
    }
    return route.fulfill({
      status: 404,
      json: { message: 'Unexpected mock endpoint' },
    });
  });
  return actions;
}
test('atendimento cadastra, loca, entrega, recebe e devolve com histórico', async ({
  page,
}, testInfo) => {
  const actions = await mockWorkflow(page);
  await page.goto('/');
  await page.getByLabel('Usuário', { exact: true }).fill('atendente.teste');
  await page.getByLabel('Senha', { exact: true }).fill('test-password-only');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Central de operações', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Nenhuma locação registrada.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Início', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await page
    .getByRole('link', { name: 'Consultar locações', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Locações', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Clientes', exact: true }).click();
  await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
  await page
    .getByLabel('Nome do cliente', { exact: true })
    .fill('Cliente de teste');
  await page.getByLabel('Telefone', { exact: true }).fill('71999999999');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'Cliente de teste', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Equipamentos', exact: true }).click();
  await page
    .getByRole('button', { name: 'Novo equipamento', exact: true })
    .click();
  await page
    .getByLabel('Nome do equipamento', { exact: true })
    .fill('Betoneira de teste');
  await page
    .getByLabel('Código do patrimônio', { exact: true })
    .fill('BET-001');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'BET-001', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Locações', exact: true }).click();
  await page.getByRole('button', { name: 'Nova locação', exact: true }).click();
  await page.getByLabel('Cliente', { exact: true }).selectOption(ids.customer);
  await page
    .getByLabel('Equipamento', { exact: true })
    .selectOption(ids.equipment);
  await page.getByLabel('Valor total (R$)', { exact: true }).fill('100,10');
  await page
    .getByRole('button', { name: 'Confirmar locação', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Locação #1', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cancelar locação', exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Registrar entrega', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirmar entrega', exact: true })
    .click();
  await expect(
    page.getByRole('definition').filter({ hasText: /^Entregue$/ }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Registrar recebimento', exact: true })
    .click();
  await page.getByLabel('Valor recebido (R$)', { exact: true }).fill('40,05');
  await page
    .getByRole('button', { name: 'Confirmar recebimento', exact: true })
    .click();
  const balance = page
    .locator('dl > div')
    .filter({ has: page.getByText('Saldo a receber', { exact: true }) });
  await expect(balance).toContainText('60,05');
  await page
    .getByRole('button', { name: 'Registrar devolução', exact: true })
    .click();
  await page
    .getByLabel('Observações da operação', { exact: true })
    .fill('Equipamento conferido');
  await page
    .getByRole('button', { name: 'Confirmar devolução', exact: true })
    .click();
  await expect(
    page.getByRole('definition').filter({ hasText: /^Devolvida$/ }),
  ).toBeVisible();
  await expect(balance).toContainText('60,05');
  await page
    .getByRole('button', { name: 'Registrar recebimento', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirmar recebimento', exact: true })
    .click();
  await expect(balance).toContainText('0,00');
  await expect(
    page.getByRole('button', { name: 'Estornar', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Equipamento conferido', { exact: true }),
  ).toBeVisible();
  expect(actions).toEqual([
    'customer.create',
    'equipment.create',
    'rental.create',
    'rental.deliver',
    'payment.receive',
    'rental.return',
    'payment.receive',
  ]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('rental-workflow.png'),
    fullPage: true,
  });
});

test('V2: cadastro ampliado e edição com API simulada', async ({ page }) => {
  await mockWorkflow(page);
  const records: Record<string, unknown>[] = [];
  await page.route('**/rest/v1/rpc/customer_v2_available', (route) =>
    route.fulfill({ json: true }),
  );
  await page.route('**/rest/v1/customers*', (route) =>
    route.fulfill({ json: records }),
  );
  await page.route('**/rest/v1/rpc/save_customer_v2', async (route) => {
    const body = route.request().postDataJSON() as {
      p_customer: string | null;
      p_data: Record<string, unknown>;
    };
    expect(body.p_data.document).toBe('12345678901');
    expect(body.p_data.city).toBe('Salvador');
    if (body.p_customer) {
      expect(body.p_customer).toBe(ids.customer);
      expect(body.p_data.profile_revision).toBe(1);
      records[0] = { ...records[0], ...body.p_data, profile_revision: 2 };
    } else {
      records.push({
        ...body.p_data,
        id: ids.customer,
        active: true,
        profile_revision: 1,
      });
    }
    await route.fulfill({ json: { id: ids.customer } });
  });
  await page.goto('/clientes');
  await page.getByLabel('Usuário', { exact: true }).fill('atendente.teste');
  await page.getByLabel('Senha', { exact: true }).fill('test-password-only');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
  await page.getByLabel('Tipo de pessoa').selectOption('PF');
  await page
    .getByLabel('Nome do cliente', { exact: true })
    .fill('Cliente V2 teste');
  await page.getByLabel('CPF', { exact: true }).fill('123.456.789-01');
  await page.getByLabel('Cidade', { exact: true }).fill('Salvador');
  await page.getByLabel('UF', { exact: true }).selectOption('BA');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'Cliente V2 teste', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Ver cliente Cliente V2 teste', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Editar cadastro', exact: true })
    .click();
  await page
    .getByLabel('Nome do cliente', { exact: true })
    .fill('Cliente V2 editado');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'Cliente V2 editado', exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
