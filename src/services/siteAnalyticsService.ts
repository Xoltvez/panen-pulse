import { isSupabaseConfigured, supabase } from './supabase';
import { isDemoModeActive } from './demoAccountService';
import type {
  AdminFarmerItem,
  AgriculturalAgencyItem,
  UserRole,
} from '@/types/domain';

export type AnalyticsTimeRange = '24h' | '7d' | '30d';
export type SiteAnalyticsEventType =
  | 'page_view'
  | 'cta_click'
  | 'engagement_ping'
  | 'funnel_step';
export type AuthSecurityEventType = 'login_success' | 'login_failed' | 'logout';
export type DeviceType = 'desktop' | 'mobile';

export interface SiteAnalyticsEvent {
  id: string;
  visitorId: string;
  sessionId: string;
  eventType: SiteAnalyticsEventType;
  path: string;
  label: string | null;
  category: string | null;
  activeSeconds: number;
  deviceType: DeviceType;
  referrer: string | null;
  createdAt: string;
}

export interface UserSessionHeartbeat {
  userId: string;
  fullName: string;
  role: UserRole;
  region: string | null;
  portal: UserRole;
  currentPath: string;
  lastSeenAt: string;
}

export interface AuthSecurityEvent {
  id: string;
  userId: string | null;
  email: string | null;
  actorName: string;
  actorRole: UserRole;
  portal: UserRole;
  eventType: AuthSecurityEventType;
  details: string | null;
  createdAt: string;
}

export interface TrafficTrendBucket {
  key: string;
  label: string;
  uniqueVisitors: number;
  pageViews: number;
  ctaClicks: number;
}

export interface PopularPageRow {
  path: string;
  title: string;
  views: number;
  uniqueVisitors: number;
  avgActiveSeconds: number;
  sharePct: number;
}

export interface TopCtaRow {
  label: string;
  path: string;
  category: string;
  clicks: number;
  sharePct: number;
}

export interface FunnelStageRow {
  id: string;
  label: string;
  description: string;
  visitors: number;
  conversionPct: number;
}

export interface PublicSessionSummary {
  sessionId: string;
  visitorTag: string;
  deviceType: DeviceType;
  entryPath: string;
  pageViews: number;
  ctaClicks: number;
  activeSeconds: number;
  lastSeenAt: string;
}

export interface SiteAnalyticsReport {
  range: AnalyticsTimeRange;
  sourceMode: 'supabase' | 'local';
  schemaNotice?: string;
  updatedAtWib: string;
  activeVisitors5m: number;
  uniqueVisitors: number;
  totalPageViews: number;
  totalCtaClicks: number;
  avgActiveSecondsPerSession: number;
  pagesPerSession: number;
  bounceRatePct: number;
  desktopSharePct: number;
  mobileSharePct: number;
  trafficTrend: TrafficTrendBucket[];
  popularPages: PopularPageRow[];
  topCtas: TopCtaRow[];
  ctaCategoryBreakdown: Array<{
    category: string;
    clicks: number;
    sharePct: number;
  }>;
  tunnelAndWeather: {
    tunnelViews: number;
    tunnelInteractions: number;
    weatherViews: number;
    diseaseViews: number;
    educationViews: number;
    avgTunnelSeconds: number;
  };
  conversionFunnel: FunnelStageRow[];
  referrerBreakdown: Array<{
    source: string;
    visits: number;
    sharePct: number;
  }>;
  recentSessions: PublicSessionSummary[];
}

export interface UserDistributionRow {
  label: string;
  count: number;
  percentage: number;
}

export interface MonitoredUserSessionRow {
  userId: string;
  fullName: string;
  role: UserRole;
  region: string;
  portal: UserRole;
  currentPath: string | null;
  isOnline: boolean;
  lastSeenAt: string | null;
}

export interface UserMonitoringSecurityReport {
  sourceMode: 'supabase' | 'local';
  schemaNotice?: string;
  updatedAtWib: string;
  totalAccounts: number;
  onlineUsersCount: number;
  loginSuccessToday: number;
  loginFailedToday: number;
  failedLogins24h: number;
  roleDistribution: UserDistributionRow[];
  regionDistribution: UserDistributionRow[];
  userSessions: MonitoredUserSessionRow[];
  recentAuthEvents: AuthSecurityEvent[];
}

export const TELEMETRY_UPDATE_EVENT = 'panenpulse-telemetry-updated';

const VISITOR_ID_KEY = 'panenpulse_visitor_id_v1';
const SESSION_ID_KEY = 'panenpulse_session_id_v1';
const LOCAL_ANALYTICS_KEY = 'panenpulse_site_analytics_v1';
const LOCAL_HEARTBEATS_KEY = 'panenpulse_user_heartbeats_v1';
const LOCAL_AUTH_EVENTS_KEY = 'panenpulse_auth_events_v1';

