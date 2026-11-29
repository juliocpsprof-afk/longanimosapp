import logo from '../assets/longanimos-logo.png';
import { AdminNav } from '../modules/access/admin-nav';
import { useAuth } from '../modules/auth/auth-context';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Activity, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '../shared/components/ui/button';
export function Shell() {
  const [expanded, setExpanded] = useState(
    () => !window.matchMedia('(max-width: 640px)').matches,
  );
  const [error, setError] = useState('');
  const { signOut } = useAuth();
  return (
    <>
      <div className="app-shell" data-expanded={expanded}>
        <a className="skip-link" href="#main">
          Pular para o conteúdo
        </a>
        <aside aria-label="Menu principal">
          <Link
            className="brand"
            to="/"
            aria-label="Longanimos Equipamentos — início"
          >
            <img
              className="menu-logo"
              src={logo}
              alt="Longanimos Equipamentos"
              width={1600}
              height={1600}
            />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={expanded ? 'Recolher menu' : 'Expandir menu'}
            aria-expanded={expanded}
            aria-controls="navigation"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <PanelLeftClose aria-hidden="true" />
            ) : (
              <PanelLeftOpen aria-hidden="true" />
            )}
          </Button>
          <nav id="navigation">
            <NavLink to="/locacoes" aria-label="Locações">
              {expanded ? 'Locações' : 'L'}
            </NavLink>
            <NavLink to="/clientes" aria-label="Clientes">
              {expanded ? 'Clientes' : 'C'}
            </NavLink>
            <NavLink to="/equipamentos" aria-label="Equipamentos">
              {expanded ? 'Equipamentos' : 'P'}
            </NavLink>
            <AdminNav expanded={expanded} />
            <Link to="/empresas" aria-label="Empresas">
              {expanded ? 'Empresas' : 'E'}
            </Link>
            <Link to="/sistema" aria-label="Sistema">
              <Activity size={18} aria-hidden="true" />
              {expanded && <span>Sistema</span>}
            </Link>
          </nav>
        </aside>
        <div className="workspace">
          <header>
            <span>Longanimos Equipamentos</span>
            <Button
              variant="ghost"
              onClick={() => {
                void signOut().catch(() =>
                  setError('Não foi possível sair. Tente novamente.'),
                );
              }}
            >
              Sair
            </Button>
          </header>
          {error && <p role="alert">{error}</p>}
          <main id="main" tabIndex={-1}>
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
