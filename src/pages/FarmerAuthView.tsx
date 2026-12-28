import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Circle,
  CloudSun,
  Eye,
  EyeOff,
  Home,
  Lock,
  Mail,
  MapPin,
  ScanLine,
  ShieldCheck,
  Sprout,
  User,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { INDONESIA_AGRICULTURE_REGIONS } from '@/data/regions';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { ensureFarmerProfile } from '@/services/profileService';
import { savePendingOAuthRegion } from '@/lib/locationOnboarding';
import { recordAuthSecurityEvent } from '@/services/siteAnalyticsService';
import {
  clearRememberedCredentials,
  loadRememberedCredentials,
  readRememberedEmailSync,
  saveRememberedCredentials,
} from '@/services/rememberedLoginStorage';

export type AuthMode = 'login' | 'register' | 'forgot';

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

function resolveSafeRedirectPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  return trimmed;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}

const FEATURE_HIGHLIGHTS = [
  { icon: ScanLine, label: 'Deteksi daun instan' },
  { icon: Sprout, label: 'Pemetaan kebun 3D' },
  { icon: CloudSun, label: 'Pantau cuaca kebun' },
];

export function FarmerAuthView({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const explicitRedirect = searchParams.get('redirect');
  const redirectTarget = resolveSafeRedirectPath(explicitRedirect);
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
  const [fullName, setFullName] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>(
    INDONESIA_AGRICULTURE_REGIONS[0]?.label ?? 'Banyumas, Jawa Tengah'
  );
  const [customRegion, setCustomRegion] = useState('');
  const [regionTouched, setRegionTouched] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    region?: string;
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
  }, [mode]);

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
  }, [user, isAdmin, isSuperAdmin, isLoading, mode, navigate, explicitRedirect, redirectTarget]);

  const passwordChecks = [
    { id: 'length', label: 'Minimal 8 karakter', met: password.length >= 8 },
    {
      id: 'case',
      label: 'Huruf Besar & Kecil',
      met: /[A-Z]/.test(password) && /[a-z]/.test(password),
    },
    { id: 'number', label: 'Angka', met: /\d/.test(password) },
    { id: 'symbol', label: 'Simbol (@, #, !)', met: /[^A-Za-z0-9]/.test(password) },
  ];
  const isRegisterPasswordValid = passwordChecks.every((item) => item.met);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg(
        'Login Google memerlukan konfigurasi Supabase aktif pada environment.'
      );
      return;
    }

    setIsGoogleLoading(true);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
      const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
      if (supabaseUrl && supabaseAnon) {
        const settingsRes = await fetch(
          `${supabaseUrl.replace(/\/$/, '')}/auth/v1/settings`,
          {
            headers: { apikey: supabaseAnon },
          }
        );
        if (settingsRes.ok) {
          const settings = (await settingsRes.json()) as {
            external?: { google?: boolean };
          };
          if (settings.external?.google === false) {
            setErrorMsg(
              'Login Google belum diaktifkan di Supabase Dashboard (Authentication → Providers → Google). Sementara silakan masuk dengan Email atau Akses Cepat Demo.'
            );
            setIsGoogleLoading(false);
            return;
          }
        }
      }

      const resolvedRegisterRegion =
        mode === 'register' && regionTouched
          ? selectedRegion === '__custom__'
            ? customRegion.trim()
            : selectedRegion.trim()
          : '';
      savePendingOAuthRegion(resolvedRegisterRegion);

      const targetUrl = `${window.location.origin}${redirectTarget}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: targetUrl,
        },
      });
      if (error) throw error;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memulai autentikasi Google. Pastikan provider Google aktif di Supabase.'
      );
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const nextErrors: {
      fullName?: string;
      region?: string;
      email?: string;
      password?: string;
    } = {};

    const resolvedRegion =
      selectedRegion === '__custom__'
        ? customRegion.trim()
        : selectedRegion.trim();

    if (mode === 'register' && !fullName.trim()) {
      nextErrors.fullName = 'Nama lengkap belum diisi.';
    }
    if (mode === 'register' && !resolvedRegion) {
      nextErrors.region = 'Pilih atau ketik wilayah kebun Anda.';
    }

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
    } else if (mode === 'register') {
      if (!password) {
        nextErrors.password = 'Kata sandi belum diisi.';
      } else if (!isRegisterPasswordValid) {
        nextErrors.password =
          'Kata sandi belum memenuhi semua persyaratan di bawah.';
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
            actorRole: 'farmer',
            portal: 'farmer',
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
          actorRole: 'farmer',
          portal: 'farmer',
          eventType: 'login_success',
          details: 'Masuk via /login',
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
      } else if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              default_location: resolvedRegion,
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          await ensureFarmerProfile(
            data.session.user.id,
            fullName.trim(),
            resolvedRegion
          ).catch(() => {});
          navigate(redirectTarget, { replace: true });
          return;
        }
        setSuccessMsg(
          `Pendaftaran berhasil untuk wilayah ${resolvedRegion}. Silakan periksa email Anda untuk verifikasi akun sebelum masuk.`
        );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/login`,
          }
        );
        if (error) throw error;
        setSuccessMsg(
          'Tautan pemulihan kata sandi telah dikirim jika email terdaftar.'
        );
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi.';
      const lower = rawMsg.toLowerCase();
      if (lower.includes('already registered') || lower.includes('already exists')) {
        setErrorMsg(
          'Email ini sudah terdaftar di sistem (mungkin dari Login Google atau pendaftaran sebelumnya). Silakan langsung masuk lewat halaman Login, klik Masuk dengan Google, atau gunakan email lain untuk testing akun baru.'
        );
      } else if (lower.includes('invalid login credentials')) {
        setErrorMsg(
          'Email atau kata sandi belum cocok. Jika sebelumnya masuk dengan Google, gunakan tombol Masuk dengan Google atau reset sandi.'
        );
      } else if (lower.includes('email not confirmed')) {
        setErrorMsg(
          'Email Anda belum diverifikasi. Silakan buka kotak masuk email Anda lalu klik tautan konfirmasi.'
        );
      } else {
        setErrorMsg(rawMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[radial-gradient(circle_at_top_left,#E3F3E9_0%,#F4F8F5_42%,#EAF4EE_100%)] flex flex-col lg:items-center lg:justify-center lg:p-6">
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col lg:flex-none lg:grid lg:grid-cols-12 lg:overflow-hidden lg:rounded-[30px] lg:border lg:border-[#D9E6DA] lg:bg-white lg:shadow-[0_24px_64px_-18px_rgba(16,40,28,0.16)]">
        {/* Desktop Left Showcase Panel (Botanical Theme) */}
        <section className="relative hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between overflow-hidden bg-gradient-to-br from-[#F4FAF6] via-[#E9F5ED] to-[#D9EDE0]">
          {/* Subtle decorative orbit arc matching clean split aesthetic */}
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

          {/* Floating botanical icon pills along arc */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-9 top-24 flex h-11 w-11 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#174C38] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <ScanLine className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-4 top-52 flex h-11 w-11 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#1D9A5C] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <Sprout className="h-5 w-5" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-14 top-76 flex h-10 w-10 items-center justify-center rounded-full border border-white/90 bg-white/92 text-[#0D9488] shadow-[0_10px_24px_rgba(23,76,56,0.1)]"
          >
            <CloudSun className="h-4.5 w-4.5" />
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
              Pantau Kebun Tomat,
              <br />
              Lebih Mudah,
              <br />
              <span className="text-[#174C38]">Lebih Pasti!</span>
            </h2>

            <div className="mt-4 h-1 w-10 rounded-full bg-[#174C38]" />

            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#4E6357]">
              Platform cerdas kebun tomat Indonesia: deteksi gejala daun dengan
              AI lokal, petakan petak kebun 3D, dan pantau risiko cuaca harian.
            </p>

            <div className="mt-7 grid max-w-md grid-cols-3 gap-3">
              {FEATURE_HIGHLIGHTS.map((item) => {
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

          {/* Softly tinted greenhouse bottom visual blended seamlessly into the left panel */}
          <div className="relative mt-4 h-44 w-full overflow-hidden">
            <img
              src="/images/tomato-greenhouse-hd.jpg"
              alt="Greenhouse tanaman tomat PANENPULSE"
              className="h-full w-full object-cover object-center opacity-50 mix-blend-multiply"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#DCEFE2] via-[#DCEFE2]/30 to-[#174C38]/20" />
          </div>
        </section>

        {/* Mobile Compact Mint Banner Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#D8EDE0] via-[#E8F5ED] to-[#CCE6D5] px-5 pt-3.5 pb-8 lg:hidden">
          <img
            src="/images/greenhouse-card.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-22 mix-blend-multiply"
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
            Pantau Kebun Tomat, Lebih Mudah, Lebih Pasti!
          </p>
        </div>

        {/* Right Form Panel (Desktop) / Rounded Overlapping Sheet (Mobile) */}
        <main className="relative z-10 -mt-5 flex-1 rounded-t-[26px] bg-white px-5 pt-4 pb-5 shadow-[0_-10px_28px_rgba(16,40,28,0.08)] sm:px-8 lg:col-span-6 lg:mt-0 lg:flex-none lg:rounded-none lg:px-10 lg:py-9 lg:shadow-none xl:px-12 flex flex-col justify-start lg:justify-center">
          {/* Top-right Collapsible Demo Switcher */}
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
                        Coba instan tanpa daftar akun (3 Portal):
                      </p>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full whitespace-nowrap rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]"
                          onClick={() => {
                            signInAsDemo();
                            navigate(redirectTarget, { replace: true });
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
                            signInAsDemoAdmin();
                            navigate('/admin', { replace: true });
                          }}
                        >
                          Demo Dinas / PPL
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="w-full whitespace-nowrap rounded-xl bg-[#174C38] font-semibold text-white hover:bg-[#123D2D] sm:col-span-2"
                          onClick={() => {
                            signInAsDemoSuperAdmin();
                            navigate('/super-admin', { replace: true });
                          }}
                        >
                          Demo Super Admin
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Heading */}
          <div>
            {mode === 'login' ? (
              <>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0E1E16] lg:hidden">
                  Selamat Datang
                </h1>
                <div className="hidden lg:block">
                  <p className="text-lg font-medium text-[#2A3F33]">
                    Selamat Datang di
                  </p>
                  <h1 className="font-display text-[32px] font-extrabold leading-tight tracking-tight text-[#174C38]">
                    PANENPULSE
                  </h1>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[#66766D]">
                  Masuk untuk memantau kebun, daun, dan tanaman tomat Anda.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display text-2xl lg:text-[28px] font-bold tracking-tight text-[#0E1E16]">
                  {mode === 'register'
                    ? 'Daftar Akun Petani'
                    : 'Reset Kata Sandi'}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[#66766D]">
                  {mode === 'register'
                    ? 'Buat akun gratis untuk mencatat kondisi tanaman tomat Anda.'
                    : 'Masukkan email terdaftar untuk menerima tautan reset sandi.'}
                </p>
              </>
            )}
          </div>

          {!isSupabaseConfigured && (
            <Alert tone="warning" title="Supabase Belum Dikonfigurasi" className="mt-2.5 lg:mt-3.5 py-2.5">
              Variabel <code>VITE_SUPABASE_URL</code> dan{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> belum diatur.
            </Alert>
          )}

          {mode === 'login' && redirectTarget.startsWith('/diagnosis') && (
            <Alert tone="info" className="mt-2.5 lg:mt-3.5 py-2 text-xs">
              Masuk terlebih dahulu untuk melanjutkan pemindaian daun tomat.
            </Alert>
          )}

          {errorMsg && (
            <Alert tone="danger" className="mt-2.5 lg:mt-3.5 py-2 text-xs">
              {errorMsg}
            </Alert>
          )}

          {successMsg && (
            <Alert tone="healthy" className="mt-2.5 lg:mt-3.5 py-2 text-xs">
              {successMsg}
            </Alert>
          )}

          <form noValidate onSubmit={handleSubmit} className="mt-3.5 lg:mt-5 space-y-2.5 lg:space-y-3.5">
            {mode === 'register' && (
              <>
                <Input
                  type="text"
                  required
                  aria-label="Nama Lengkap"
                  placeholder="Nama lengkap"
                  leftElement={<User className="h-4 w-4" />}
                  value={fullName}
                  error={fieldErrors.fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        fullName: undefined,
                      }));
                    }
                  }}
                />

                <div>
                  <div className="relative flex items-center">
                    <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#718078]" />
                    <select
                      aria-label="Wilayah / Kabupaten Kebun"
                      value={selectedRegion}
                      onChange={(e) => {
                        setSelectedRegion(e.target.value);
                        setRegionTouched(true);
                        if (fieldErrors.region) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            region: undefined,
                          }));
                        }
                      }}
                      className="h-11 w-full rounded-xl border border-[#DCE4DA] bg-[#F8FAF7] pl-10 pr-3.5 text-sm text-[#18231D] focus:border-[#174C38] focus:bg-white focus:outline-none"
                    >
                      {INDONESIA_AGRICULTURE_REGIONS.map((region) => (
                        <option key={region.id} value={region.label}>
                          {region.label}
                        </option>
                      ))}
                      <option value="__custom__">
                        Wilayah Lainnya (ketik manual)
                      </option>
                    </select>
                  </div>
                  {selectedRegion === '__custom__' && (
                    <div className="mt-2">
                      <Input
                        type="text"
                        aria-label="Ketik Kabupaten / Kota & Provinsi"
                        placeholder="Contoh: Temanggung, Jawa Tengah"
                        leftElement={<MapPin className="h-4 w-4" />}
                        value={customRegion}
                        error={fieldErrors.region}
                        onChange={(e) => {
                          setCustomRegion(e.target.value);
                          setRegionTouched(true);
                          if (fieldErrors.region) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              region: undefined,
                            }));
                          }
                        }}
                      />
                    </div>
                  )}
                  {selectedRegion !== '__custom__' && fieldErrors.region && (
                    <p className="mt-1 text-xs text-[#C6423F]">
                      {fieldErrors.region}
                    </p>
                  )}
                </div>
              </>
            )}

            <Input
              name="email"
              type="email"
              required
              aria-label="Email"
              autoComplete={mode === 'login' ? 'username' : 'email'}
              placeholder="Email"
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
                  minLength={mode === 'register' ? 8 : 6}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  placeholder={
                    mode === 'register'
                      ? 'Kata sandi (minimal 8 karakter)'
                      : 'Kata sandi'
                  }
                  leftElement={<Lock className="h-4 w-4" />}
                  value={password}
                  error={fieldErrors.password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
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

                {mode === 'login' && (
                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-[#4E6357] select-none cursor-pointer">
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
                      to="/forgot-password"
                      className="text-xs font-semibold text-[#174C38] hover:underline"
                    >
                      Lupa kata sandi?
                    </Link>
                  </div>
                )}

                {mode === 'register' && (
                  <div className="mt-2.5 rounded-2xl border border-[#E6E8E3] bg-[#F7F8F5] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {passwordChecks.map((rule) => (
                        <div
                          key={rule.id}
                          className={`inline-flex items-center gap-1.5 text-xs transition-colors ${
                            rule.met
                              ? 'font-medium text-[#174C38]'
                              : 'text-[#718078]'
                          }`}
                        >
                          {rule.met ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#174C38]" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-[#9AA49D]" />
                          )}
                          <span>{rule.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <Button
              type="submit"
              isLoading={isSubmitting}
              className="w-full rounded-xl bg-[#174C38] hover:bg-[#123D2D] shadow-[0_8px_20px_-6px_rgba(23,76,56,0.45)]"
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {mode === 'login'
                ? 'Masuk ke Akun'
                : mode === 'register'
                  ? 'Daftar Sekarang'
                  : 'Kirim Tautan Reset'}
            </Button>
          </form>

          {mode !== 'forgot' && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3.5 py-0.5">
                <span className="h-px flex-1 bg-[#DCE4DA]" />
                <span className="text-[11px] font-medium tracking-wide text-[#7A8A81]">
                  atau
                </span>
                <span className="h-px flex-1 bg-[#DCE4DA]" />
              </div>

              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={() => void handleGoogleSignIn()}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#D8E1D6] bg-white px-4 text-sm font-semibold text-[#18231D] shadow-[0_2px_8px_rgba(16,40,28,0.05)] transition-all hover:border-[#BFD0BD] hover:bg-[#F7FAF6] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                <GoogleIcon />
                <span>
                  {isGoogleLoading
                    ? 'Menghubungkan ke Google...'
                    : 'Masuk dengan Google'}
                </span>
              </button>
            </div>
          )}

          {/* Switch mode */}
          <div className="mt-4 lg:mt-5 space-y-3 text-center text-xs text-[#66766D]">
            {mode === 'login' && (
              <>
                <p>
                  Belum punya akun?{' '}
                  <Link
                    to="/register"
                    className="font-semibold text-[#174C38] underline underline-offset-2 hover:text-[#123D2D]"
                  >
                    Daftar Sekarang
                  </Link>
                </p>

                <div className="border-t border-[#E6ECE5] pt-3">
                  <p className="mb-2 text-[11px] font-medium text-[#7A8A81]">
                    Masuk sebagai petugas atau pengelola sistem:
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link
                      to="/admin/login"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3 py-1.5 text-[11.5px] font-semibold text-[#174C38] transition-colors hover:border-[#174C38]/40 hover:bg-[#EAF4EE]"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      <span>Portal Dinas / PPL</span>
                    </Link>
                    <Link
                      to="/super-admin/login"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E2D6] bg-[#F5FAF6] px-3 py-1.5 text-[11.5px] font-semibold text-[#174C38] transition-colors hover:border-[#174C38]/40 hover:bg-[#EAF4EE]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Super Admin</span>
                    </Link>
                  </div>
                </div>
              </>
            )}
            {mode === 'register' && (
              <>
                <p className="text-[11px] leading-relaxed text-[#7A8A81]">
                  Dengan mendaftar, Anda menyetujui{' '}
                  <Link
                    to="/syarat-ketentuan"
                    className="font-medium text-[#174C38] underline underline-offset-2"
                  >
                    Syarat &amp; Ketentuan
                  </Link>{' '}
                  serta{' '}
                  <Link
                    to="/kebijakan-privasi"
                    className="font-medium text-[#174C38] underline underline-offset-2"
                  >
                    Kebijakan Privasi
                  </Link>{' '}
                  PANENPULSE.
                </p>
                <p>
                  Sudah punya akun?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-[#174C38] underline underline-offset-2 hover:text-[#123D2D]"
                  >
                    Masuk di sini
                  </Link>
                </p>
              </>
            )}
            {mode === 'forgot' && (
              <Link
                to="/login"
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