const MAX_LOCAL_ANALYTICS = 1800;
const MAX_LOCAL_AUTH_EVENTS = 200;
const ONLINE_WINDOW_MS = 3 * 60 * 1000; // 3 minutes live heartbeat threshold
const ACTIVE_VISITOR_WINDOW_MS = 5 * 60 * 1000; // 5 minutes active public visitor window

const PUBLIC_PAGE_TITLES: Record<string, string> = {
  '/': 'Beranda & Lorong 3D',
  '/solusi': 'Halaman Solusi',
  '/cara-kerja': 'Cara Kerja AI ONNX',
  '/info-penyakit': 'Katalog Penyakit Publik',
  '/edukasi': 'Edukasi Budidaya Tomat',
  '/cuaca': 'Prakiraan Cuaca Publik',
  '/tentang': 'Tentang PANENPULSE',
  '/kebijakan-privasi': 'Kebijakan Privasi',
  '/syarat-ketentuan': 'Syarat & Ketentuan',
  '/bantuan': 'Pusat Bantuan',
  '/login': 'Halaman Masuk Petani',
  '/register': 'Pendaftaran Akun Petani',
  '/forgot-password': 'Pemulihan Kata Sandi',
};

const REMOTE_TABLE_UNAVAILABLE_KEY = 'panenpulse_telemetry_remote_off_v1';

function isRemoteTableUnavailable(table: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.sessionStorage.getItem(`${REMOTE_TABLE_UNAVAILABLE_KEY}_${table}`) ===
      '1'
    );
  } catch {
    return false;
  }
}

function markRemoteTableUnavailable(table: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${REMOTE_TABLE_UNAVAILABLE_KEY}_${table}`, '1');
  } catch {
    // Ignore storage errors
  }
}

const PUBLIC_TRACKED_PATHS = new Set(Object.keys(PUBLIC_PAGE_TITLES));

export function normalizePathname(pathname: string): string {
  const clean = pathname.split('?')[0]?.split('#')[0] ?? '/';
  const trimmed = clean.replace(/\/+$/, '');
  return trimmed || '/';
}

export function isPublicTrackedPath(pathname: string): boolean {
  return PUBLIC_TRACKED_PATHS.has(normalizePathname(pathname));
}

export function getPublicPageTitle(pathname: string): string {
  const norm = normalizePathname(pathname);
  return PUBLIC_PAGE_TITLES[norm] ?? norm;
}

export function formatWibTime(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return `${parts} WIB`;
}

export function formatWibDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
  return `${datePart} · ${timePart} WIB`;
}

function getWibDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function getWibHourKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  return `${y}-${m}-${d}T${h}`;
}

function getWibShortDayLabel(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
  }).format(date);
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const isNarrow = window.innerWidth < 768;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return isNarrow || mobileUa ? 'mobile' : 'desktop';
}

function resolveReferrerHost(): string {
  if (typeof document === 'undefined' || !document.referrer) {
    return 'Langsung (Direct)';
  }
  try {
    const url = new URL(document.referrer);
    if (
      typeof window !== 'undefined' &&
      url.origin === window.location.origin
    ) {
      return 'Navigasi Internal';
    }
    return url.hostname;
  } catch {
    return 'Langsung (Direct)';
  }
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'srv-visitor';
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = `v-${generateId()}`;
    window.localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return `v-${generateId()}`;
  }
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'srv-session';
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = `s-${generateId()}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return `s-${generateId()}`;
  }
}

function notifyTelemetryUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TELEMETRY_UPDATE_EVENT));
}

function readLocalAnalytics(): SiteAnalyticsEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ANALYTICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SiteAnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

function appendLocalAnalytics(event: SiteAnalyticsEvent): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readLocalAnalytics();
    const next = [event, ...current].slice(0, MAX_LOCAL_ANALYTICS);
    window.localStorage.setItem(LOCAL_ANALYTICS_KEY, JSON.stringify(next));
    notifyTelemetryUpdated();
  } catch {
    // Ignore quota errors
  }
}

function readLocalHeartbeats(): Record<string, UserSessionHeartbeat> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_HEARTBEATS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, UserSessionHeartbeat>;
    }
    return {};
  } catch {
    return {};
  }
}

function writeLocalHeartbeat(hb: UserSessionHeartbeat): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalHeartbeats();
    map[hb.userId] = hb;
    window.localStorage.setItem(LOCAL_HEARTBEATS_KEY, JSON.stringify(map));
    notifyTelemetryUpdated();
  } catch {
    // Ignore storage errors
  }
}

function readLocalAuthEvents(): AuthSecurityEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AuthSecurityEvent[]) : [];
  } catch {
    return [];
  }
}

function appendLocalAuthEvent(evt: AuthSecurityEvent): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readLocalAuthEvents();
    const next = [evt, ...current].slice(0, MAX_LOCAL_AUTH_EVENTS);
    window.localStorage.setItem(LOCAL_AUTH_EVENTS_KEY, JSON.stringify(next));
    notifyTelemetryUpdated();
  } catch {
    // Ignore storage errors
  }
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const message =
    'message' in err ? String((err as { message?: unknown }).message) : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    message.toLowerCase().includes('does not exist') ||
    message.toLowerCase().includes('could not find the table')
  );
}

