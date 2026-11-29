import { Link } from 'react-router';
import { useAdminCompanies } from './admin-access';
export function AdminNav({ expanded }: { expanded: boolean }) {
  const query = useAdminCompanies();
  return query.data?.length ? (
    <Link to="/usuarios" aria-label="Usuários">
      {expanded ? 'Usuários' : 'U'}
    </Link>
  ) : null;
}
