import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { recordAuthSecurityEvent } from '@/services/siteAnalyticsService';
import { INDONESIA_AGRICULTURE_REGIONS } from '@/data/regions';
import { FarmerAuthView } from './FarmerAuthView';
import {
  clearRememberedCredentials,
  loadRememberedCredentials,
  readRememberedEmailSync,
  saveRememberedCredentials,
} from '@/services/rememberedLoginStorage';

export type AuthMode = 'login' | 'register' | 'forgot';
export type AuthPortal = 'farmer' | 'admin' | 'super_admin';

const PORTAL_META: Record<
  AuthPortal,
  {
    badgeLabel: string;
    loginTitle: string;
    loginSubtitle: string;
    emailPlaceholder: string;
    submitLabel: string;
    defaultRedirect: string;
    loginPath: string;
    demoHeading: string;
    demoDescription: string;
    demoButtonLabel: string;
  }
> = {
  farmer: {
    badgeLabel: 'Portal Petani',
    loginTitle: 'Masuk ke PANENPULSE',
    loginSubtitle:
      'Masuk untuk menyimpan riwayat diagnosis dan mengelola kebun.',
    emailPlaceholder: 'nama@contoh.com',
    submitLabel: 'Masuk',
    defaultRedirect: '/dashboard',
    loginPath: '/login',
    demoHeading: 'Coba Langsung dengan Akun Demo',
    demoDescription:
      'Jelajahi Dashboard Petani, AI Diagnosis, dan Kebun 3D tanpa registrasi.',
    demoButtonLabel: 'Masuk Demo Petani',
  },
  admin: {
    badgeLabel: 'Portal Dinas / Badan Pertanian & PPL',
    loginTitle: 'Masuk Dinas Pertanian',
    loginSubtitle:
      'Masuk dengan akun resmi Dinas Pertanian atau PPL untuk memantau kebun wilayah, kurasi scan AI, dan peringatan dini.',
    emailPlaceholder: 'dinas@pertanian.go.id',
    submitLabel: 'Masuk Portal Dinas / PPL',
    defaultRedirect: '/admin',
    loginPath: '/admin/login',
    demoHeading: 'Akses Uji Coba Dinas / PPL',
    demoDescription:
      'Masuk langsung ke sandbox Portal Dinas Pertanian & PPL tanpa registrasi.',
    demoButtonLabel: 'Masuk Demo Dinas / PPL',
  },
  super_admin: {
    badgeLabel: 'Portal Super Admin',
    loginTitle: 'Masuk Super Admin',
    loginSubtitle:
      'Akses terbatas untuk pengelolaan peran pengguna, pendaftaran unit Dinas Pertanian, registri model AI, dan audit keamanan.',
    emailPlaceholder: 'superadmin@panenpulse.id',
    submitLabel: 'Masuk Portal Super Admin',
    defaultRedirect: '/super-admin',
    loginPath: '/super-admin/login',
    demoHeading: 'Akses Uji Coba Super Admin',
    demoDescription:
      'Masuk langsung ke sandbox Portal Super Admin untuk tata kelola sistem.',
    demoButtonLabel: 'Masuk Demo Super Admin',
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
  portal = 'admin',
}: {
  mode: AuthMode;
  portal?: AuthPortal;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const effectivePortal =
    mode === 'forgot'
      ? resolvePortalParam(searchParams.get('portal'), portal)
      : portal;
  const portalMeta = PORTAL_META[effectivePortal];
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
  const [fullName, setFullName] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>(
    INDONESIA_AGRICULTURE_REGIONS[0]?.label ?? 'Banyumas, Jawa Tengah'
  );
  const [customRegion, setCustomRegion] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  const title =
    mode === 'login'
      ? portalMeta.loginTitle
      : mode === 'register'
        ? 'Daftar Akun Petani'
        : 'Reset Kata Sandi';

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
        'Layanan autentikasi Supabase belum dikonfigurasi pada environment (.env). Anda tetap dapat menjelajahi fitur publik.'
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
            actorRole: effectivePortal,
            portal: effectivePortal,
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
          actorRole: effectivePortal,
          portal: effectivePortal,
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
      } else if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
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
        setSuccessMsg(
          `Pendaftaran berhasil untuk wilayah ${resolvedRegion}. Silakan periksa email Anda untuk verifikasi akun sebelum masuk.`
        );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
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

  return (
    <div className="min-h-screen bg-[#F7F8F5] px-4 py-10 sm:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo to="/" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718078] hover:text-[#18231D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Beranda
          </Link>
        </div>

        <Card>
          {mode === 'login' && effectivePortal !== 'farmer' && (
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#CBEAD6] bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#174C38]">
              {effectivePortal === 'super_admin' ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Building2 className="h-3.5 w-3.5" />
              )}
              <span>{portalMeta.badgeLabel}</span>
            </div>
          )}

          <h1 className="font-display text-2xl font-semibold text-[#18231D]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-[#718078]">
            {mode === 'login'
              ? portalMeta.loginSubtitle
              : mode === 'register'
                ? 'Buat akun gratis untuk mencatat kondisi tanaman tomat Anda.'
                : 'Masukkan email terdaftar untuk menerima tautan reset sandi.'}
          </p>

          {!isSupabaseConfigured && (
            <Alert tone="warning" title="Supabase Belum Dikonfigurasi" className="mt-4">
              Variabel <code>VITE_SUPABASE_URL</code> dan{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> belum diatur. Fitur akun
              memerlukan proyek Supabase aktif.
            </Alert>
          )}

          {mode === 'login' && redirectTarget.startsWith('/diagnosis') && (
            <Alert tone="info" className="mt-4">
              Masuk ke akun Anda terlebih dahulu untuk melanjutkan pemindaian
              daun tomat dengan AI Diagnosis.
            </Alert>
          )}

          {errorMsg && (
            <Alert tone="danger" className="mt-4">
              {errorMsg}
            </Alert>
          )}

          {successMsg && (
            <Alert tone="healthy" className="mt-4">
              {successMsg}
            </Alert>
          )}

          <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <Input
                  label="Nama Lengkap"
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso"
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
                  <label className="mb-1.5 block text-xs font-medium text-[#37463E]">
                    Wilayah / Kabupaten Kebun
                  </label>
                  <select
                    value={selectedRegion}
                    onChange={(e) => {
                      setSelectedRegion(e.target.value);
                      if (fieldErrors.region) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          region: undefined,
                        }));
                      }
                    }}
                    className="w-full rounded-2xl border border-[#DCE2DA] bg-[#F8F9F7] px-3.5 py-2.5 text-sm text-[#18231D] focus:border-[#174C38] focus:bg-white focus:outline-none"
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
                  {selectedRegion === '__custom__' && (
                    <div className="mt-2">
                      <Input
                        label="Ketik Nama Kabupaten / Kota & Provinsi"
                        type="text"
                        placeholder="Contoh: Temanggung, Jawa Tengah"
                        value={customRegion}
                        error={fieldErrors.region}
                        onChange={(e) => {
                          setCustomRegion(e.target.value);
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
                  <p className="mt-1 text-[11px] text-[#718078]">
                    Wilayah digunakan untuk menghubungkan kebun Anda dengan
                    pemantauan &amp; peringatan dini Dinas Pertanian setempat.
                  </p>
                </div>
              </>
            )}

            <Input
              label="Email"
              name="email"
              type="email"
              required
              autoComplete={mode === 'login' ? 'username' : 'email'}
              placeholder={portalMeta.emailPlaceholder}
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
                  label="Kata Sandi"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 6}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  placeholder={
                    mode === 'register'
                      ? 'Minimal 8 karakter'
                      : 'Minimal 6 karakter'
                  }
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
                      title={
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
                      to={
                        effectivePortal === 'farmer'
                          ? '/forgot-password'
                          : `/forgot-password?portal=${effectivePortal}`
                      }
                      className="text-xs font-medium text-[#174C38] hover:underline"
                    >
                      Lupa kata sandi?
                    </Link>
                  </div>
                )}

                {mode === 'register' && (
                  <div className="mt-2.5 rounded-2xl border border-[#E6E8E3] bg-[#F7F8F5] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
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
              className="w-full"
              size="lg"
            >
              {mode === 'login'
                ? portalMeta.submitLabel
                : mode === 'register'
                  ? 'Daftar Sekarang'
                  : 'Kirim Tautan Reset'}
            </Button>
          </form>

          {mode !== 'forgot' && (
            <div className="mt-5 space-y-3.5">
              <div className="flex items-center gap-3.5 py-0.5">
                <span className="h-px flex-1 bg-[#DCE4DA]" />
                <span className="text-[11px] font-medium tracking-wide text-[#7A8A81]">
                  atau akses instan
                </span>
                <span className="h-px flex-1 bg-[#DCE4DA]" />
              </div>

              <div className="rounded-2xl border border-[#CBEAD6] bg-[#F4FAF6] p-3.5 space-y-2.5">
                {mode === 'login' && effectivePortal === 'farmer' ? (
                  <>
                    <div>
                      <p className="text-xs font-semibold text-[#18231D]">
                        Coba Langsung dengan Akun Demo (3 Portal)
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#5E6D64]">
                        Pilih peran untuk mencoba Portal Petani, Portal Dinas
                        Pertanian / PPL, atau Portal Super Admin tanpa
                        registrasi.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]"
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
                        className="w-full rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]"
                        onClick={() => {
                          signInAsDemoAdmin();
                          navigate('/admin', { replace: true });
                        }}
                      >
                        Demo Dinas / PPL
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full rounded-xl border-[#174C38]/30 bg-[#174C38] font-semibold text-white hover:bg-[#123D2D]"
                        onClick={() => {
                          signInAsDemoSuperAdmin();
                          navigate('/super-admin', { replace: true });
                        }}
                      >
                        Super Admin
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-xs font-semibold text-[#18231D]">
                        {portalMeta.demoHeading}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#5E6D64]">
                        {portalMeta.demoDescription}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={
                        effectivePortal === 'super_admin'
                          ? 'w-full rounded-xl border-[#174C38]/30 bg-[#174C38] font-semibold text-white hover:bg-[#123D2D]'
                          : 'w-full rounded-xl border-[#174C38]/30 bg-white font-semibold text-[#174C38] hover:bg-[#E8F5EE]'
                      }
                      onClick={() => {
                        if (effectivePortal === 'super_admin') {
                          signInAsDemoSuperAdmin();
                          navigate('/super-admin', { replace: true });
                        } else if (effectivePortal === 'admin') {
                          signInAsDemoAdmin();
                          navigate('/admin', { replace: true });
                        } else {
                          signInAsDemo();
                          navigate('/dashboard', { replace: true });
                        }
                      }}
                    >
                      {portalMeta.demoButtonLabel}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2 border-t border-[#E3E7DF] pt-4 text-center text-xs text-[#718078]">
            {mode === 'login' && effectivePortal === 'farmer' && (
              <p>
                Belum punya akun?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[#174C38] hover:underline"
                >
                  Daftar di sini
                </Link>
              </p>
            )}
            {mode === 'login' && effectivePortal === 'admin' && (
              <>
                <p className="leading-relaxed">
                  Akun resmi Dinas Pertanian &amp; PPL didaftarkan oleh Super
                  Admin melalui menu Pengguna &amp; Peran.
                </p>
                <p>
                  Bukan petugas dinas?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-[#174C38] hover:underline"
                  >
                    Masuk sebagai Petani
                  </Link>
                </p>
              </>
            )}
            {mode === 'login' && effectivePortal === 'super_admin' && (
              <>
                <p className="leading-relaxed">
                  Halaman khusus administrator sistem PANENPULSE.
                </p>
                <p>
                  <Link
                    to="/login"
                    className="font-semibold text-[#174C38] hover:underline"
                  >
                    Kembali ke Login Petani
                  </Link>
                </p>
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
                    className="font-semibold text-[#174C38] hover:underline"
                  >
                    Masuk di sini
                  </Link>
                </p>
              </>
            )}
            {mode === 'forgot' && (
              <Link
                to={portalMeta.loginPath}
                className="font-semibold text-[#174C38] hover:underline"
              >
                Kembali ke halaman masuk
              </Link>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