async function persistSiteEvent(event: SiteAnalyticsEvent): Promise<void> {
  appendLocalAnalytics(event);
  if (
    !supabase ||
    !isSupabaseConfigured ||
    isDemoModeActive() ||
    isRemoteTableUnavailable('site_analytics_events')
  ) {
    return;
  }
  try {
    const { error } = await supabase.from('site_analytics_events').insert({
      visitor_id: event.visitorId,
      session_id: event.sessionId,
      event_type: event.eventType,
      path: event.path,
      label: event.label,
      category: event.category,
      active_seconds: event.activeSeconds,
      device_type: event.deviceType,
      referrer: event.referrer,
      created_at: event.createdAt,
    });
    if (error && isMissingTableError(error)) {
      markRemoteTableUnavailable('site_analytics_events');
    }
  } catch {
    // Best-effort telemetry: never block public UX
  }
}

export function trackPublicPageView(pathname: string): void {
  const norm = normalizePathname(pathname);
  if (!isPublicTrackedPath(norm)) return;
  const event: SiteAnalyticsEvent = {
    id: generateId(),
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    eventType: 'page_view',
    path: norm,
    label: getPublicPageTitle(norm),
    category: 'Halaman Publik',
    activeSeconds: 0,
    deviceType: detectDeviceType(),
    referrer: resolveReferrerHost(),
    createdAt: new Date().toISOString(),
  };
  void persistSiteEvent(event);
}

export function trackPublicCtaClick(input: {
  path: string;
  label: string;
  category?: string;
}): void {
  const norm = normalizePathname(input.path);
  if (!isPublicTrackedPath(norm)) return;
  const cleanLabel = input.label.replace(/\s+/g, ' ').trim().slice(0, 90);
  if (!cleanLabel) return;
  const event: SiteAnalyticsEvent = {
    id: generateId(),
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    eventType: 'cta_click',
    path: norm,
    label: cleanLabel,
    category: input.category ?? inferCtaCategory(norm, cleanLabel),
    activeSeconds: 0,
    deviceType: detectDeviceType(),
    referrer: null,
    createdAt: new Date().toISOString(),
  };
  void persistSiteEvent(event);
}

export function trackPublicEngagement(pathname: string, seconds: number): void {
  const norm = normalizePathname(pathname);
  const rounded = Math.round(seconds);
  if (!isPublicTrackedPath(norm) || rounded <= 0) return;
  const clamped = Math.min(rounded, 600);
  const event: SiteAnalyticsEvent = {
    id: generateId(),
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    eventType: 'engagement_ping',
    path: norm,
    label: getPublicPageTitle(norm),
    category: 'Waktu Aktif',
    activeSeconds: clamped,
    deviceType: detectDeviceType(),
    referrer: null,
    createdAt: new Date().toISOString(),
  };
  void persistSiteEvent(event);
}

export function trackConversionFunnel(
  step: 'explore_features' | 'auth_intent' | 'portal_entered',
  path: string
): void {
  const event: SiteAnalyticsEvent = {
    id: generateId(),
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    eventType: 'funnel_step',
    path: normalizePathname(path),
    label: step,
    category: 'Konversi',
    activeSeconds: 0,
    deviceType: detectDeviceType(),
    referrer: null,
    createdAt: new Date().toISOString(),
  };
  void persistSiteEvent(event);
}

function inferCtaCategory(path: string, label: string): string {
  const lower = label.toLowerCase();
  if (
    lower.includes('diagnosis') ||
    lower.includes('mulai') ||
    lower.includes('coba') ||
    lower.includes('daftar')
  ) {
    return 'Tombol Utama';
  }
  if (
    lower.includes('lorong') ||
    lower.includes('stasiun') ||
    lower.includes('daun') ||
    lower.includes('kuis') ||
    lower.includes('cuaca') ||
    path === '/'
  ) {
    return 'Interaksi 3D & Edukasi';
  }
  if (lower.includes('masuk') || lower.includes('login') || lower.includes('demo')) {
    return 'Akses Portal';
  }
  return 'Navigasi Publik';
}

export async function sendUserSessionHeartbeat(input: {
  userId: string;
  fullName: string;
  role: UserRole;
  region?: string | null;
  portal: UserRole;
  currentPath: string;
}): Promise<void> {
  const hb: UserSessionHeartbeat = {
    userId: input.userId,
    fullName: input.fullName.trim() || 'Pengguna PANENPULSE',
    role: input.role,
    region: input.region?.trim() || null,
    portal: input.portal,
    currentPath: normalizePathname(input.currentPath),
    lastSeenAt: new Date().toISOString(),
  };
  writeLocalHeartbeat(hb);

  if (
    !supabase ||
    !isSupabaseConfigured ||
    isDemoModeActive() ||
    isRemoteTableUnavailable('user_session_heartbeats')
  ) {
    return;
  }
  try {
    const { error } = await supabase.from('user_session_heartbeats').upsert(
      {
        user_id: hb.userId,
        full_name: hb.fullName,
        role: hb.role,
        region: hb.region,
        portal: hb.portal,
        current_path: hb.currentPath,
        last_seen_at: hb.lastSeenAt,
      },
      { onConflict: 'user_id' }
    );
    if (error && isMissingTableError(error)) {
      markRemoteTableUnavailable('user_session_heartbeats');
    }
  } catch {
    // Non-blocking heartbeat
  }
}

