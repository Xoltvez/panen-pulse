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
  getDemoAdminRegion,
  getDemoRole,
  isDemoModeActive,
} from '@/services/demoAccountService';
import { recordAuthSecurityEvent } from '@/services/siteAnalyticsService';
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
  const [dbAssignedRegion, setDbAssignedRegion] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState<boolean>(() => isDemoModeActive());
  const [demoRole, setDemoRole] = useState<UserRole>(() => getDemoRole());
  const [demoAdminRegion, setDemoAdminRegionState] = useState<string>(() =>
    getDemoAdminRegion()
  );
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
      setDemoAdminRegionState(getDemoAdminRegion());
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
        if (isMounted) {
          setDbRole('farmer');
          setDbAssignedRegion(null);
        }
        return;
      }
      const metaRole = resolveMetadataRole(nextSession);
      const metaName =
        typeof nextSession.user.user_metadata?.full_name === 'string'
          ? nextSession.user.user_metadata.full_name
          : typeof nextSession.user.user_metadata?.name === 'string'
            ? nextSession.user.user_metadata.name
            : undefined;
      const metaLocation =
        typeof nextSession.user.user_metadata?.default_location === 'string'
          ? nextSession.user.user_metadata.default_location
          : undefined;
      ensureFarmerProfile(nextSession.user.id, metaName, metaLocation)
        .then((profile) => {
          if (!isMounted) return;
          if (profile?.role === 'super_admin' || metaRole === 'super_admin') {
            setDbRole('super_admin');
            setDbAssignedRegion(null);
          } else if (profile?.role === 'admin' || metaRole === 'admin') {
            setDbRole('admin');
            setDbAssignedRegion(
              profile?.assignedRegion ?? profile?.defaultLocation ?? null
            );
          } else {
            setDbRole('farmer');
            setDbAssignedRegion(null);
          }
        })
        .catch(() => {
          if (isMounted) {
            setDbRole(metaRole);
            setDbAssignedRegion(null);
          }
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
          setDbAssignedRegion(null);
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
    void recordAuthSecurityEvent({
      userId: DEMO_USER_ID,
      email: 'demo@panenpulse.id',
      actorName: 'Petani Demo',
      actorRole: 'farmer',
      portal: 'farmer',
      eventType: 'login_success',
      details: 'Masuk mode Demo Petani',
    });
  }, []);

  const signInAsDemoAdmin = useCallback((region?: string) => {
    clearAllDataCache();
    enableDemoAdminSession(region);
    setIsDemo(true);
    setDemoRole('admin');
    const resolvedRegion = getDemoAdminRegion();
    setDemoAdminRegionState(resolvedRegion);
    setIsLoading(false);
    lastUserIdRef.current = DEMO_ADMIN_ID;
    void recordAuthSecurityEvent({
      userId: DEMO_ADMIN_ID,
      email: 'dinas@panenpulse.id',
      actorName: `Dinas Pertanian · ${resolvedRegion}`,
      actorRole: 'admin',
      portal: 'admin',
      eventType: 'login_success',
      details: `Masuk mode Demo Dinas (${resolvedRegion})`,
    });
  }, []);

  const signInAsDemoSuperAdmin = useCallback(() => {
    clearAllDataCache();
    enableDemoSuperAdminSession();
    setIsDemo(true);
    setDemoRole('super_admin');
    setIsLoading(false);
    lastUserIdRef.current = DEMO_SUPER_ADMIN_ID;
    void recordAuthSecurityEvent({
      userId: DEMO_SUPER_ADMIN_ID,
      email: 'superadmin@panenpulse.id',
      actorName: 'Super Admin PANENPULSE',
      actorRole: 'super_admin',
      portal: 'super_admin',
      eventType: 'login_success',
      details: 'Masuk mode Demo Super Admin',
    });
  }, []);

  const signOut = useCallback(async () => {
    const active = session?.user ?? demoUser;
    const roleForLog: UserRole = session?.user
      ? dbRole
      : isDemo
        ? demoRole
        : 'farmer';
    if (active) {
      const nameForLog =
        (typeof active.user_metadata?.full_name === 'string' &&
          active.user_metadata.full_name) ||
        active.email ||
        'Pengguna PANENPULSE';
      void recordAuthSecurityEvent({
        userId: active.id,
        email: active.email ?? null,
        actorName: nameForLog,
        actorRole: roleForLog,
        portal: roleForLog,
        eventType: 'logout',
        details: 'Sesi diakhiri oleh pengguna',
      });
    }
    clearAllDataCache();
    lastUserIdRef.current = null;
    setDbRole('farmer');
    setDbAssignedRegion(null);
    if (isDemoModeActive()) {
      disableDemoSession();
      setIsDemo(false);
      setDemoRole('farmer');
    }
    if (!supabase) return;
    await supabase.auth.signOut();
  }, [session, demoUser, dbRole, isDemo, demoRole]);

  const activeUser = session?.user ?? demoUser;
  const activeIsDemo = !session?.user && isDemo;
  const userRole: UserRole = session?.user
    ? dbRole
    : activeIsDemo
      ? demoRole
      : 'farmer';
  const isSuperAdmin = Boolean(activeUser) && userRole === 'super_admin';
  const isAdmin = Boolean(activeUser) && userRole === 'admin';
  const assignedRegion: string | null = isAdmin
    ? session?.user
      ? dbAssignedRegion
      : demoAdminRegion
    : null;

  return (
    <AuthContext.Provider
      value={{
        user: activeUser,
        session,
        userRole,
        assignedRegion,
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
