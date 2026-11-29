import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../infrastructure/supabase/browser';
import { AuthContext } from './auth-context';
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const cache = useQueryClient();
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
      if (!next) cache.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [cache]);
  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error)
      throw new Error('Não foi possível encerrar a sessão. Tente novamente.');
    cache.clear();
    setSession(null);
  }
  return (
    <AuthContext.Provider value={{ session, ready, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
