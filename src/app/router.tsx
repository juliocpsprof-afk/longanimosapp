import { OperationsLayout } from './operations-layout';
import { V2Dashboard } from '../v2/dashboard';
import { V2Customers } from '../v2/customers';
import { RegisterPage } from '../modules/operations/register-page';
import { RentalsPage } from '../modules/rentals/rentals-page';
import { UsersPage } from '../modules/access/users-page';
import { createBrowserRouter, Link } from 'react-router';
import { V2Shell } from '../v2/shell';
import { SystemPage } from './system-page';
import { LoginPage } from '../modules/auth/login-page';
import { RequireAuth } from '../modules/auth/require-auth';
import { CompanyPage } from '../modules/company/company-page';
export const router = createBrowserRouter([
  { path: '/entrar', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <V2Shell />,
        children: [
          {
            element: <OperationsLayout />,
            children: [
              { path: '/', element: <V2Dashboard /> },
              { path: '/locacoes', element: <RentalsPage /> },
              {
                path: '/clientes',
                element: <V2Customers />,
              },
              {
                path: '/equipamentos',
                element: <RegisterPage key="equipment" kind="equipment" />,
              },
            ],
          },
          { path: '/empresas', element: <CompanyPage /> },
          { path: '/usuarios', element: <UsersPage /> },
          { path: '/sistema', element: <SystemPage /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: (
      <main>
        <h1>Página não encontrada</h1>
        <Link to="/">Voltar ao início</Link>
      </main>
    ),
  },
]);
