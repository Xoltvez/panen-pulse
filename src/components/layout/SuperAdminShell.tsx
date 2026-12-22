import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

interface SuperAdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

interface SuperAdminNavSection {
  title: string;
  items: SuperAdminNavItem[];
}

const SUPER_ADMIN_NAV_SECTIONS: SuperAdminNavSection[] = [
  {
    title: 'Tata Kelola',
    items: [
      {
        to: '/super-admin',
        label: 'Overview Sistem',
        icon: LayoutDashboard,
        exact: true,
      },
      {
        to: '/super-admin/users',
        label: 'Pengguna & Peran',
        icon: Users,
      },
    ],
  },
  {
    title: 'AI & Keamanan',
    items: [
      {
        to: '/super-admin/models',
        label: 'Registri Model AI',
        icon: Cpu,
      },
      {
        to: '/super-admin/audit',
        label: 'Log Audit',
        icon: ScrollText,
      },
    ],
  },
];

const SPRING_SLIDE = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 33,
};

function isRouteMatch(pathname: string, to: string, exact?: boolean): boolean {
  if (exact) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function SuperAdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(true);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleConfirmSignOut = () => {
    setLogoutConfirmOpen(false);
    navigate('/login', { replace: true });
    void signOut();
  };

  const isSettingsActive = isRouteMatch(pathname, '/super-admin/settings');

  return (
    <LayoutGroup id="panenpulse-super-admin-nav">
      <div className="min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop Super Admin Sidebar */}
        <aside
          className={cn(
            'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#E6E8E3] bg-[#F8F9F7] transition-all duration-200 ease-out',
            expanded ? 'lg:w-[260px]' : 'lg:w-[76px]'
          )}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Ciutkan navigasi' : 'Perluas navigasi'}
            aria-label={expanded ? 'Ciutkan navigasi' : 'Perluas navigasi'}
            className="absolute -right-3.5 top-5 z-40 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F3F4F1] bg-[#174C38] text-white shadow-[0_4px_12px_rgba(23,76,56,0.28)] hover:bg-[#103B2D] transition-colors cursor-pointer"
          >
            {expanded ? (
              <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
          </motion.button>

          <div
            className={cn(
              'border-b border-[#E6E8E3]/70 px-4 py-3',
              expanded ? 'space-y-2' : 'flex h-[62px] items-center justify-center py-0'
            )}
          >
            <BrandLogo
              to="/super-admin"
              compact={!expanded}
              className="min-w-0"
            />
            {expanded && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#174C38] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-[#B8E986]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B8E986]" />
                <span>Portal Super Admin</span>
              </div>
            )}
          </div>

          <nav
            aria-label="Navigasi Super Admin"
            className="flex-1 flex flex-col gap-3 px-3 py-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SUPER_ADMIN_NAV_SECTIONS.map((section, sectionIdx) => (
              <div key={section.title} className="flex flex-col gap-0.5">
                {expanded ? (
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#8E9A93] select-none">
                    {section.title}
                  </p>
                ) : (
                  sectionIdx > 0 && (
                    <div
                      aria-hidden="true"
                      className="mx-auto my-0.5 h-px w-7 bg-[#E2E6DF]"
                    />
                  )
                )}

                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isRouteMatch(pathname, item.to, item.exact);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center rounded-[13px] transition-colors duration-200',
                        expanded
                          ? 'gap-3 px-3 py-2 text-sm font-medium'
                          : 'h-10.5 w-10.5 mx-auto justify-center',
                        isActive
                          ? 'text-white'
                          : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="superadmin-sidebar-active-pill"
                          transition={SPRING_SLIDE}
                          className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.28)]"
                        />
                      )}
                      <motion.span
                        animate={{ scale: isActive ? 1.05 : 1 }}
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SLIDE}
                        className={cn(
                          'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                          isActive
                            ? 'bg-[#B8E986]/22 text-[#B8E986]'
                            : 'bg-transparent'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] transition-colors duration-200',
                            isActive
                              ? 'text-[#B8E986]'
                              : 'text-[#7C867F] group-hover:text-[#3C4640]'
                          )}
                        />
                      </motion.span>
                      {expanded && (
                        <span className="relative z-10 truncate">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="border-t border-[#E6E8E3] px-3 py-2.5 space-y-1">
            <Link
              to="/super-admin/settings"
              title="Pengaturan Super Admin"
              aria-label="Pengaturan Super Admin"
              aria-current={isSettingsActive ? 'page' : undefined}
              className={cn(
                'group relative flex items-center rounded-[13px] transition-colors duration-200',
                expanded
                  ? 'gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center',
                isSettingsActive
                  ? 'text-white'
                  : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
              )}
            >
              {isSettingsActive && (
                <motion.span
                  layoutId="superadmin-sidebar-active-pill"
                  transition={SPRING_SLIDE}
                  className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.28)]"
                />
              )}
              <span
                className={cn(
                  'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                  isSettingsActive
                    ? 'bg-[#B8E986]/22 text-[#B8E986]'
                    : 'bg-transparent'
                )}
              >
                <Settings
                  className={cn(
                    'h-[18px] w-[18px]',
                    isSettingsActive
                      ? 'text-[#B8E986]'
                      : 'text-[#7C867F] group-hover:text-[#3C4640]'
                  )}
                />
              </span>
              {expanded && (
                <span className="relative z-10 truncate">Pengaturan</span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              title="Keluar Super Admin"
              aria-label="Keluar Super Admin"
              className={cn(
                'group flex w-full items-center rounded-[13px] text-[#7C867F] hover:bg-[#FDECEC] hover:text-[#B91C1C] transition-colors duration-200 cursor-pointer',
                expanded
                  ? 'gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center'
              )}
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                <LogOut className="h-[18px] w-[18px]" />
              </span>
              {expanded && <span className="truncate">Keluar</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E6E8E3] bg-[#F8F9F7]/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo to="/super-admin" compact={false} className="min-w-0" />
            <span className="rounded-full bg-[#174C38] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#B8E986]">
              Super
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#5E6D64] active:bg-[#FDECEC] active:text-[#B91C1C] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </header>

        {/* Main Content Canvas */}
        <main
          className={cn(
            'min-w-0 transition-all duration-200 ease-out pb-24 lg:pb-10',
            expanded ? 'lg:pl-[260px]' : 'lg:pl-[76px]'
          )}
        >
          <div className="mx-auto w-full max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Bar */}
        <nav
          aria-label="Navigasi Mobile Super Admin"
          className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-[26px] border border-[#E6E8E3] bg-white/95 px-1.5 py-2 shadow-[0_12px_32px_rgba(24,35,29,0.12)] backdrop-blur lg:hidden"
        >
          {[
            {
              to: '/super-admin',
              label: 'Overview',
              icon: LayoutDashboard,
              exact: true,
            },
            { to: '/super-admin/users', label: 'Pengguna', icon: Users },
            { to: '/super-admin/models', label: 'Model AI', icon: Cpu },
            { to: '/super-admin/audit', label: 'Audit', icon: ScrollText },
            {
              to: '/super-admin/settings',
              label: 'Setelan',
              icon: Settings,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = isRouteMatch(pathname, item.to, item.exact);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl px-2.5 py-1.5 text-[10.5px] font-semibold transition-colors',
                  active ? 'bg-[#EAF4EE] text-[#174C38]' : 'text-[#6B7B72]'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout Confirmation */}
        <ResponsiveModal
          open={logoutConfirmOpen}
          onClose={() => setLogoutConfirmOpen(false)}
          title="Keluar dari Portal Super Admin?"
          subtitle={
            user?.email
              ? `Sesi Super Admin (${user.email}) akan diakhiri.`
              : 'Sesi Super Admin akan diakhiri dari perangkat ini.'
          }
        >
          <div className="mt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="rounded-full px-5"
              onClick={() => setLogoutConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              className="rounded-full px-5"
              onClick={handleConfirmSignOut}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Ya, Keluar
            </Button>
          </div>
        </ResponsiveModal>
      </div>
    </LayoutGroup>
  );
}