export async function recordAuthSecurityEvent(input: {
  userId?: string | null;
  email?: string | null;
  actorName: string;
  actorRole: UserRole;
  portal: UserRole;
  eventType: AuthSecurityEventType;
  details?: string | null;
}): Promise<void> {
  const evt: AuthSecurityEvent = {
    id: generateId(),
    userId: input.userId ?? null,
    email: input.email?.trim() || null,
    actorName: input.actorName.trim() || input.email?.trim() || 'Pengguna',
    actorRole: input.actorRole,
    portal: input.portal,
    eventType: input.eventType,
    details: input.details?.trim() || null,
    createdAt: new Date().toISOString(),
  };
  appendLocalAuthEvent(evt);

  if (
    !supabase ||
    !isSupabaseConfigured ||
    isDemoModeActive() ||
    isRemoteTableUnavailable('auth_security_events')
  ) {
    return;
  }
  try {
    const { error } = await supabase.from('auth_security_events').insert({
      user_id: evt.userId,
      email: evt.email,
      actor_name: evt.actorName,
      actor_role: evt.actorRole,
      portal: evt.portal,
      event_type: evt.eventType,
      details: evt.details,
      created_at: evt.createdAt,
    });
    if (error && isMissingTableError(error)) {
      markRemoteTableUnavailable('auth_security_events');
    }
  } catch {
    // Non-blocking auth audit log
  }
}

function getRangeCutoff(range: AnalyticsTimeRange, now: Date): Date {
  const ms =
    range === '24h'
      ? 24 * 60 * 60 * 1000
      : range === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : 30 * 24 * 60 * 60 * 1000;
  return new Date(now.getTime() - ms);
}

function buildTrendBuckets(
  events: SiteAnalyticsEvent[],
  range: AnalyticsTimeRange,
  now: Date
): TrafficTrendBucket[] {
  const buckets: Array<{
    key: string;
    label: string;
    visitors: Set<string>;
    pageViews: number;
    ctaClicks: number;
  }> = [];
  const byKey = new Map<string, (typeof buckets)[number]>();

  if (range === '24h') {
    for (let i = 23; i >= 0; i -= 1) {
      const slot = new Date(now.getTime() - i * 60 * 60 * 1000);
      const key = getWibHourKey(slot);
      const hourPart = key.slice(-2);
      const item = {
        key,
        label: `${hourPart}:00`,
        visitors: new Set<string>(),
        pageViews: 0,
        ctaClicks: 0,
      };
      buckets.push(item);
      byKey.set(key, item);
    }
    for (const evt of events) {
      if (evt.eventType === 'funnel_step') continue;
      const key = getWibHourKey(new Date(evt.createdAt));
      const bucket = byKey.get(key);
      if (!bucket) continue;
      bucket.visitors.add(evt.visitorId);
      if (evt.eventType === 'page_view') bucket.pageViews += 1;
      if (evt.eventType === 'cta_click') bucket.ctaClicks += 1;
    }
  } else {
    const days = range === '7d' ? 7 : 30;
    for (let i = days - 1; i >= 0; i -= 1) {
      const slot = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = getWibDateKey(slot);
      const item = {
        key,
        label: getWibShortDayLabel(slot),
        visitors: new Set<string>(),
        pageViews: 0,
        ctaClicks: 0,
      };
      buckets.push(item);
      byKey.set(key, item);
    }
    for (const evt of events) {
      if (evt.eventType === 'funnel_step') continue;
      const key = getWibDateKey(new Date(evt.createdAt));
      const bucket = byKey.get(key);
      if (!bucket) continue;
      bucket.visitors.add(evt.visitorId);
      if (evt.eventType === 'page_view') bucket.pageViews += 1;
      if (evt.eventType === 'cta_click') bucket.ctaClicks += 1;
    }
  }

  return buckets.map((b) => ({
    key: b.key,
    label: b.label,
    uniqueVisitors: b.visitors.size,
    pageViews: b.pageViews,
    ctaClicks: b.ctaClicks,
  }));
}

