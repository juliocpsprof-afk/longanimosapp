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
  ShieldCheck,
} from 'lucide-react';
import logo from '../assets/longanimos-logo.png';
import { useAuth } from '../modules/auth/auth-context';
import { useAdminCompanies } from '../modules/access/admin-access';
import './theme.css';
const primary = [
  { to: '/', label: 'Início', icon: House },
  { to: '/locacoes', label: 'Locações', icon: CalendarDays },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/equipamentos', label: 'Equipamentos', icon: Wrench },
];
const secondary = [
  { to: '/usuarios', label: 'Usuários', icon: ShieldCheck },
  { to: '/empresas', label: 'Empresas', icon: Building2 },
  { to: '/sistema', label: 'Sistema', icon: Activity },
];
function Navigation({ items }: { items: typeof primary }) {
  return items.map(({ to, label, icon: Icon }) => (
    <NavLink
      className="v2-nav-link"
      key={to}
      to={to}
      end={to === '/'}
      title={label}
      aria-label={label}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  ));
}
export function V2Shell() {
  const [expanded, setExpanded] = useState(
    () => !window.matchMedia('(max-width: 640px)').matches,
  );
  const [error, setError] = useState('');
  const { signOut } = useAuth();
  const admin = useAdminCompanies();
  const { pathname } = useLocation();
  const title =
    [...primary, ...secondary].find((item) => item.to === pathname)?.label ??
    'Área de trabalho';
  return (
    <div className="v2-shell" data-expanded={expanded}>
      <a className="skip-link" href="#main">
        Pular para o conteúdo
      </a>
      <aside className="v2-sidebar" aria-label="Menu principal">
        <div className="v2-brand-row">
          <Link
            to="/"
            className="v2-brand"
            aria-label="Longanimos Equipamentos — início"
          >
            <img
              src={logo}
              alt="Longanimos Equipamentos"
              width={1600}
              height={1600}
            />
            <span>
              <strong>Longanimos</strong>
              <small>Equipamentos</small>
            </span>
          </Link>
          <button
            type="button"
            className="v2-toggle"
            aria-label={expanded ? 'Recolher menu' : 'Expandir menu'}
            aria-expanded={expanded}
            aria-controls="navigation"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <PanelLeftClose size={19} />
            ) : (
              <PanelLeftOpen size={19} />
            )}
          </button>
        </div>
        <nav id="navigation" className="v2-nav" aria-label="Áreas de trabalho">
          <div>
            <p className="v2-nav-label">Operações</p>
            <Navigation items={primary} />
          </div>
          <div>
            <p className="v2-nav-label">Gestão</p>
            <Navigation
              items={secondary.filter(
                (item) => item.to !== '/usuarios' || !!admin.data?.length,
              )}
            />
          </div>
        </nav>
        <div className="v2-sidebar-bottom">
          <span>LonganimosAPP</span>
          <small>Gestão empresarial</small>
        </div>
      </aside>
      <div className="v2-workspace">
        <header className="v2-topbar">
          <div className="v2-breadcrumb">
            <small>Longanimos Equipamentos</small>
            <strong>{title}</strong>
          </div>
          <button
            className="v2-btn v2-btn-secondary"
            onClick={() => {
              setError('');
              void signOut().catch(() =>
                setError('Não foi possível sair. Tente novamente.'),
              );
            }}
            type="button"
          >
            <LogOut size={17} aria-hidden="true" />
            Sair
          </button>
        </header>
        {error && (
          <p className="v2-alert" role="alert">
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
