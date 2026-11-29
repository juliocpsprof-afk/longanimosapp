import { OperationsLayout } from './operations-layout';
import { RegisterPage } from '../modules/operations/register-page';
import { RentalsPage } from '../modules/rentals/rentals-page';
import { UsersPage } from '../modules/access/users-page';
import { createBrowserRouter, Link } from 'react-router';
import { Shell } from './shell';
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
        element: <Shell />,
        children: [
          {
            element: <OperationsLayout />,
            children: [
              { path: '/', element: <RentalsPage /> },
              { path: '/locacoes', element: <RentalsPage /> },
              {
                path: '/clientes',
                element: <RegisterPage key="customers" kind="customers" />,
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
