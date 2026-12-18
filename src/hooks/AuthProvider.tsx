import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { ensureFarmerProfile } from '@/services/profileService';
import { clearAllDataCache } from '@/lib/dataCache';
import {
  buildDemoUser,
  DEMO_AUTH_CHANGE_EVENT,
  disableDemoSession,
  enableDemoSession,
  isDemoModeActive,
} from '@/services/demoAccountService';
import { AuthContext } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(() => isDemoModeActive());
  const [isLoading, setIsLoading] = useState<boolean>(
    () => isSupabaseConfigured && !isDemoModeActive()
  );
  const lastUserIdRef = useRef<string | null>(null);
  const demoUser = useMemo(() => (isDemo ? buildDemoUser() : null), [isDemo]);

  useEffect(() => {
    const syncDemo = () => setIsDemo(isDemoModeActive());
    window.addEventListener(DEMO_AUTH_CHANGE_EVENT, syncDemo);
    window.addEventListener('storage', syncDemo);
    return () => {
      window.removeEventListener(DEMO_AUTH_CHANGE_EVENT, syncDemo);
      window.removeEventListener('storage', syncDemo);
    };
  }, []);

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
          if (data.session?.user && isDemoModeActive()) {
            disableDemoSession();
            setIsDemo(false);
          }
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
        if (nextSession?.user && isDemoModeActive()) {
          disableDemoSession();
          setIsDemo(false);
        }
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

  const signInAsDemo = useCallback(() => {
    clearAllDataCache();
    enableDemoSession();
    setIsDemo(true);
    setIsLoading(false);
    lastUserIdRef.current = 'demo-farmer-panenpulse';
  }, []);

  const signOut = useCallback(async () => {
    clearAllDataCache();
    lastUserIdRef.current = null;
    if (isDemoModeActive()) {
      disableDemoSession();
      setIsDemo(false);
    }
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const activeUser = session?.user ?? demoUser;
  const activeIsDemo = !session?.user && isDemo;

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        session,
        isLoading,
        isConfigured: isSupabaseConfigured || activeIsDemo,
        isDemo: activeIsDemo,
        signInAsDemo,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
