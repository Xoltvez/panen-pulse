import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { ensureFarmerProfile } from '@/services/profileService';
import { clearAllDataCache } from '@/lib/dataCache';
import { AuthContext } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const syncProfile = (nextSession: Session | null) => {
      if (!nextSession?.user) return;
      const metaName =
        typeof nextSession.user.user_metadata?.full_name === 'string'
          ? nextSession.user.user_metadata.full_name
          : undefined;
      ensureFarmerProfile(nextSession.user.id, metaName).catch(() => {
        // Silent best-effort initialization
      });
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (isMounted) {
          setSession(data.session ?? null);
          setIsLoading(false);
          syncProfile(data.session ?? null);
        }
      })
      .catch(() => {
        if (isMounted) {
          setSession(null);
          setIsLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        const nextUserId = nextSession?.user?.id ?? null;
        if (lastUserIdRef.current !== nextUserId) {
          clearAllDataCache();
          lastUserIdRef.current = nextUserId;
        }
        setSession(nextSession);
        setIsLoading(false);
        syncProfile(nextSession);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    clearAllDataCache();
    lastUserIdRef.current = null;
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        isLoading,
        isConfigured: isSupabaseConfigured,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