function aggregateAnalytics(
  allEvents: SiteAnalyticsEvent[],
  range: AnalyticsTimeRange,
  sourceMode: 'supabase' | 'local',
  schemaNotice?: string
): SiteAnalyticsReport {
  const now = new Date();
  const cutoffMs = getRangeCutoff(range, now).getTime();
  const activeCutoffMs = now.getTime() - ACTIVE_VISITOR_WINDOW_MS;

  const events = allEvents.filter(
    (e) => new Date(e.createdAt).getTime() >= cutoffMs
  );

  // Separate public interaction events from post-login funnel milestone and staff login paths
  const publicEvents = events.filter(
    (e) => e.eventType !== 'funnel_step' && isPublicTrackedPath(e.path)
  );
  const pageViews = publicEvents.filter((e) => e.eventType === 'page_view');
  const ctaClicks = publicEvents.filter((e) => e.eventType === 'cta_click');
  const engagementPings = publicEvents.filter(
    (e) => e.eventType === 'engagement_ping'
  );

  const activeVisitorsSet = new Set<string>();
  for (const evt of publicEvents) {
    if (new Date(evt.createdAt).getTime() >= activeCutoffMs) {
      activeVisitorsSet.add(evt.visitorId);
    }
  }

  const uniqueVisitorsSet = new Set<string>();
  const sessionsMap = new Map<
    string,
    {
      visitorId: string;
      deviceType: DeviceType;
      entryPath: string;
      firstSeenMs: number;
      lastSeenAt: string;
      pageViews: number;
      ctaClicks: number;
      activeSeconds: number;
    }
  >();

  for (const evt of publicEvents) {
    uniqueVisitorsSet.add(evt.visitorId);
    const ts = new Date(evt.createdAt).getTime();
    const existing = sessionsMap.get(evt.sessionId);
    if (!existing) {
      sessionsMap.set(evt.sessionId, {
        visitorId: evt.visitorId,
        deviceType: evt.deviceType,
        entryPath: evt.path,
        firstSeenMs: ts,
        lastSeenAt: evt.createdAt,
        pageViews: evt.eventType === 'page_view' ? 1 : 0,
        ctaClicks: evt.eventType === 'cta_click' ? 1 : 0,
        activeSeconds: evt.activeSeconds,
      });
    } else {
      if (ts < existing.firstSeenMs && evt.eventType === 'page_view') {
        existing.firstSeenMs = ts;
        existing.entryPath = evt.path;
      }
      if (ts > new Date(existing.lastSeenAt).getTime()) {
        existing.lastSeenAt = evt.createdAt;
      }
      if (evt.eventType === 'page_view') existing.pageViews += 1;
      if (evt.eventType === 'cta_click') existing.ctaClicks += 1;
      existing.activeSeconds += evt.activeSeconds;
    }
  }

  const sessions = Array.from(sessionsMap.entries()).map(([id, data]) => ({
    sessionId: id,
    ...data,
  }));

  const totalSessions = sessions.length;
  const totalActiveSeconds = engagementPings.reduce(
    (sum, e) => sum + e.activeSeconds,
    0
  );
  const avgActiveSecondsPerSession =
    totalSessions > 0 ? Math.round(totalActiveSeconds / totalSessions) : 0;
  const pagesPerSession =
    totalSessions > 0
      ? Number((pageViews.length / totalSessions).toFixed(1))
      : 0;
  const bouncedSessions = sessions.filter(
    (s) => s.pageViews <= 1 && s.ctaClicks === 0
  ).length;
  const bounceRatePct =
    totalSessions > 0
      ? Math.round((bouncedSessions / totalSessions) * 100)
      : 0;

  const mobileSessions = sessions.filter(
    (s) => s.deviceType === 'mobile'
  ).length;
  const mobileSharePct =
    totalSessions > 0 ? Math.round((mobileSessions / totalSessions) * 100) : 0;
  const desktopSharePct = totalSessions > 0 ? 100 - mobileSharePct : 0;

  // Popular pages aggregation
  const pageStats = new Map<
    string,
    { views: number; visitors: Set<string>; activeSeconds: number }
  >();
  for (const pv of pageViews) {
    const entry = pageStats.get(pv.path) ?? {
      views: 0,
      visitors: new Set<string>(),
      activeSeconds: 0,
    };
    entry.views += 1;
    entry.visitors.add(pv.visitorId);
    pageStats.set(pv.path, entry);
  }
  for (const ping of engagementPings) {
    const entry = pageStats.get(ping.path);
    if (entry) entry.activeSeconds += ping.activeSeconds;
  }

  const totalViewsSafe = Math.max(1, pageViews.length);
  const popularPages: PopularPageRow[] = Array.from(pageStats.entries())
    .map(([path, stat]) => ({
      path,
      title: getPublicPageTitle(path),
      views: stat.views,
      uniqueVisitors: stat.visitors.size,
      avgActiveSeconds:
        stat.views > 0 ? Math.round(stat.activeSeconds / stat.views) : 0,
      sharePct: Math.round((stat.views / totalViewsSafe) * 100),
    }))
    .sort((a, b) => b.views - a.views);

  // CTA clicks aggregation
  const ctaMap = new Map<
    string,
    { label: string; path: string; category: string; clicks: number }
  >();
  const ctaCatMap = new Map<string, number>();
  for (const click of ctaClicks) {
    const label = click.label || 'Tombol Interaksi';
    const category = click.category || 'Tombol Utama';
    const key = `${label}__${click.path}`;
    const prev = ctaMap.get(key);
    if (prev) {
      prev.clicks += 1;
    } else {
      ctaMap.set(key, {
        label,
        path: click.path,
        category,
        clicks: 1,
      });
    }
    ctaCatMap.set(category, (ctaCatMap.get(category) ?? 0) + 1);
  }

  const totalClicksSafe = Math.max(1, ctaClicks.length);
  const topCtas: TopCtaRow[] = Array.from(ctaMap.values())
    .map((item) => ({
      ...item,
      sharePct: Math.round((item.clicks / totalClicksSafe) * 100),
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 12);

  const ctaCategoryBreakdown = Array.from(ctaCatMap.entries())
    .map(([category, clicks]) => ({
      category,
      clicks,
      sharePct: Math.round((clicks / totalClicksSafe) * 100),
    }))
    .sort((a, b) => b.clicks - a.clicks);

  // 3D Tunnel, Weather & Education metrics
  const tunnelViews = pageStats.get('/')?.views ?? 0;
  const tunnelSeconds = pageStats.get('/')?.activeSeconds ?? 0;
  const tunnelInteractions = ctaClicks.filter((c) => c.path === '/').length;
  const weatherViews = pageStats.get('/cuaca')?.views ?? 0;
  const diseaseViews = pageStats.get('/info-penyakit')?.views ?? 0;
  const educationViews = pageStats.get('/edukasi')?.views ?? 0;

  // Conversion Funnel (4 stages based on unique visitors)
  const stage1 = new Set<string>(uniqueVisitorsSet);
  const stage2 = new Set<string>();
  const stage3 = new Set<string>();
  const stage4 = new Set<string>();

  for (const evt of events) {
    if (
      evt.path === '/info-penyakit' ||
      evt.path === '/edukasi' ||
      evt.path === '/cuaca' ||
      evt.path === '/solusi' ||
      evt.path === '/cara-kerja' ||
      (evt.eventType === 'cta_click' && evt.path === '/') ||
      (evt.eventType === 'funnel_step' && evt.label === 'explore_features')
    ) {
      stage2.add(evt.visitorId);
    }
    if (
      evt.path === '/login' ||
      evt.path === '/register' ||
      (evt.eventType === 'funnel_step' && evt.label === 'auth_intent')
    ) {
      stage3.add(evt.visitorId);
    }
    if (evt.eventType === 'funnel_step' && evt.label === 'portal_entered') {
      stage4.add(evt.visitorId);
    }
  }
  const baseFunnel = Math.max(1, stage1.size);
  const conversionFunnel: FunnelStageRow[] = [
    {
      id: 'visit',
      label: 'Kunjungan Website Publik',
      description: 'Pengunjung unik yang membuka halaman publik PANENPULSE',
      visitors: stage1.size,
      conversionPct: stage1.size > 0 ? 100 : 0,
    },
    {
      id: 'explore',
      label: 'Eksplorasi Lorong 3D & Edukasi',
      description: 'Berinteraksi di Lorong 3D, Katalog Penyakit, Edukasi, atau Cuaca',
      visitors: stage2.size,
      conversionPct:
        stage1.size > 0 ? Math.round((stage2.size / baseFunnel) * 100) : 0,
    },
    {
      id: 'auth',
      label: 'Minat Masuk / Pendaftaran',
      description: 'Membuka halaman login atau registrasi akun petani',
      visitors: stage3.size,
      conversionPct:
        stage1.size > 0 ? Math.round((stage3.size / baseFunnel) * 100) : 0,
    },
    {
      id: 'portal',
      label: 'Masuk Dashboard / Mulai Diagnosis',
      description: 'Berhasil masuk portal petani untuk mengelola kebun & scan AI',
      visitors: stage4.size,
      conversionPct:
        stage1.size > 0 ? Math.round((stage4.size / baseFunnel) * 100) : 0,
    },
  ];

  // Referrers
  const refMap = new Map<string, number>();
  for (const pv of pageViews) {
    const src = pv.referrer || 'Langsung (Direct)';
    refMap.set(src, (refMap.get(src) ?? 0) + 1);
  }
  const referrerBreakdown = Array.from(refMap.entries())
    .map(([source, visits]) => ({
      source,
      visits,
      sharePct: Math.round((visits / totalViewsSafe) * 100),
    }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 6);

  // Recent sessions
  const recentSessions: PublicSessionSummary[] = sessions
    .sort(
      (a, b) =>
        new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
    )
    .slice(0, 10)
    .map((s) => ({
      sessionId: s.sessionId,
      visitorTag: `Pengunjung #${s.visitorId.replace(/^v-/, '').slice(0, 6).toUpperCase()}`,
      deviceType: s.deviceType,
      entryPath: s.entryPath,
      pageViews: s.pageViews,
      ctaClicks: s.ctaClicks,
      activeSeconds: s.activeSeconds,
      lastSeenAt: s.lastSeenAt,
    }));

  return {
    range,
    sourceMode,
    schemaNotice,
    updatedAtWib: formatWibTime(now),
    activeVisitors5m: activeVisitorsSet.size,
    uniqueVisitors: uniqueVisitorsSet.size,
    totalPageViews: pageViews.length,
    totalCtaClicks: ctaClicks.length,
    avgActiveSecondsPerSession,
    pagesPerSession,
    bounceRatePct,
    desktopSharePct,
    mobileSharePct,
    trafficTrend: buildTrendBuckets(publicEvents, range, now),
    popularPages,
    topCtas,
    ctaCategoryBreakdown,
    tunnelAndWeather: {
      tunnelViews,
      tunnelInteractions,
      weatherViews,
      diseaseViews,
      educationViews,
      avgTunnelSeconds:
        tunnelViews > 0 ? Math.round(tunnelSeconds / tunnelViews) : 0,
    },
    conversionFunnel,
    referrerBreakdown,
    recentSessions,
  };
}

export async function fetchSiteAnalyticsReport(
  range: AnalyticsTimeRange = '7d'
): Promise<SiteAnalyticsReport> {
  if (isDemoModeActive() || !supabase || !isSupabaseConfigured) {
    return aggregateAnalytics(readLocalAnalytics(), range, 'local');
  }

  const cutoffIso = getRangeCutoff(range, new Date()).toISOString();
  const { data, error } = await supabase
    .from('site_analytics_events')
    .select(
      'id, visitor_id, session_id, event_type, path, label, category, active_seconds, device_type, referrer, created_at'
    )
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(5000);

  if (error) {
    const notice = isMissingTableError(error)
      ? 'Tabel telemetri belum tersedia di Supabase. Jalankan migrasi supabase/migrations/20261226_super_admin_telemetry.sql untuk mengaktifkan penyimpanan lintas-perangkat; sementara menampilkan data lokal browser ini.'
      : undefined;
    return aggregateAnalytics(readLocalAnalytics(), range, 'local', notice);
  }

  const rows: SiteAnalyticsEvent[] = (data ?? []).map((row) => ({
    id: String(row.id),
    visitorId: String(row.visitor_id),
    sessionId: String(row.session_id),
    eventType: row.event_type as SiteAnalyticsEventType,
    path: String(row.path),
    label: row.label ? String(row.label) : null,
    category: row.category ? String(row.category) : null,
    activeSeconds: Number(row.active_seconds ?? 0),
    deviceType: row.device_type === 'mobile' ? 'mobile' : 'desktop',
    referrer: row.referrer ? String(row.referrer) : null,
    createdAt: String(row.created_at),
  }));

  return aggregateAnalytics(rows, range, 'supabase');
}

export async function fetchUserMonitoringSecurityReport(
  users: AdminFarmerItem[],
  agencies: AgriculturalAgencyItem[]
): Promise<UserMonitoringSecurityReport> {
  const now = new Date();
  const nowMs = now.getTime();
  const todayWib = getWibDateKey(now);
  const last24hMs = nowMs - 24 * 60 * 60 * 1000;

  let heartbeats: UserSessionHeartbeat[] = [];
  let authEvents: AuthSecurityEvent[] = [];
  let sourceMode: 'supabase' | 'local' = 'local';
  let schemaNotice: string | undefined;

  if (!isDemoModeActive() && supabase && isSupabaseConfigured) {
    const [hbRes, authRes] = await Promise.all([
      supabase
        .from('user_session_heartbeats')
        .select('user_id, full_name, role, region, portal, current_path, last_seen_at')
        .order('last_seen_at', { ascending: false })
        .limit(250),
      supabase
        .from('auth_security_events')
        .select(
          'id, user_id, email, actor_name, actor_role, portal, event_type, details, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(150),
    ]);

    if (!hbRes.error && !authRes.error) {
      sourceMode = 'supabase';
      heartbeats = (hbRes.data ?? []).map((r) => ({
        userId: String(r.user_id),
        fullName: String(r.full_name),
        role: (r.role as UserRole) ?? 'farmer',
        region: r.region ? String(r.region) : null,
        portal: (r.portal as UserRole) ?? 'farmer',
        currentPath: String(r.current_path ?? '/dashboard'),
        lastSeenAt: String(r.last_seen_at),
      }));
      authEvents = (authRes.data ?? []).map((r) => ({
        id: String(r.id),
        userId: r.user_id ? String(r.user_id) : null,
        email: r.email ? String(r.email) : null,
        actorName: String(r.actor_name),
        actorRole: (r.actor_role as UserRole) ?? 'farmer',
        portal: (r.portal as UserRole) ?? 'farmer',
        eventType: r.event_type as AuthSecurityEventType,
        details: r.details ? String(r.details) : null,
        createdAt: String(r.created_at),
      }));
    } else {
      if (isMissingTableError(hbRes.error) || isMissingTableError(authRes.error)) {
        schemaNotice =
          'Tabel heartbeat & keamanan belum terpasang di Supabase. Jalankan migrasi supabase/migrations/20261226_super_admin_telemetry.sql untuk pemantauan sesi lintas-perangkat.';
      }
      heartbeats = Object.values(readLocalHeartbeats());
      authEvents = readLocalAuthEvents();
    }
  } else {
    heartbeats = Object.values(readLocalHeartbeats());
    authEvents = readLocalAuthEvents();
  }

  const hbByUserId = new Map<string, UserSessionHeartbeat>();
  for (const hb of heartbeats) {
    hbByUserId.set(hb.userId, hb);
  }

  const userSessions: MonitoredUserSessionRow[] = users
    .map((u) => {
      const hb = hbByUserId.get(u.id);
      const isOnline = hb
        ? nowMs - new Date(hb.lastSeenAt).getTime() <= ONLINE_WINDOW_MS
        : false;
      return {
        userId: u.id,
        fullName: u.fullName,
        role: u.role,
        region: u.assignedRegion || u.defaultLocation || 'Nasional',
        portal: hb?.portal ?? u.role,
        currentPath: hb?.currentPath ?? null,
        isOnline,
        lastSeenAt: hb?.lastSeenAt ?? null,
      };
    })
    .sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      const tA = a.lastSeenAt ? new Date(a.lastSeenAt).getTime() : 0;
      const tB = b.lastSeenAt ? new Date(b.lastSeenAt).getTime() : 0;
      return tB - tA;
    });

  // Also include any active heartbeat whose userId wasn't in `users` yet
  for (const hb of heartbeats) {
    if (!users.some((u) => u.id === hb.userId)) {
      const isOnline =
        nowMs - new Date(hb.lastSeenAt).getTime() <= ONLINE_WINDOW_MS;
      userSessions.unshift({
        userId: hb.userId,
        fullName: hb.fullName,
        role: hb.role,
        region: hb.region || 'Nasional',
        portal: hb.portal,
        currentPath: hb.currentPath,
        isOnline,
        lastSeenAt: hb.lastSeenAt,
      });
    }
  }

  const onlineUsersCount = userSessions.filter((s) => s.isOnline).length;
  const totalAccounts = Math.max(users.length, 0);
  const denom = Math.max(1, totalAccounts);

  const superCount = users.filter((u) => u.role === 'super_admin').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const farmerCount = users.filter((u) => u.role === 'farmer').length;

  const roleDistribution: UserDistributionRow[] = [
    {
      label: 'Super Admin',
      count: superCount,
      percentage: totalAccounts > 0 ? Math.round((superCount / denom) * 100) : 0,
    },
    {
      label: 'Dinas Pertanian / PPL',
      count: adminCount,
      percentage: totalAccounts > 0 ? Math.round((adminCount / denom) * 100) : 0,
    },
    {
      label: 'Petani',
      count: farmerCount,
      percentage: totalAccounts > 0 ? Math.round((farmerCount / denom) * 100) : 0,
    },
  ];

  // Region / Agency distribution across registered accounts
  const regionMap = new Map<string, number>();
  for (const u of users) {
    const regionLabel = (u.assignedRegion || u.defaultLocation || 'Nasional').trim();
    regionMap.set(regionLabel, (regionMap.get(regionLabel) ?? 0) + 1);
  }
  // Ensure registered active agencies appear cleanly even if 0 farmer accounts yet
  for (const agency of agencies) {
    if (!regionMap.has(agency.region)) {
      regionMap.set(agency.region, 0);
    }
  }

  const regionDistribution: UserDistributionRow[] = Array.from(
    regionMap.entries()
  )
    .map(([label, count]) => ({
      label,
      count,
      percentage: totalAccounts > 0 ? Math.round((count / denom) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 6);

  const loginSuccessToday = authEvents.filter(
    (e) =>
      e.eventType === 'login_success' &&
      getWibDateKey(new Date(e.createdAt)) === todayWib
  ).length;

  const loginFailedToday = authEvents.filter(
    (e) =>
      e.eventType === 'login_failed' &&
      getWibDateKey(new Date(e.createdAt)) === todayWib
  ).length;

  const failedLogins24h = authEvents.filter(
    (e) =>
      e.eventType === 'login_failed' &&
      new Date(e.createdAt).getTime() >= last24hMs
  ).length;

  return {
    sourceMode,
    schemaNotice,
    updatedAtWib: formatWibTime(now),
    totalAccounts,
    onlineUsersCount,
    loginSuccessToday,
    loginFailedToday,
    failedLogins24h,
    roleDistribution,
    regionDistribution,
    userSessions,
    recentAuthEvents: authEvents.slice(0, 40),
  };
}
