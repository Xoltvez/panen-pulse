import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumePendingOAuthRegion,
  hasDismissedLocationPrompt,
  markLocationPromptDismissed,
  savePendingOAuthRegion,
  shouldPromptFirstLoginLocation,
} from '@/lib/locationOnboarding';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

describe('locationOnboarding', () => {
  const localStorageMock = new MemoryStorage();
  const sessionStorageMock = new MemoryStorage();

  beforeEach(() => {
    localStorageMock.clear();
    sessionStorageMock.clear();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: localStorageMock,
        sessionStorage: sessionStorageMock,
      },
      configurable: true,
      writable: true,
    });
  });

  it('prompts once for a new authenticated non-demo farmer with empty default_location', () => {
    const base = {
      userId: 'google-user-1',
      isConfigured: true,
      isDemo: false,
      isAdmin: false,
      isSuperAdmin: false,
      authLoading: false,
      accountReady: true,
      loadError: false,
      profileLocation: '',
    };

    expect(shouldPromptFirstLoginLocation(base)).toBe(true);
    expect(hasDismissedLocationPrompt('google-user-1')).toBe(false);

    markLocationPromptDismissed('google-user-1');
    expect(hasDismissedLocationPrompt('google-user-1')).toBe(true);
    expect(shouldPromptFirstLoginLocation(base)).toBe(false);
  });

  it('never prompts for email-registered accounts that already have a location, demo accounts, admins, or load errors', () => {
    const base = {
      userId: 'user-2',
      isConfigured: true,
      isDemo: false,
      isAdmin: false,
      isSuperAdmin: false,
      authLoading: false,
      accountReady: true,
      loadError: false,
      profileLocation: '',
    };

    expect(
      shouldPromptFirstLoginLocation({
        ...base,
        profileLocation: 'Semarang, Jawa Tengah',
      })
    ).toBe(false);
    expect(shouldPromptFirstLoginLocation({ ...base, isDemo: true })).toBe(false);
    expect(shouldPromptFirstLoginLocation({ ...base, isAdmin: true })).toBe(false);
    expect(shouldPromptFirstLoginLocation({ ...base, isSuperAdmin: true })).toBe(
      false
    );
    expect(shouldPromptFirstLoginLocation({ ...base, loadError: true })).toBe(
      false
    );
    expect(shouldPromptFirstLoginLocation({ ...base, accountReady: false })).toBe(
      false
    );
  });

  it('stores and consumes a pending OAuth region exactly once', () => {
    savePendingOAuthRegion('  Wonosobo, Jawa Tengah  ');
    expect(consumePendingOAuthRegion()).toBe('Wonosobo, Jawa Tengah');
    expect(consumePendingOAuthRegion()).toBe('');
  });
});
