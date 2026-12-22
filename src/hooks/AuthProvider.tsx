import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { ensureFarmerProfile } from '@/services/profileService';
import { clearAllDataCache } from '@/lib/dataCache';
import {
  buildDemoUser,
  DEMO_ADMIN_ID,
  DEMO_AUTH_CHANGE_EVENT,
  DEMO_SUPER_ADMIN_ID,
  DEMO_USER_ID,
  disableDemoSession,
  enableDemoAdminSession,
  enableDemoSession,
  enableDemoSuperAdminSession,
  getDemoRole,
  isDemoModeActive,
} from '@/services/demoAccountService';
import type { UserRole } from '@/types/domain';
import { AuthContext } from './authContext';

function resolveMetadataRole(session: Session | null): UserRole {
  const appRole = session?.user?.app_metadata?.role;
  if (appRole === 'super_admin') return 'super_admin';
  if (appRole === 'admin') return 'admin';
  return 'farmer';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [dbRole, setDbRole] = useState<UserRole>('farmer');
  const [isDemo, setIsDemo] = useState<boolean>(() => isDemoModeActive());
  const [demoRole, setDemoRole] = useState<UserRole>(() => getDemoRole());
  const [isLoading, setIsLoading] = useState<boolean>(
    () => isSupabaseConfigured && !isDemoModeActive()
  );
  const lastUserIdRef = useRef<string | null>(null);
  const demoUser = useMemo(
    () => (isDemo ? buildDemoUser(demoRole) : null),
    [isDemo, demoRole]
  );

  useEffect(() => {
    const syncDemo = () => {
      setIsDemo(isDemoModeActive());
      setDemoRole(getDemoRole());
    };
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
      if (!nextSession?.user) {
        if (isMounted) setDbRole('farmer');
        return;
      }
      const metaRole = resolveMetadataRole(nextSession);
      const metaName =
        typeof nextSession.user.user_metadata?.full_name === 'string'
          ? nextSession.user.user_metadata.full_name
          : undefined;
      ensureFarmerProfile(nextSession.user.id, metaName)
        .then((profile) => {
          if (!isMounted) return;
          if (profile?.role === 'super_admin' || metaRole === 'super_admin') {
            setDbRole('super_admin');
          } else if (profile?.role === 'admin' || metaRole === 'admin') {
            setDbRole('admin');
          } else {
            setDbRole('farmer');
          }
        })
        .catch(() => {
          if (isMounted) setDbRole(metaRole);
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
          setDbRole('farmer');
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
    enableDemoSession('farmer');
    setIsDemo(true);
    setDemoRole('farmer');
    setIsLoading(false);
    lastUserIdRef.current = DEMO_USER_ID;
  }, []);

  const signInAsDemoAdmin = useCallback(() => {
    clearAllDataCache();
    enableDemoAdminSession();
    setIsDemo(true);
    setDemoRole('admin');
    setIsLoading(false);
    lastUserIdRef.current = DEMO_ADMIN_ID;
  }, []);

  const signInAsDemoSuperAdmin = useCallback(() => {
    clearAllDataCache();
    enableDemoSuperAdminSession();
    setIsDemo(true);
    setDemoRole('super_admin');
    setIsLoading(false);
    lastUserIdRef.current = DEMO_SUPER_ADMIN_ID;
  }, []);

  const signOut = useCallback(async () => {
    clearAllDataCache();
    lastUserIdRef.current = null;
    setDbRole('farmer');
    if (isDemoModeActive()) {
      disableDemoSession();
      setIsDemo(false);
      setDemoRole('farmer');
    }
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const activeUser = session?.user ?? demoUser;
  const activeIsDemo = !session?.user && isDemo;
  const userRole: UserRole = session?.user
    ? dbRole
    : activeIsDemo
      ? demoRole
      : 'farmer';
  const isSuperAdmin = Boolean(activeUser) && userRole === 'super_admin';
  const isAdmin = Boolean(activeUser) && userRole === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        session,
        userRole,
        isAdmin,
        isSuperAdmin,
        isLoading,
        isConfigured: isSupabaseConfigured || activeIsDemo,
        isDemo: activeIsDemo,
        signInAsDemo,
        signInAsDemoAdmin,
        signInAsDemoSuperAdmin,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
