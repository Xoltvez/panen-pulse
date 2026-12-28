import { describe, expect, it } from 'vitest';
import {
  resolveUserAvatarUrl,
  resolveUserDisplayName,
} from '@/lib/userAvatar';

describe('userAvatar helpers', () => {
  it('resolves Google avatar_url and picture from user_metadata or identities', () => {
    expect(
      resolveUserAvatarUrl({
        user_metadata: {
          avatar_url: 'https://lh3.googleusercontent.com/a/avatar123=s96-c',
        },
      })
    ).toBe('https://lh3.googleusercontent.com/a/avatar123=s96-c');

    expect(
      resolveUserAvatarUrl({
        user_metadata: {
          picture: 'https://lh3.googleusercontent.com/a/pic456=s96-c',
        },
      })
    ).toBe('https://lh3.googleusercontent.com/a/pic456=s96-c');

    expect(
      resolveUserAvatarUrl({
        user_metadata: {},
        identities: [
          {
            identity_data: {
              avatar_url: 'https://lh3.googleusercontent.com/a/id789=s96-c',
            },
          },
        ],
      })
    ).toBe('https://lh3.googleusercontent.com/a/id789=s96-c');
  });

  it('rejects empty or non-http avatar URLs cleanly', () => {
    expect(resolveUserAvatarUrl(null)).toBeNull();
    expect(
      resolveUserAvatarUrl({
        user_metadata: { avatar_url: 'javascript:alert(1)' },
      })
    ).toBeNull();
    expect(
      resolveUserAvatarUrl({
        user_metadata: { avatar_url: '   ' },
      })
    ).toBeNull();
  });

  it('resolves display name from full_name, Google name, email prefix, or fallback', () => {
    expect(
      resolveUserDisplayName({
        user_metadata: { full_name: 'Yossika Putra' },
        email: 'yossika@gmail.com',
      })
    ).toBe('Yossika Putra');
    expect(
      resolveUserDisplayName({
        user_metadata: { name: 'Faiz Google' },
        email: 'faiz@gmail.com',
      })
    ).toBe('Faiz Google');
    expect(resolveUserDisplayName({ email: 'petani.baru@gmail.com' })).toBe(
      'petani.baru'
    );
    expect(resolveUserDisplayName(null, 'Petani')).toBe('Petani');
  });
});
