import { expect, test, type Page } from '@playwright/test';
const user = {
  id: '00000000-0000-0000-0000-000000000011',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'fixture@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
  factors: [{ id: 'factor-fixture', factor_type: 'totp', status: 'verified' }],
};
function session(aal: 'aal1' | 'aal2') {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, aal, exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) })}.Zml4dHVyZQ`,
    token_type: 'bearer',
    refresh_token: 'test-fixture-not-real',
    expires_in: 3600,
    user,
  };
}
async function mockAuth(page: Page, aal: 'aal1' | 'aal2' = 'aal1') {
  await page.route('**/rest/v1/memberships*', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({ json: session(aal) }),
  );
  await page.route('**/auth/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/token')) return route.fulfill({ json: session(aal) });
    if (path.endsWith('/user')) return route.fulfill({ json: user });
    if (path.endsWith('/logout')) return route.fulfill({ status: 204 });
    if (path.endsWith('/challenge'))
      return route.fulfill({
        json: { id: 'challenge-fixture', type: 'totp', expires_at: 9999999999 },
      });
    if (path.endsWith('/verify'))
      return route.fulfill({ json: session('aal2') });
    return route.abort();
  });
  await page.route('**/rest/v1/companies*', (route) =>
    route.fulfill({
      json: [
        {
          id: '00000000-0000-4000-8000-000000000021',
          name: 'Empresa de teste E2E',
          time_zone: 'America/Bahia',
          currency: 'BRL',
        },
      ],
    }),
  );
}
async function login(page: Page) {
  await page.goto('/empresas');
  await page.getByLabel('Usuário', { exact: true }).fill('funcionario.teste');
  await page.getByLabel('Senha', { exact: true }).fill('test-password-only');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
test('rota protegida exige login e formulário valida dados', async ({
  page,
}) => {
  await page.goto('/sistema');
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(
    page.getByText(
      'Informe um usuário de 3 a 32 caracteres, começando por letra.',
    ),
  ).toBeVisible();
  await expect(page.getByText('Informe sua senha.')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test('login, consulta autorizada, menu e logout com API simulada', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mockAuth(page);
  await login(page);
  await expect(
    page.getByRole('cell', { name: 'Empresa de teste E2E' }),
  ).toBeVisible();
  if ((page.viewportSize()?.width ?? 1280) <= 640) {
    await page.getByRole('button', { name: 'Expandir menu' }).click();
  }
  await page.getByRole('button', { name: 'Recolher menu' }).click();
  await expect(
    page.getByRole('button', { name: 'Expandir menu' }),
  ).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('link', { name: 'Sistema', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Disponível');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Acessar sistema' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test('login convencional entra sem autenticador', async ({ page }) => {
  await mockAuth(page, 'aal1');
  let factorCalls = 0;
  await page.route('**/auth/v1/factors**', (route) => {
    factorCalls++;
    return route.abort();
  });
  await login(page);
  await expect(
    page.getByRole('heading', { name: 'Empresas', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Verificação em duas etapas', { exact: true }),
  ).toHaveCount(0);
  expect(factorCalls).toBe(0);
});
test('erro de login genérico e recuperação de consulta sem simular dados reais', async ({
  page,
}) => {
  await mockAuth(page);
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 400,
      json: { code: 'invalid_credentials', msg: 'Invalid login credentials' },
    }),
  );
  await login(page);
  await expect(page.getByRole('alert')).toContainText(
    'Não foi possível entrar',
  );
  await page.unroute('**/api/auth/login');
  await mockAuth(page);
  await page.route('**/rest/v1/companies*', (route) =>
    route.fulfill({ status: 403, json: { message: 'denied' } }),
  );
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Não foi possível consultar',
  );
  await page.unroute('**/rest/v1/companies*');
  await page.route('**/rest/v1/companies*', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(
    page.getByText('Nenhuma empresa disponível para seu usuário.', {
      exact: false,
    }),
  ).toBeVisible();
});
test('sessão não persiste após recarregar', async ({ page }) => {
  await mockAuth(page);
  await login(page);
  await expect(
    page.getByRole('heading', { name: 'Empresas', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/entrar$/);
});
test('API real mantém saúde e negação por padrão; SPA trata rota desconhecida', async ({
  page,
  request,
}) => {
  const health = await request.get('/api/health');
  expect(await health.json()).toEqual({ status: 'ok' });
  const response = await request.get('/api/customers');
  expect(response.status()).toBe(404);
  expect(response.headers()['content-security-policy']).not.toContain(
    'unsafe-inline',
  );
  expect(response.headers()['content-security-policy']).not.toContain('nonce-');
  await page.goto('/rota-inexistente');
  await expect(
    page.getByRole('heading', { name: 'Página não encontrada' }),
  ).toBeVisible();
});

const adminCompany = '00000000-0000-4000-8000-000000000021';
async function mockAdmin(page: Page) {
  await mockAuth(page);
  await page.route('**/rest/v1/memberships*', (route) =>
    route.fulfill({
      json: [
        { company_id: adminCompany, companies: { name: 'Empresa teste' } },
      ],
    }),
  );
  await page.route('**/rest/v1/rpc/list_company_users', (route) =>
    route.fulfill({
      json: [
        {
          user_id: '00000000-0000-4000-8000-000000000011',
          username: 'admin',
          role: 'administrator',
          active: true,
        },
      ],
    }),
  );
}
test('administrador cadastra usuário e vê proteção do último administrador', async ({
  page,
}) => {
  await mockAdmin(page);
  await page.route('**/api/admin/users', async (route) => {
    const body = route.request().postDataJSON() as {
      role: string;
      username: string;
    };
    expect(body.role).toBe('service_sales');
    expect(body.username).toBe('maria');
    await route.fulfill({ status: 201, json: { user_id: user.id } });
  });
  await page.route('**/rest/v1/rpc/update_company_user', (route) =>
    route.fulfill({
      status: 400,
      json: { code: '23514', message: 'Last administrator' },
    }),
  );
  await login(page);
  await page.getByRole('link', { name: 'Usuários', exact: true }).click();
  await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
  await page.getByLabel('Nome de usuário', { exact: true }).fill('maria');
  await page
    .getByLabel('Senha inicial', { exact: true })
    .fill('test-password-only');
  await expect(page.getByLabel('Perfil', { exact: true })).toHaveValue(
    'service_sales',
  );
  await page
    .getByRole('button', { name: 'Criar usuário', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Usuário criado');
  await page.getByRole('button', { name: 'Editar admin', exact: true }).click();
  await page.getByLabel('Situação', { exact: true }).selectOption('blocked');
  await page
    .getByRole('button', { name: 'Salvar acesso', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Mantenha pelo menos um administrador ativo',
  );
});
test('atendimento não vê menu administrativo nem formulário por URL direta', async ({
  page,
}) => {
  await mockAuth(page);
  await login(page);
  await expect(
    page.getByRole('heading', { name: 'Empresas', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Usuários', exact: true }),
  ).toHaveCount(0);
  // Navegação SPA preserva a sessão em memória.
  await page.evaluate(() => {
    history.pushState({}, '', '/usuarios');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(
    page.getByText('Acesso exclusivo do administrador.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Novo usuário', exact: true }),
  ).toHaveCount(0);
});
