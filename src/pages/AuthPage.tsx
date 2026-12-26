import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  Eye,
  EyeOff,
  Home,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { recordAuthSecurityEvent } from '@/services/siteAnalyticsService';
import { FarmerAuthView } from './FarmerAuthView';
import {
  clearRememberedCredentials,
  loadRememberedCredentials,
  readRememberedEmailSync,
  saveRememberedCredentials,
} from '@/services/rememberedLoginStorage';

export type AuthMode = 'login' | 'register' | 'forgot';
export type AuthPortal = 'farmer' | 'admin' | 'super_admin';

interface PortalVisualConfig {
  badgeLabel: string;
  heroLine1: string;
  heroLine2: string;
  heroAccent: string;
  heroDescription: string;
  mobileTagline: string;
  heroImage: string;
  heroImageAlt: string;
  highlights: Array<{ icon: typeof MapPin; label: string }>;
  orbitIcons: [typeof MapPin, typeof ClipboardCheck, typeof Megaphone];
  loginTitle: string;
  loginTitleBrand: string;
  loginSubtitle: string;
  emailPlaceholder: string;
  submitLabel: string;
  defaultRedirect: string;
  loginPath: string;
  demoDescription: string;
  demoButtonLabel: string;
  footerNotice: string;
}

const PORTAL_CONFIG: Record<Exclude<AuthPortal, 'farmer'>, PortalVisualConfig> = {
  admin: {
    badgeLabel: 'Portal Dinas / Badan Pertanian & PPL',
    heroLine1: 'Pantau Kebun Wilayah,',
    heroLine2: 'Lebih Cepat,',
    heroAccent: 'Lebih Terpadu!',
    heroDescription:
      'Portal resmi Dinas Pertanian & PPL untuk pemetaan satelit 3D wilayah, kurasi hasil scan AI petani, dan pengiriman peringatan dini.',
    mobileTagline: 'Pantau Kebun Wilayah, Lebih Cepat, Lebih Terpadu!',
    heroImage: '/images/admin-hero-crops.jpg',
    heroImageAlt: 'Hamparan tanaman tomat di wilayah kerja Dinas Pertanian',
    highlights: [
      { icon: MapPin, label: 'Peta satelit 3D' },
      { icon: ClipboardCheck, label: 'Kurasi scan AI' },
      { icon: Megaphone, label: 'Peringatan dini' },
    ],
    orbitIcons: [MapPin, ClipboardCheck, Megaphone],
    loginTitle: 'Masuk Portal',
    loginTitleBrand: 'Dinas Pertanian',
    loginSubtitle:
      'Masuk dengan akun resmi Dinas Pertanian atau PPL untuk mengelola pemantauan kebun sesuai wilayah kerja.',
    emailPlaceholder: 'dinas@pertanian.go.id',
    submitLabel: 'Masuk Portal Dinas / PPL',
    defaultRedirect: '/admin',
    loginPath: '/admin/login',
    demoDescription:
      'Coba instan sandbox Portal Dinas Pertanian & PPL tanpa daftar akun:',
    demoButtonLabel: 'Demo Dinas / PPL',
    footerNotice:
      'Akun resmi Dinas Pertanian & PPL didaftarkan oleh Super Admin melalui menu Pengguna & Peran.',
  },
  super_admin: {
    badgeLabel: 'Portal Super Admin',
    heroLine1: 'Kendalikan Sistem,',
    heroLine2: 'Lebih Aman,',
    heroAccent: 'Lebih Terukur!',
    heroDescription:
      'Pusat tata kelola nasional PANENPULSE untuk manajemen peran 3 portal, pendaftaran unit Dinas daerah, registri model AI, dan audit keamanan.',
    mobileTagline: 'Kendalikan Sistem Nasional, Lebih Aman, Lebih Terukur!',
    heroImage: '/images/garden-faq-highland.jpg',
    heroImageAlt: 'Panorama jaringan greenhouse pertanian dataran tinggi Indonesia',
    highlights: [
      { icon: ShieldCheck, label: 'Isolasi 3 portal' },
      { icon: Cpu, label: 'Registri model AI' },
      { icon: BarChart3, label: 'Audit & analitik' },
    ],
    orbitIcons: [ShieldCheck, Cpu, BarChart3],
    loginTitle: 'Masuk Portal',
    loginTitleBrand: 'Super Admin',
    loginSubtitle:
      'Akses terbatas administrator sistem untuk pengaturan hak akses, unit Dinas wilayah, model AI, dan keamanan RLS.',
    emailPlaceholder: 'superadmin@panenpulse.id',
    submitLabel: 'Masuk Portal Super Admin',
    defaultRedirect: '/super-admin',
    loginPath: '/super-admin/login',
    demoDescription:
      'Coba instan sandbox Portal Super Admin untuk tata kelola sistem:',
    demoButtonLabel: 'Demo Super Admin',
    footerNotice: 'Halaman khusus administrator sistem nasional PANENPULSE.',
  },
};

