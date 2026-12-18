import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/services/supabase';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  isDemo: boolean;
  signInAsDemo: () => void;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  isLoading: false,
  isConfigured: isSupabaseConfigured,
  isDemo: false,
  signInAsDemo: () => {},
  signOut: async () => {},
});
