import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface UserAvatarProps {
  src: string | null | undefined;
  name: string;
  className?: string;
  fallbackClassName?: string;
  fallbackIcon?: ReactNode;
}

/**
 * Circular user profile avatar that automatically renders OAuth photos
 * (such as Google profile pictures with no-referrer policy) and gracefully
 * falls back to initials or an icon when unavailable or offline.
 */
export function UserAvatar({
  src,
  name,
  className,
  fallbackClassName,
  fallbackIcon,
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = (name.trim().slice(0, 1) || 'P').toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`Foto profil ${name}`}
        referrerPolicy="no-referrer"
        loading="eager"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 rounded-full object-cover bg-[#E3EAD7]',
          className
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-[#E3EAD7] text-xs font-bold text-[#174C38]',
        className,
        fallbackClassName
      )}
    >
      {fallbackIcon ?? initial}
    </span>
  );
}
