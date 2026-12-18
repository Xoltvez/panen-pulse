import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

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

const barTransition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function PublicNavbar({ className }: { className?: string }) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className={cn('sticky top-0 z-40 pt-3', className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 sm:h-15 items-center justify-between gap-2 rounded-full border border-white/75 bg-white/88 px-3.5 sm:px-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_30px_-8px_rgba(16,36,26,0.12)] backdrop-blur-md">
          <BrandLogo to="/" className="shrink-0" />

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#5E6D64]">
            <a
              href="#solusi"
              className="hover:text-[#18231D] transition-colors"
            >
              Solusi
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-[#18231D] transition-colors"
            >
              Cara Kerja
            </a>
            <a
              href="#info-penyakit"
              className="hover:text-[#18231D] transition-colors"
            >
              Info Penyakit
            </a>
            <a
              href="#edukasi"
              className="hover:text-[#18231D] transition-colors"
            >
              Edukasi
            </a>
            <a
              href="#cuaca"
              className="hover:text-[#18231D] transition-colors"
            >
              Cuaca
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {user ? (
              <Link to="/dashboard">
                <Button
                  size="sm"
                  className="rounded-full px-4 bg-[#10241A] hover:bg-[#174C38]"
                  rightIcon={
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#B8E986]" />
                  }
                >
                  Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-flex">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full px-4"
                  >
                    Masuk
                  </Button>
                </Link>
                <Link to="/diagnosis" className="shrink-0">
                  <Button
                    size="sm"
                    className="whitespace-nowrap rounded-full px-3.5 sm:px-4.5 bg-[#10241A] hover:bg-[#174C38] text-xs sm:text-[13px]"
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
            className="md:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E2E8DF] bg-[#F7F9F6] text-[#18231D] hover:bg-[#EFF2EC] transition-colors cursor-pointer"
          >
            <span className="relative flex h-4 w-4 flex-col items-center justify-center">
              <motion.span
                animate={{
                  y: mobileOpen ? 0 : -5,
                  rotate: mobileOpen ? 45 : 0,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-full bg-[#18231D]"
              />
              <motion.span
                animate={{
                  opacity: mobileOpen ? 0 : 1,
                  scaleX: mobileOpen ? 0.2 : 1,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-full bg-[#18231D]"
              />
              <motion.span
                animate={{
                  y: mobileOpen ? 0 : 5,
                  rotate: mobileOpen ? -45 : 0,
                }}
                transition={barTransition}
                className="absolute h-[1.75px] w-4 rounded-full bg-[#18231D]"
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
                className="fixed inset-0 z-[-1] md:hidden bg-[#10241A]/12 backdrop-blur-[2px]"
              />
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
                className="md:hidden mt-2 overflow-hidden rounded-3xl border border-white/80 bg-white/92 p-3 shadow-[0_18px_40px_-10px_rgba(16,36,26,0.18)] backdrop-blur-xl"
              >
                <motion.nav
                  variants={mobileNavListVariants}
                  initial="hidden"
                  animate="visible"
                  className="flex flex-col gap-0.5"
                >
                  <motion.a
                    variants={mobileNavItemVariants}
                    href="#solusi"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#18231D] hover:bg-[#F3F5F0] transition-colors"
                  >
                    Solusi
                  </motion.a>
                  <motion.a
                    variants={mobileNavItemVariants}
                    href="#cara-kerja"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#18231D] hover:bg-[#F3F5F0] transition-colors"
                  >
                    Cara Kerja
                  </motion.a>
                  <motion.a
                    variants={mobileNavItemVariants}
                    href="#info-penyakit"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#18231D] hover:bg-[#F3F5F0] transition-colors"
                  >
                    Info Penyakit
                  </motion.a>
                  <motion.a
                    variants={mobileNavItemVariants}
                    href="#edukasi"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#18231D] hover:bg-[#F3F5F0] transition-colors"
                  >
                    Edukasi
                  </motion.a>
                  <motion.a
                    variants={mobileNavItemVariants}
                    href="#cuaca"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[#18231D] hover:bg-[#F3F5F0] transition-colors"
                  >
                    Cuaca
                  </motion.a>
                </motion.nav>

                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.14, duration: 0.22, ease: 'easeOut' }}
                  className="mt-2 border-t border-[#E6E8E3] pt-3 flex flex-col gap-2"
                >
                  {user ? (
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="w-full"
                    >
                      <Button
                        size="md"
                        className="w-full rounded-full bg-[#10241A] hover:bg-[#174C38]"
                        rightIcon={
                          <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                        }
                      >
                        Dashboard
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
                          className="w-full rounded-full"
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
                          className="w-full rounded-full bg-[#10241A] hover:bg-[#174C38]"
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
