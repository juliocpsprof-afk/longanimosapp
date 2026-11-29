import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
export const AuthContext = createContext<{
  session: Session | null;
  ready: boolean;
  signOut: () => Promise<void>;
}>({ session: null, ready: false, signOut: async () => {} });
export const useAuth = () => useContext(AuthContext);
