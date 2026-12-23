import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/services/supabase';
import type { UserRole } from '@/types/domain';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  userRole: UserRole;
  assignedRegion: string | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  isDemo: boolean;
  signInAsDemo: () => void;
  signInAsDemoAdmin: (region?: string) => void;
  signInAsDemoSuperAdmin: () => void;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  userRole: 'farmer',
  assignedRegion: null,
  isAdmin: false,
  isSuperAdmin: false,
  isLoading: false,
  isConfigured: isSupabaseConfigured,
  isDemo: false,
  signInAsDemo: () => {},
  signInAsDemoAdmin: () => {},
  signInAsDemoSuperAdmin: () => {},
  signOut: async () => {},
});
