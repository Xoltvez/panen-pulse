import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  fetchUserMonitoringSecurityReport,
  formatWibDateTime,
  TELEMETRY_UPDATE_EVENT,
  type AuthSecurityEventType,
  type UserMonitoringSecurityReport,
} from '@/services/siteAnalyticsService';
import { exportAuditLogsCsv } from '@/services/superAdminService';
import type {
  AdminAuditCategory,
  AdminAuditLogItem,
  AdminFarmerItem,
  AgriculturalAgencyItem,
  UserRole,
} from '@/types/domain';
import { cn, formatIndonesianDate } from '@/lib/utils';

type SecurityHubTab = 'monitoring' | 'audit' | 'security';

interface SuperAdminSecurityHubProps {
  users: AdminFarmerItem[];
  agencies: AgriculturalAgencyItem[];
  auditLogs: AdminAuditLogItem[];
  onRefreshCore: () => Promise<void>;
  onFeedback: (banner: { type: 'success' | 'error'; message: string }) => void;
}

const RLS_SECURITY_TABLES = [
  {
    table: 'farmer_profiles',
    scope: 'Pemilik akun, Dinas (wilayah kerja) & Super Admin',
    policy: '3-Role Non-Recursive RLS',
  },
  {
    table: 'farms & plants',
    scope: 'Petani pemilik, Dinas sesuai kabupaten & Super Admin',
    policy: 'Regional Scope Guard',
  },
  {
    table: 'diagnoses & diagnosis_reviews',
    scope: 'Petani pemilik + Kurasi PPL wilayah + Super Admin',
    policy: 'Curation Isolation',
  },
  {
    table: 'agricultural_agencies',
    scope: 'Tulis eksklusif Super Admin · Baca terverifikasi',
    policy: 'Super Admin Only Write',
  },
  {
    table: 'model_versions & admin_audit_logs',
    scope: 'Aktivasi model & jejak audit terkunci di Super Admin',
    policy: 'Tamper-Evident Audit',
  },
  {
    table: 'site_analytics & user_session_heartbeats',
    scope: 'Ingesti telemetri terkontrol · Baca eksklusif Super Admin',
    policy: 'Super Admin Telemetry RLS',
  },
];

function getRoleBadge(role: UserRole): { label: string; tone: BadgeTone } {
  if (role === 'super_admin') return { label: 'Super Admin', tone: 'forest' };
  if (role === 'admin') return { label: 'Dinas / PPL', tone: 'healthy' };
  return { label: 'Petani', tone: 'neutral' };
}

function getAuditCategoryMeta(category: AdminAuditCategory): {
  label: string;
  tone: BadgeTone;
} {
  switch (category) {
    case 'role':
      return { label: 'Peran', tone: 'forest' };
    case 'model':
      return { label: 'Model AI', tone: 'healthy' };
    case 'broadcast':
      return { label: 'Peringatan', tone: 'neutral' };
    case 'disease':
      return { label: 'Katalog', tone: 'neutral' };
    default:
      return { label: 'Kurasi AI', tone: 'healthy' };
  }
}

