import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

/** Lets a page (e.g. the landing tunnel) reach the shared navbar without re-rendering it. */
export const PUBLIC_NAVBAR_ID = 'public-navbar';

const mobileNavListVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.04,
    },
  },
};

const mobileNavItemVariants: Variants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
  },
};

export const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Beranda' },
  { to: '/solusi', label: 'Solusi' },
  { to: '/cara-kerja', label: 'Cara Kerja' },
  { to: '/info-penyakit', label: 'Info Penyakit' },
  { to: '/edukasi', label: 'Edukasi' },
  { to: '/cuaca', label: 'Cuaca' },
] as const;

const barTransition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
};

/** Mounted once in App, above the page transition, so it stays put while pages change. */
export function PublicNavbar() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const portalTarget = isSuperAdmin
    ? { to: '/super-admin', label: 'Portal Super Admin' }
    : isAdmin
      ? { to: '/admin', label: 'Portal Dinas / PPL' }
      : { to: '/dashboard', label: 'Dashboard Petani' };

  // The navbar outlives each page, so close the mobile menu on any navigation (logo, back button)
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      id={PUBLIC_NAVBAR_ID}
      className="fixed inset-x-0 top-0 z-50 border-b border-[#E4E7E0]/80 bg-white/90 shadow-[0_8px_24px_-16px_rgba(16,36,26,0.18)] backdrop-blur-md"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2">
          <BrandLogo to="/" className="shrink-0" />

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1 text-[13px] font-medium"
          >
            {PUBLIC_NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'px-3.5 py-1.5 transition-colors',
                    isActive
                      ? 'text-[#167A49]'
                      : 'text-[#5E6D64] hover:text-[#18231D]'
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2">
            {user ? (
              <Link to={portalTarget.to}>
                <Button
                  size="sm"
                  className="rounded-2xl px-4 bg-[#174C38] hover:bg-[#103B2D]"
                  rightIcon={
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#B8E986]" />
                  }
                >
                  {portalTarget.label}
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-2xl px-4"
                  >
                    Masuk
                  </Button>
                </Link>
                <Link to="/diagnosis" className="shrink-0">
                  <Button
                    size="sm"
                    className="whitespace-nowrap rounded-2xl px-3.5 sm:px-4.5 bg-[#174C38] hover:bg-[#174C38] text-xs sm:text-[13px]"
                    rightIcon={
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#B8E986]" />
                    }
                  >
                    Mulai Diagnosis
                  </Button>
                </Link>
              </>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#E2E8DF] bg-[#F7F9F6] text-[#18231D] hover:bg-[#EFF2EC] transition-colors cursor-pointer"
          >
            <span className="relative flex h-4 w-4 flex-col items-center justify-center">
              <motion.span
                animate={{
                  y: mobileOpen ? 0 : -5,
                  rotate: mobileOpen ? 45 : 0,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-2xl bg-[#18231D]"
              />
              <motion.span
                animate={{
                  opacity: mobileOpen ? 0 : 1,
                  scaleX: mobileOpen ? 0.2 : 1,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-2xl bg-[#18231D]"
              />
              <motion.span
                animate={{
                  y: mobileOpen ? 0 : 5,
                  rotate: mobileOpen ? -45 : 0,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-2xl bg-[#18231D]"
              />
            </span>
          </motion.button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                key="mobile-nav-backdrop"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                onClick={() => setMobileOpen(false)}
                className="absolute inset-x-0 top-full h-dvh lg:hidden bg-[#174C38]/12"
              />
              {/* Floats below the bar: in flow it would stretch the white header, which then lingers on close */}
              <motion.div
                key="mobile-nav-dropdown"
                style={{ transformOrigin: 'top right' }}
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.97 }}
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 30,
                  mass: 0.85,
                }}
                className="absolute inset-x-4 top-full mt-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto sm:inset-x-6 lg:hidden rounded-3xl border border-[#E4E7E0] bg-white p-3 shadow-[0_18px_40px_-10px_rgba(16,36,26,0.18)]"
              >
                <motion.nav
                  variants={mobileNavListVariants}
                  initial="hidden"
                  animate="visible"
                  className="flex flex-col gap-0.5"
                >
                  {PUBLIC_NAV_LINKS.map((link) => (
                    <motion.div key={link.to} variants={mobileNavItemVariants}>
                      <NavLink
                        to={link.to}
                        end={link.to === '/'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'block px-4 py-2.5 text-sm font-medium transition-colors',
                            isActive ? 'text-[#167A49]' : 'text-[#18231D]'
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    </motion.div>
                  ))}
                </motion.nav>

                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.14, duration: 0.22, ease: 'easeOut' }}
                  className="mt-2 border-t border-[#E6E8E3] pt-3 flex flex-col gap-2"
                >
                  {user ? (
                    <Link
                      to={portalTarget.to}
                      onClick={() => setMobileOpen(false)}
                      className="w-full"
                    >
                      <Button
                        size="md"
                        className="w-full rounded-2xl bg-[#174C38] hover:bg-[#103B2D]"
                        rightIcon={
                          <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                        }
                      >
                        {portalTarget.label}
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setMobileOpen(false)}
                        className="w-full"
                      >
                        <Button
                          variant="outline"
                          size="md"
                          className="w-full rounded-2xl"
                        >
                          Masuk
                        </Button>
                      </Link>
                      <Link
                        to="/diagnosis"
                        onClick={() => setMobileOpen(false)}
                        className="w-full"
                      >
                        <Button
                          size="md"
                          className="w-full rounded-2xl bg-[#174C38] hover:bg-[#174C38]"
                          rightIcon={
                            <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                          }
                        >
                          Mulai Diagnosis
                        </Button>
                      </Link>
                    </>
                  )}
                </motion.div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
