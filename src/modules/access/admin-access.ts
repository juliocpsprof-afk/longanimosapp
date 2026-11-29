import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '../../infrastructure/supabase/browser';
import { useAuth } from '../auth/auth-context';
export function useAdminCompanies() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['admin-companies', session?.user.id],
    retry: false,
    queryFn: async () => {
      if (!supabase) throw Error('Conexão indisponível');
      const { data, error } = await supabase
        .from('memberships')
        .select('company_id,companies(name)')
        .eq('role', 'administrator')
        .eq('active', true);
      if (error) throw error;
      return z
        .array(
          z.object({
            company_id: z.uuid(),
            companies: z.object({ name: z.string() }),
          }),
        )
        .parse(data);
    },
  });
}
