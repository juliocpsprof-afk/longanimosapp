import { Users } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAdminCompanies } from './admin-access';

export function AdminNav({ expanded }: { expanded: boolean }) {
  const query = useAdminCompanies();
  return query.data?.length ? (
    <NavLink to="/usuarios" aria-label="Usuários" title="Usuários">
      <Users size={19} aria-hidden="true" />
      {expanded && <span className="pro-nav-text">Usuários</span>}
    </NavLink>
  ) : null;
}
