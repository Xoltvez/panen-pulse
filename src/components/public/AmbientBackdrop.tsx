import { cn } from '@/lib/utils';

/**
 * Shared page canvas for public pages: the #F3F4F1 base with soft forest/lime glows and a faint
 * dot grid, so consecutive sections read as one continuous surface instead of flat white blocks.
 * Place inside a `relative isolate` parent.
 */
export function AmbientBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}
    >
      <div className="absolute inset-0 bg-[#F3F4F1]" />
      <div className="absolute -left-48 -top-24 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(29,154,92,0.13),transparent_66%)]" />
      <div className="absolute -right-40 top-[30%] h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,rgba(184,233,134,0.24),transparent_66%)]" />
      <div className="absolute bottom-[-120px] left-[18%] h-[460px] w-[720px] rounded-full bg-[radial-gradient(ellipse,rgba(23,76,56,0.1),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(23,76,56,0.16)_1px,transparent_1px)] bg-[size:22px_22px] opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_55%)]" />
    </div>
  );
}
