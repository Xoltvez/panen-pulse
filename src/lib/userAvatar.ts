interface AvatarUserLike {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  identities?: Array<{
    identity_data?: Record<string, unknown> | null;
  }> | null;
}

function pickValidHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Extracts a user's OAuth profile photo URL (e.g., Google avatar_url / picture)
 * from Supabase Auth user metadata or linked identity payload.
 */
export function resolveUserAvatarUrl(
  user: AvatarUserLike | null | undefined
): string | null {
  if (!user) return null;
  const meta = user.user_metadata;
  const fromMeta =
    pickValidHttpUrl(meta?.avatar_url) ?? pickValidHttpUrl(meta?.picture);
  if (fromMeta) return fromMeta;

  if (Array.isArray(user.identities)) {
    for (const identity of user.identities) {
      const data = identity?.identity_data;
      const fromIdentity =
        pickValidHttpUrl(data?.avatar_url) ?? pickValidHttpUrl(data?.picture);
      if (fromIdentity) return fromIdentity;
    }
  }
  return null;
}

export function resolveUserDisplayName(
  user: AvatarUserLike | null | undefined,
  fallback = 'Petani'
): string {
  const meta = user?.user_metadata;
  const fullName =
    typeof meta?.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : typeof meta?.name === 'string' && meta.name.trim()
        ? meta.name.trim()
        : '';
  if (fullName) return fullName;
  const emailPrefix = user?.email?.split('@')[0]?.trim();
  return emailPrefix || fallback;
}
