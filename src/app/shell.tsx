import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import {
  Activity,
  Building2,
  CalendarDays,
  House,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  Wrench,
} from 'lucide-react';
import logo from '../assets/longanimos-logo.png';
import { AdminNav } from '../modules/access/admin-nav';
import { useAuth } from '../modules/auth/auth-context';
import { Button } from '../shared/components/ui/button';
import './professional.css';

const navigation = [
  { to: '/', label: 'Início', icon: House },
  { to: '/locacoes', label: 'Locações', icon: CalendarDays },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/equipamentos', label: 'Equipamentos', icon: Wrench },
];
const pageNames: Record<string, string> = {
  '/': 'Visão geral',
  '/locacoes': 'Locações',
  '/clientes': 'Clientes',
  '/equipamentos': 'Equipamentos',
  '/usuarios': 'Usuários',
  '/empresas': 'Empresas',
  '/sistema': 'Sistema',
};

export function Shell() {
  const [expanded, setExpanded] = useState(
    () => !window.matchMedia('(max-width: 640px)').matches,
  );
  const [error, setError] = useState('');
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="app-shell pro-shell" data-expanded={expanded}>
      <a className="skip-link" href="#main">
        Pular para o conteúdo
      </a>
      <aside className="pro-sidebar" aria-label="Menu principal">
        <div className="pro-brand-row">
          <Link
            className="pro-brand"
            to="/"
            aria-label="Longanimos Equipamentos — início"
          >
            <img
              src={logo}
              alt="Longanimos Equipamentos"
              width={1600}
              height={1600}
            />
            <span className="pro-brand-copy">
              <strong>Longanimos</strong>
              <small>Equipamentos</small>
            </span>
          </Link>
          <Button
            className="pro-toggle"
            variant="ghost"
            size="icon"
            aria-label={expanded ? 'Recolher menu' : 'Expandir menu'}
            aria-expanded={expanded}
            aria-controls="navigation"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <PanelLeftClose aria-hidden="true" />
            ) : (
              <PanelLeftOpen aria-hidden="true" />
            )}
          </Button>
        </div>
        <nav
          id="navigation"
          className="pro-navigation"
          aria-label="Áreas de trabalho"
        >
          <div className="pro-nav-group">
            <p className="pro-nav-caption" aria-hidden="true">
              Operações
            </p>
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                aria-label={label}
                title={label}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="pro-nav-text">{label}</span>
              </NavLink>
            ))}
          </div>
          <div className="pro-nav-group">
            <p className="pro-nav-caption" aria-hidden="true">
              Gestão
            </p>
            <AdminNav expanded={expanded} />
            <NavLink to="/empresas" aria-label="Empresas" title="Empresas">
              <Building2 size={19} aria-hidden="true" />
              <span className="pro-nav-text">Empresas</span>
            </NavLink>
            <NavLink to="/sistema" aria-label="Sistema" title="Sistema">
              <Activity size={19} aria-hidden="true" />
              <span className="pro-nav-text">Sistema</span>
            </NavLink>
          </div>
        </nav>
      </aside>
      <div className="workspace pro-workspace">
        <header className="pro-topbar">
          <div className="pro-context">
            <span>Longanimos Equipamentos</span>
            <strong>{pageNames[pathname] ?? 'Área de trabalho'}</strong>
          </div>
          <Button
            variant="ghost"
            className="pro-signout"
            onClick={() => {
              setError('');
              void signOut().catch(() =>
                setError('Não foi possível sair. Tente novamente.'),
              );
            }}
          >
            <LogOut size={18} aria-hidden="true" />
            Sair
          </Button>
        </header>
        {error && (
          <p role="alert" className="pro-error">
            {error}
          </p>
        )}
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