function getAuthEventMeta(type: AuthSecurityEventType): {
  label: string;
  tone: BadgeTone;
} {
  if (type === 'login_success') return { label: 'Login Sukses', tone: 'healthy' };
  if (type === 'login_failed') return { label: 'Login Gagal', tone: 'danger' };
  return { label: 'Logout', tone: 'neutral' };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PA';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function SuperAdminSecurityHub({
  users,
  agencies,
  auditLogs,
  onRefreshCore,
  onFeedback,
}: SuperAdminSecurityHubProps) {
  const [activeTab, setActiveTab] = useState<SecurityHubTab>('monitoring');
  const [report, setReport] = useState<UserMonitoringSecurityReport | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<'all' | AdminAuditCategory>(
    'all'
  );
  // Security event filter
  const [authEventFilter, setAuthEventFilter] = useState<
    'all' | AuthSecurityEventType
  >('all');

  const loadMonitoring = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const data = await fetchUserMonitoringSecurityReport(users, agencies);
        setReport(data);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [users, agencies]
  );

  useEffect(() => {
    void loadMonitoring(false);
  }, [loadMonitoring]);

  useEffect(() => {
    const onUpdate = () => {
      void loadMonitoring(true);
    };
    window.addEventListener(TELEMETRY_UPDATE_EVENT, onUpdate);
    const poll = window.setInterval(() => {
      void loadMonitoring(true);
    }, 30_000);
    return () => {
      window.removeEventListener(TELEMETRY_UPDATE_EVENT, onUpdate);
      window.clearInterval(poll);
    };
  }, [loadMonitoring]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([onRefreshCore(), loadMonitoring(true)]);
    } finally {
      setRefreshing(false);
    }
  };

  const filteredAuditLogs = useMemo(() => {
    if (auditFilter === 'all') return auditLogs;
    return auditLogs.filter((l) => l.category === auditFilter);
  }, [auditLogs, auditFilter]);

  const filteredAuthEvents = useMemo(() => {
    if (!report) return [];
    if (authEventFilter === 'all') return report.recentAuthEvents;
    return report.recentAuthEvents.filter(
      (e) => e.eventType === authEventFilter
    );
  }, [report, authEventFilter]);

  return (
    <div className="space-y-5 min-w-0">
      {/* Top 3-Segment Navigation Switcher (Monitoring Pengguna · Audit Trail · Security Center) */}
      <div className="rounded-2xl border border-[#E6E8E3] bg-white p-1.5 shadow-[0_2px_10px_rgba(16,40,28,0.04)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'monitoring',
                label: 'Monitoring Pengguna',
                icon: Users,
              },
              {
                id: 'audit',
                label: 'Audit Trail',
                icon: ScrollText,
              },
              {
                id: 'security',
                label: 'Security Center',
                icon: ShieldCheck,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-[#174C38] text-white shadow-[0_4px_12px_rgba(23,76,56,0.22)]'
                    : 'text-[#5E6D64] hover:bg-[#F6F7F4] hover:text-[#18231D]'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4',
                    active ? 'text-[#B8E986]' : 'text-[#718078]'
                  )}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {report?.schemaNotice && (
        <Alert tone="warning" title="Mode Heartbeat Lokal Aktif">
          {report.schemaNotice}
        </Alert>
      )}

      {/* ==================== TAB 1: MONITORING PENGGUNA ==================== */}
      {activeTab === 'monitoring' && (
        <div className="space-y-5">
          {/* Section Header + Segarkan Status */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#18231D]">
                Monitoring Pengguna &amp; Sesi Petugas
              </h2>
              <p className="mt-0.5 text-xs text-[#5E6D64]">
                Pemantauan status online berbasis heartbeat, distribusi
                role/wilayah, dan riwayat login/logout · WIB
                {report ? ` · Update: ${report.updatedAtWib}` : ''}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleManualRefresh()}
              leftIcon={
                <RefreshCw
                  className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
                />
              }
            >
              Segarkan Status
            </Button>
          </div>

          {loading && !report ? (
            <div className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <Skeleton className="h-56 rounded-3xl" />
                <Skeleton className="h-56 rounded-3xl" />
              </div>
            </div>
          ) : (
            report && (
              <>
                {/* 4 KPI Cards matching Reference Layout in PanenPulse Emerald Style */}
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <Card className="p-4 sm:p-5 flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                      <Users className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                        Total Akun
                      </p>
                      <p className="mt-0.5 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                        {report.totalAccounts}
                      </p>
                    </div>
                  </Card>

                  <Card className="p-4 sm:p-5 flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                        Pengguna Online
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <p className="font-display text-3xl font-bold tabular-nums text-[#174C38]">
                          {report.onlineUsersCount}
                        </p>
                        <span className="h-2 w-2 rounded-full bg-[#1D9A5C] animate-pulse" />
                      </div>
                    </div>
                  </Card>

                  <Card className="p-4 sm:p-5 flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                      <LogIn className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                        Login Sukses Hari Ini
                      </p>
                      <p className="mt-0.5 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                        {report.loginSuccessToday}
                      </p>
                    </div>
                  </Card>

                  <Card className="p-4 sm:p-5 flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                        Login Gagal Hari Ini
                      </p>
                      <p className="mt-0.5 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                        {report.loginFailedToday}
                      </p>
                    </div>
                  </Card>
                </div>

                {/* 2 Side-by-Side Distribution Cards (Role & Wilayah/Instansi) */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card className="p-5 sm:p-6 space-y-4">
                    <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-[#18231D]">
                      Distribusi Pengguna Berdasarkan Role
                    </h3>
                    <div className="space-y-4">
                      {report.roleDistribution.map((row) => (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-[#18231D]">
                              {row.label}
                            </span>
                            <span className="font-bold tabular-nums text-[#174C38]">
                              {row.count} akun ({row.percentage}%)
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-[#EAECE7]">
                            <div
                              style={{
                                width: `${row.count > 0 ? Math.max(6, row.percentage) : 0}%`,
                              }}
                              className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C] transition-all"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-5 sm:p-6 space-y-4">
                    <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-[#18231D]">
                      Distribusi Pengguna Berdasarkan Wilayah / Instansi
                    </h3>
                    {report.regionDistribution.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-4 text-center text-xs text-[#5E6D64]">
                        Belum ada data wilayah pengguna terdaftar.
                      </p>
                    ) : (
                      <div className="space-y-3.5">
                        {report.regionDistribution.map((row) => (
                          <div key={row.label} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                              <span className="truncate font-semibold text-[#18231D]">
                                {row.label}
                              </span>
                              <span className="shrink-0 font-bold tabular-nums text-[#174C38]">
                                {row.count} akun ({row.percentage}%)
                              </span>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#EAECE7]">
                              <div
                                style={{
                                  width: `${row.count > 0 ? Math.max(6, row.percentage) : 0}%`,
                                }}
                                className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C] transition-all"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>

                {/* Live User Sessions + Recent Login/Logout Activity */}
                <div className="grid gap-5 lg:grid-cols-12">
                  <Card className="p-5 sm:p-6 lg:col-span-7 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#18231D]">
                          Status Sesi Online (Heartbeat)
                        </h3>
                        <p className="text-[11px] text-[#5E6D64]">
                          Akun dianggap Online jika mengirim sinyal heartbeat ≤
                          3 menit terakhir
                        </p>
                      </div>
                      <Badge tone="healthy">
                        {report.onlineUsersCount} online
                      </Badge>
                    </div>

                    <div className="space-y-2.5">
                      {report.userSessions.map((session) => {
                        const roleMeta = getRoleBadge(session.role);
                        return (
                          <div
                            key={session.userId}
                            className="flex flex-col gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] font-display text-xs font-bold text-[#174C38]">
                                {getInitials(session.fullName)}
                                <span
                                  className={cn(
                                    'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white',
                                    session.isOnline
                                      ? 'bg-[#1D9A5C]'
                                      : 'bg-[#A6B2AB]'
                                  )}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate text-xs sm:text-sm font-bold text-[#18231D]">
                                    {session.fullName}
                                  </p>
                                  <Badge tone={roleMeta.tone}>
                                    {roleMeta.label}
                                  </Badge>
                                </div>
                                <p className="truncate text-[11px] text-[#5E6D64]">
                                  {session.region}
                                  {session.currentPath
                                    ? ` · Aktif di ${session.currentPath}`
                                    : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 sm:flex-col sm:items-end">
                              <Badge
                                tone={session.isOnline ? 'healthy' : 'neutral'}
                              >
                                {session.isOnline ? 'Online' : 'Offline'}
                              </Badge>
                              <span className="text-[10px] text-[#718078]">
                                {session.lastSeenAt
                                  ? formatWibDateTime(session.lastSeenAt)
                                  : 'Belum ada sinyal'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>

                  <Card className="p-5 sm:p-6 lg:col-span-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#18231D]">
                          Riwayat Login &amp; Logout
                        </h3>
                        <p className="text-[11px] text-[#5E6D64]">
                          Rekaman autentikasi real-time lintas 3 portal
                        </p>
                      </div>
                      <Badge tone="neutral">
                        {report.recentAuthEvents.length} aksi
                      </Badge>
                    </div>

                    {report.recentAuthEvents.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-6 text-center text-xs text-[#5E6D64]">
                        Belum ada aktivitas login atau logout terekam hari ini.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                        {report.recentAuthEvents.slice(0, 12).map((evt) => {
                          const meta = getAuthEventMeta(evt.eventType);
                          return (
                            <div
                              key={evt.id}
                              className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Badge tone={meta.tone}>{meta.label}</Badge>
                                <span className="text-[10px] text-[#718078]">
                                  {formatWibDateTime(evt.createdAt)}
                                </span>
                              </div>
                              <p className="truncate text-xs font-bold text-[#18231D]">
                                {evt.actorName}
                              </p>
                              <p className="text-[11px] text-[#5E6D64]">
                                Portal: {getRoleBadge(evt.portal).label}
                                {evt.details ? ` · ${evt.details}` : ''}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* ==================== TAB 2: AUDIT TRAIL ==================== */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'role', label: 'Peran' },
                    { id: 'model', label: 'Model AI' },
                    { id: 'broadcast', label: 'Peringatan' },
                    { id: 'curation', label: 'Kurasi AI' },
                    { id: 'disease', label: 'Katalog' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAuditFilter(item.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      auditFilter === item.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-[#F6F7F4] text-[#5E6D64] hover:text-[#18231D]'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  const n = exportAuditLogsCsv(filteredAuditLogs);
                  onFeedback({
                    type: 'success',
                    message: `${n} catatan audit berhasil diunduh (CSV).`,
                  });
                }}
              >
                Ekspor Audit CSV
              </Button>
            </div>
          </Card>

          {filteredAuditLogs.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <ScrollText className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-[#18231D]">
                Belum Ada Catatan Audit
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#5E6D64]">
                Setiap aksi perubahan peran, pembaruan model AI, kurasi scan,
                edit katalog penyakit, dan penerbitan peringatan dini otomatis
                terekam di sini.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {filteredAuditLogs.map((log) => {
                const cat = getAuditCategoryMeta(log.category);
                const actorRoleMeta = getRoleBadge(log.actorRole);
                return (
                  <Card key={log.id} className="p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={cat.tone}>{cat.label}</Badge>
                          <span className="font-display text-sm font-bold text-[#18231D]">
                            {log.action}
                          </span>
                          <Badge tone={actorRoleMeta.tone}>
                            {actorRoleMeta.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#5E6D64]">
                          Aktor: <strong>{log.actorName}</strong> · Target:{' '}
                          <strong>{log.targetLabel}</strong>
                          {log.details ? ` · ${log.details}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#718078]">
                        {formatIndonesianDate(log.createdAt)}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: SECURITY CENTER ==================== */}
      {activeTab === 'security' && (
        <div className="space-y-5">
          {/* 3 Security Posture KPI Cards */}
          <div className="grid gap-3.5 sm:grid-cols-3">
            <Card className="p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Isolasi 3 Portal RLS
                </p>
                <p className="mt-2 font-display text-xl font-bold text-[#174C38]">
                  Aktif &amp; Terisolasi
                </p>
                <p className="mt-1 text-xs text-[#5E6D64]">
                  Petani, Dinas Wilayah, dan Super Admin terpisah di level SQL
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <Lock className="h-5 w-5" />
              </div>
            </Card>

            <Card className="p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Gagal Login (24 Jam)
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <p className="font-display text-2xl font-bold tabular-nums text-[#18231D]">
                    {report?.failedLogins24h ?? 0}
                  </p>
                  <Badge
                    tone={
                      (report?.failedLogins24h ?? 0) >= 5 ? 'danger' : 'healthy'
                    }
                  >
                    {(report?.failedLogins24h ?? 0) >= 5
                      ? 'Perlu Cek'
                      : 'Aman'}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[#5E6D64]">
                  Deteksi dini anomali percobaan kredensial
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <ShieldAlert className="h-5 w-5" />
              </div>
            </Card>

            <Card className="p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Cakupan Tabel RLS
                </p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#174C38]">
                  {RLS_SECURITY_TABLES.length} Grup
                </p>
                <p className="mt-1 text-xs text-[#5E6D64]">
                  Seluruh tabel produksi dilindungi kebijakan RLS PostgreSQL
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <Database className="h-5 w-5" />
              </div>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* RLS Matrix Table */}
            <Card className="p-5 sm:p-6 lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                    Matriks Proteksi Row-Level Security (RLS)
                  </h3>
                  <p className="text-[11px] text-[#5E6D64]">
                    Verifikasi kebijakan keamanan data per modul Supabase
                  </p>
                </div>
                <Badge tone="healthy">Terproteksi</Badge>
              </div>

              <div className="space-y-2.5">
                {RLS_SECURITY_TABLES.map((item) => (
                  <div
                    key={item.table}
                    className="flex flex-col gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-xs sm:text-sm font-bold text-[#18231D]">
                        <code>{item.table}</code>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5E6D64]">
                        {item.scope}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#CBEAD7] bg-[#EFF8F2] px-2.5 py-1 text-[11px] font-semibold text-[#174C38]">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{item.policy}</span>
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Auth Security Event Log */}
            <Card className="p-5 sm:p-6 lg:col-span-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                    Log Keamanan Autentikasi
                  </h3>
                  <p className="text-[11px] text-[#5E6D64]">
                    Filter keberhasilan, kegagalan, dan akhir sesi
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'login_success', label: 'Sukses' },
                    { id: 'login_failed', label: 'Gagal' },
                    { id: 'logout', label: 'Logout' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAuthEventFilter(f.id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                      authEventFilter === f.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-[#F6F7F4] text-[#5E6D64] hover:text-[#18231D]'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredAuthEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-6 text-center text-xs text-[#5E6D64]">
                  Tidak ada catatan keamanan autentikasi pada filter ini.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {filteredAuthEvents.map((evt) => {
                    const meta = getAuthEventMeta(evt.eventType);
                    return (
                      <div
                        key={evt.id}
                        className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            {evt.eventType === 'logout' ? (
                              <LogOut className="h-3.5 w-3.5 text-[#5E6D64]" />
                            ) : evt.eventType === 'login_failed' ? (
                              <ShieldAlert className="h-3.5 w-3.5 text-[#C6423F]" />
                            ) : (
                              <LogIn className="h-3.5 w-3.5 text-[#174C38]" />
                            )}
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </span>
                          <span className="text-[10px] text-[#718078]">
                            {formatWibDateTime(evt.createdAt)}
                          </span>
                        </div>
                        <p className="truncate text-xs font-bold text-[#18231D]">
                          {evt.actorName}
                        </p>
                        {evt.details && (
                          <p className="text-[11px] text-[#5E6D64]">
                            {evt.details}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