function resolvePortalParam(raw: string | null, fallback: AuthPortal): AuthPortal {
  if (raw === 'admin' || raw === 'super_admin' || raw === 'farmer') {
    return raw;
  }
  return fallback;
}

interface PasswordCredentialLike extends Credential {
  password?: string;
}

type PasswordCredentialConstructor = new (init: {
  id: string;
  password: string;
  name?: string;
}) => Credential;

function getPasswordCredentialCtor(): PasswordCredentialConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    PasswordCredential?: PasswordCredentialConstructor;
  };
  return typeof win.PasswordCredential === 'function'
    ? win.PasswordCredential
    : null;
}

function resolveSafeRedirectPath(
  raw: string | null,
  fallback = '/dashboard'
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
}

export function AuthPage({
  mode,
  portal = 'farmer',
}: {
  mode: AuthMode;
  portal?: AuthPortal;
}) {
  const [searchParams] = useSearchParams();
  const effectivePortal =
    mode === 'forgot'
      ? resolvePortalParam(searchParams.get('portal'), portal)
      : portal;

  if (effectivePortal === 'farmer') {
    return <FarmerAuthView mode={mode} />;
  }

  return <PortalAuthPage mode={mode} portal={effectivePortal} />;
}

function PortalAuthPage({
  mode,
  portal,
}: {
  mode: AuthMode;
  portal: Exclude<AuthPortal, 'farmer'>;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const portalMeta = PORTAL_CONFIG[portal];
  const explicitRedirect = searchParams.get('redirect');
  const redirectTarget = resolveSafeRedirectPath(
    explicitRedirect,
    portalMeta.defaultRedirect
  );
  const {
    user,
    isAdmin,
    isSuperAdmin,
    isLoading,
    signInAsDemo,
    signInAsDemoAdmin,
    signInAsDemoSuperAdmin,
  } = useAuth();
  const [rememberMe, setRememberMe] = useState(
    () => readRememberedEmailSync().rememberMe
  );
  const [email, setEmail] = useState(() =>
    mode === 'login' ? readRememberedEmailSync().email : ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  useEffect(() => {
    setShowPassword(false);
    setDemoOpen(false);
    setFieldErrors({});
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode !== 'login') {
      setPassword('');
      return;
    }

    const syncState = readRememberedEmailSync();
    setRememberMe(syncState.rememberMe);
    if (syncState.email) {
      setEmail(syncState.email);
    }

    if (!syncState.rememberMe) {
      return;
    }

    let active = true;

    loadRememberedCredentials()
      .then((creds) => {
        if (!active || !creds.rememberMe) return;
        if (creds.email) setEmail(creds.email);
        if (creds.password) {
          setPassword(creds.password);
          return;
        }

        if (typeof navigator !== 'undefined' && navigator.credentials?.get) {
          const reqOptions = {
            password: true,
            mediation: 'optional',
          } as CredentialRequestOptions;
          return navigator.credentials
            .get(reqOptions)
            .then((cred) => {
              if (!active || !cred) return;
              const pwCred = cred as PasswordCredentialLike;
              if (pwCred.id && pwCred.password) {
                setEmail(pwCred.id);
                setPassword(pwCred.password);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [mode, portal]);

  useEffect(() => {
    if (!isLoading && user && mode !== 'forgot') {
      const target = explicitRedirect
        ? redirectTarget
        : isSuperAdmin
          ? '/super-admin'
          : isAdmin
            ? '/admin'
            : '/dashboard';
      navigate(target, { replace: true });
    }
  }, [
    user,
    isAdmin,
    isSuperAdmin,
    isLoading,
    mode,
    navigate,
    explicitRedirect,
    redirectTarget,
  ]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const nextErrors: {
      email?: string;
      password?: string;
    } = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = 'Email belum diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Format email belum valid.';
    }

    if (mode === 'login') {
      if (!password) {
        nextErrors.password = 'Kata sandi belum diisi.';
      } else if (password.length < 6) {
        nextErrors.password = 'Kata sandi minimal 6 karakter.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg(
        'Layanan autentikasi Supabase belum dikonfigurasi pada environment (.env). Anda tetap dapat mencoba Akun Demo.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          void recordAuthSecurityEvent({
            email: trimmedEmail,
            actorName: trimmedEmail,
            actorRole: portal,
            portal,
            eventType: 'login_failed',
            details: error.message,
          });
          throw error;
        }
        void recordAuthSecurityEvent({
          userId: authData.user?.id ?? null,
          email: trimmedEmail,
          actorName:
            (typeof authData.user?.user_metadata?.full_name === 'string' &&
              authData.user.user_metadata.full_name) ||
            trimmedEmail,
          actorRole: portal,
          portal,
          eventType: 'login_success',
          details: `Masuk via ${portalMeta.loginPath}`,
        });

        if (rememberMe) {
          await saveRememberedCredentials(trimmedEmail, password);
          try {
            const Ctor = getPasswordCredentialCtor();
            if (Ctor && navigator.credentials?.store) {
              await navigator.credentials.store(
                new Ctor({
                  id: trimmedEmail,
                  password,
                  name: trimmedEmail,
                })
              );
            }
          } catch {
            // Silent fallback when browser credential storage is disabled
          }
        } else {
          await clearRememberedCredentials();
          try {
            await navigator.credentials?.preventSilentAccess?.();
          } catch {
            // Ignore unsupported browser error
          }
        }

        navigate(redirectTarget, { replace: true });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          {
            redirectTo: `${window.location.origin}${portalMeta.loginPath}`,
          }
        );
        if (error) throw error;
        setSuccessMsg(
          'Tautan pemulihan kata sandi telah dikirim jika email terdaftar.'
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi.';
      setErrorMsg(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const [OrbitIcon1, OrbitIcon2, OrbitIcon3] = portalMeta.orbitIcons;

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[radial-gradient(circle_at_top_left,#E3F3E9_0%,#F4F8F5_42%,#EAF4EE_100%)] flex flex-col lg:items-center lg:justify-center lg:p-6">
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col lg:flex-none lg:grid lg:grid-cols-12 lg:overflow-hidden lg:rounded-[30px] lg:border lg:border-[#D9E6DA] lg:bg-white lg:shadow-[0_24px_64px_-18px_rgba(16,40,28,0.16)]">
        {/* Desktop Left Showcase Panel — Identical Botanical Split Layout, Portal-Specific Photo */}
        <section className="relative hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between overflow-hidden bg-gradient-to-br from-[#F4FAF6] via-[#E9F5ED] to-[#D9EDE0]">
          {/* Subtle decorative orbit arc matching Farmer split aesthetic */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 560"
            className="pointer-events-none absolute right-0 top-0 h-full w-auto opacity-70"
            fill="none"
          >
            <path
              d="M120 -20 C320 120 350 320 260 580"
              stroke="#C4DCCB"
              strokeWidth="1.5"
            />
            <path
              d="M210 -20 C385 110 410 300 330 580"
              stroke="#D2E6D8"
              strokeWidth="1"
            />
          </svg>

          {/* Floating portal icon pills along arc */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-9 top-24 flex h-11 w-11 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#174C38] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <OrbitIcon1 className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-4 top-52 flex h-11 w-11 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#1D9A5C] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <OrbitIcon2 className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-14 top-76 flex h-10 w-10 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#0D9488] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <OrbitIcon3 className="h-4.5 w-4.5" />
          </div>

          <div className="relative z-10 p-10 pb-4">
            <div className="flex items-center justify-between gap-3">
              <BrandLogo to="/" />
              <Link
                to="/"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/90 bg-white/88 px-3.5 py-1.5 text-xs font-semibold text-[#174C38] shadow-[0_4px_14px_rgba(23,76,56,0.08)] backdrop-blur-sm transition-all hover:bg-white hover:text-[#123D2D]"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Beranda</span>
              </Link>
            </div>

            <h2 className="mt-10 font-display text-[34px] font-bold leading-[1.16] tracking-tight text-[#0E1E16]">
              {portalMeta.heroLine1}
              <br />
              {portalMeta.heroLine2}
              <br />
              <span className="text-[#174C38]">{portalMeta.heroAccent}</span>
            </h2>

            <div className="mt-4 h-1 w-10 rounded-full bg-[#174C38]" />

            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#4E6357]">
              {portalMeta.heroDescription}
            </p>

            <div className="mt-7 grid max-w-md grid-cols-3 gap-3">
              {portalMeta.highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C6DEC9] bg-white/85 text-[#174C38]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-[#2A3F33]">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Distinct Portal Bottom Visual */}
          <div className="relative mt-4 h-48 w-full overflow-hidden">
            <img
              src={portalMeta.heroImage}
              alt={portalMeta.heroImageAlt}
              className="h-full w-full object-cover object-center opacity-70 mix-blend-multiply"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#DCEFE2] via-[#DCEFE2]/35 to-[#174C38]/28" />
          </div>
        </section>

        {/* Mobile Compact Mint Banner Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#D8EDE0] via-[#E8F5ED] to-[#CCE6D5] px-5 pt-3.5 pb-8 lg:hidden">
          <img
            src={portalMeta.heroImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-24 mix-blend-multiply"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#E5F4EB]/75 via-[#E5F4EB]/45 to-[#CCE6D5]/80" />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <BrandLogo to="/" />
            <Link
              to="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/90 bg-white/88 px-3 py-1.5 text-xs font-semibold text-[#174C38] shadow-sm transition-colors hover:bg-white"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Beranda</span>
            </Link>
          </div>

          <p className="relative z-10 mt-2.5 font-display text-[17px] font-bold leading-snug text-[#123828]">
            {portalMeta.mobileTagline}
          </p>
        </div>

        {/* Right Form Panel (Desktop) / Rounded Overlapping Sheet (Mobile) */}
        <main className="relative z-10 -mt-5 flex-1 rounded-t-[26px] bg-white px-5 pt-4 pb-6 shadow-[0_-10px_28px_rgba(16,40,28,0.08)] sm:px-8 lg:col-span-6 lg:mt-0 lg:flex-none lg:rounded-none lg:px-10 lg:py-9 lg:shadow-none xl:px-12 flex flex-col justify-start lg:justify-center">
          {/* Top-right Collapsible Demo Switcher (matches Farmer login) */}
          {mode !== 'forgot' && (
            <div className="mb-2.5 lg:mb-4 flex justify-end">
              <div className="relative w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => setDemoOpen((prev) => !prev)}
                  aria-expanded={demoOpen}
                  className="ml-auto flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3.5 py-1.5 text-xs font-semibold text-[#174C38] shadow-[0_2px_8px_rgba(23,76,56,0.06)] hover:bg-[#EAF5EE] transition-colors cursor-pointer"
                >
                  <span>Akses Cepat Demo</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      demoOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {demoOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className="mt-2 rounded-2xl border border-[#CBEAD6] bg-[#F4FAF6] p-3 shadow-[0_10px_26px_rgba(16,40,28,0.12)] lg:absolute lg:right-0 lg:top-full lg:z-20 lg:w-80"
                    >
                      <p className="text-[11px] leading-snug text-[#4E6357]">
                        {portalMeta.demoDescription}
                      </p>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Button
                          type="button"
                          size="sm"
                          className="w-full whitespace-nowrap rounded-xl bg-[#174C38] font-semibold text-white hover:bg-[#123D2D] sm:col-span-2"
                          onClick={() => {
                            if (portal === 'super_admin') {
                              signInAsDemoSuperAdmin();
                              navigate('/super-admin', { replace: true });
                            } else {
                              signInAsDemoAdmin();
                              navigate('/admin', { replace: true });
                            }
                          }}
                        >
                          {portalMeta.demoButtonLabel}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full whitespace-nowrap rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]"
                          onClick={() => {
                            signInAsDemo();
                            navigate('/dashboard', { replace: true });
                          }}
                        >
                          Demo Petani
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full whitespace-nowrap rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]"
                          onClick={() => {
                            if (portal === 'super_admin') {
                              signInAsDemoAdmin();
                              navigate('/admin', { replace: true });
                            } else {
                              signInAsDemoSuperAdmin();
                              navigate('/super-admin', { replace: true });
                            }
                          }}
                        >
                          {portal === 'super_admin'
                            ? 'Demo Dinas / PPL'
                            : 'Demo Super Admin'}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Portal Identity Badge + Heading */}
          <div>
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#CBEAD6] bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#174C38]">
              {portal === 'super_admin' ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Building2 className="h-3.5 w-3.5" />
              )}
              <span>{portalMeta.badgeLabel}</span>
            </div>

            {mode === 'login' ? (
              <>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0E1E16] lg:hidden">
                  {portalMeta.loginTitleBrand}
                </h1>
                <div className="hidden lg:block">
                  <p className="text-lg font-medium text-[#2A3F33]">
                    {portalMeta.loginTitle}
                  </p>
                  <h1 className="font-display text-[32px] font-extrabold leading-tight tracking-tight text-[#174C38]">
                    {portalMeta.loginTitleBrand}
                  </h1>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[#66766D]">
                  {portalMeta.loginSubtitle}
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display text-2xl lg:text-[28px] font-bold tracking-tight text-[#0E1E16]">
                  Reset Kata Sandi
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[#66766D]">
                  Masukkan email terdaftar untuk menerima tautan pemulihan kata
                  sandi {portalMeta.loginTitleBrand}.
                </p>
              </>
            )}
          </div>

          {!isSupabaseConfigured && (
            <Alert
              tone="warning"
              title="Supabase Belum Dikonfigurasi"
              className="mt-3 py-2.5"
            >
              Variabel <code>VITE_SUPABASE_URL</code> dan{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> belum diatur.
            </Alert>
          )}

          {errorMsg && (
            <Alert tone="danger" className="mt-3 py-2 text-xs">
              {errorMsg}
            </Alert>
          )}

          {successMsg && (
            <Alert tone="healthy" className="mt-3 py-2 text-xs">
              {successMsg}
            </Alert>
          )}

          <form
            noValidate
            onSubmit={handleSubmit}
            className="mt-4 lg:mt-5 space-y-3 lg:space-y-3.5"
          >
            <Input
              name="email"
              type="email"
              required
              aria-label="Email"
              autoComplete="username"
              placeholder={portalMeta.emailPlaceholder}
              leftElement={<Mail className="h-4 w-4" />}
              value={email}
              error={fieldErrors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
            />

            {mode !== 'forgot' && (
              <div>
                <Input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  aria-label="Kata Sandi"
                  minLength={6}
                  autoComplete="current-password"
                  placeholder="Kata sandi"
                  leftElement={<Lock className="h-4 w-4" />}
                  value={password}
                  error={fieldErrors.password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                  }}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? 'Sembunyikan kata sandi'
                          : 'Tampilkan kata sandi'
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#718078] hover:bg-[#EFF1EC] hover:text-[#18231D] transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  }
                />

                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#5E6D64] select-none cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setRememberMe(next);
                        if (!next) {
                          void clearRememberedCredentials();
                          try {
                            void navigator.credentials?.preventSilentAccess?.();
                          } catch {
                            // Ignore unsupported browser error
                          }
                        }
                      }}
                      className="h-4 w-4 rounded border-[#CBD4C8] accent-[#174C38] cursor-pointer"
                    />
                    <span>Ingat saya</span>
                  </label>
                  <Link
                    to={`/forgot-password?portal=${portal}`}
                    className="text-xs font-semibold text-[#174C38] hover:underline"
                  >
                    Lupa kata sandi?
                  </Link>
                </div>
              </div>
            )}

            <Button
              type="submit"
              isLoading={isSubmitting}
              className="w-full rounded-xl bg-[#174C38] hover:bg-[#123D2D] shadow-[0_8px_20px_-6px_rgba(23,76,56,0.45)]"
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {mode === 'login' ? portalMeta.submitLabel : 'Kirim Tautan Reset'}
            </Button>
          </form>

          {/* Portal Footer & Switcher Pills matching FarmerAuthView */}
          <div className="mt-5 space-y-3 text-center text-xs text-[#66766D]">
            {mode === 'login' ? (
              <>
                <p className="text-[11px] leading-relaxed text-[#7A8A81]">
                  {portalMeta.footerNotice}
                </p>

                <div className="border-t border-[#E6ECE5] pt-3">
                  <p className="mb-2 text-[11px] font-medium text-[#7A8A81]">
                    Beralih ke portal lain:
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3 py-1.5 text-[11.5px] font-semibold text-[#174C38] transition-colors hover:border-[#174C38]/40 hover:bg-[#EAF4EE]"
                    >
                      <Sprout className="h-3.5 w-3.5" />
                      <span>Portal Petani</span>
                    </Link>
                    {portal === 'admin' ? (
                      <Link
                        to="/super-admin/login"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3 py-1.5 text-[11.5px] font-semibold text-[#174C38] transition-colors hover:border-[#174C38]/40 hover:bg-[#EAF4EE]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Super Admin</span>
                      </Link>
                    ) : (
                      <Link
                        to="/admin/login"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3 py-1.5 text-[11.5px] font-semibold text-[#174C38] transition-colors hover:border-[#174C38]/40 hover:bg-[#EAF4EE]"
                      >
                        <Building2 className="h-3.5 w-3.5" />
                        <span>Portal Dinas / PPL</span>
                      </Link>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <Link
                to={portalMeta.loginPath}
                className="font-semibold text-[#174C38] underline underline-offset-2 hover:text-[#123D2D]"
              >
                Kembali ke halaman masuk
              </Link>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
