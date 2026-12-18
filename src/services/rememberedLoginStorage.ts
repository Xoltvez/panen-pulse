const STORAGE_KEY = 'panenpulse_remembered_login_v1';
const IDB_NAME = 'panenpulse_device_vault';
const IDB_STORE = 'keys';
const KEY_ID = 'remember_login_aes_gcm';

interface StoredRememberedPayload {
  rememberMe?: unknown;
  email?: unknown;
  iv?: unknown;
  ct?: unknown;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
  });
}

async function getStoredCryptoKey(): Promise<CryptoKey | null> {
  const db = await openVaultDb();
  try {
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(KEY_ID);
      req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function getOrCreateCryptoKey(): Promise<CryptoKey> {
  const existing = await getStoredCryptoKey();
  if (existing) return existing;

  const key = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const db = await openVaultDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(key, KEY_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
  return key;
}

async function deleteCryptoKey(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return;
  }
  try {
    const db = await openVaultDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.delete(KEY_ID);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore IndexedDB cleanup errors
  }
}

export function readRememberedEmailSync(): {
  email: string;
  rememberMe: boolean;
} {
  if (typeof window === 'undefined') {
    return { email: '', rememberMe: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { email: '', rememberMe: false };
    const parsed = JSON.parse(raw) as StoredRememberedPayload;
    return {
      email: typeof parsed.email === 'string' ? parsed.email : '',
      rememberMe: Boolean(parsed.rememberMe),
    };
  } catch {
    return { email: '', rememberMe: false };
  }
}

export async function saveRememberedCredentials(
  email: string,
  password: string
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (
      window.crypto?.subtle &&
      typeof window.indexedDB !== 'undefined' &&
      password
    ) {
      const key = await getOrCreateCryptoKey();
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(password);
      const encrypted = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encoded
      );
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          rememberMe: true,
          email,
          iv: bytesToBase64(iv),
          ct: bytesToBase64(new Uint8Array(encrypted)),
        })
      );
      return;
    }

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ rememberMe: true, email })
    );
  } catch {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ rememberMe: true, email })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function loadRememberedCredentials(): Promise<{
  email: string;
  password: string;
  rememberMe: boolean;
}> {
  if (typeof window === 'undefined') {
    return { email: '', password: '', rememberMe: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { email: '', password: '', rememberMe: false };
    const parsed = JSON.parse(raw) as StoredRememberedPayload;
    const email = typeof parsed.email === 'string' ? parsed.email : '';
    const rememberMe = Boolean(parsed.rememberMe);

    if (
      !rememberMe ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.ct !== 'string' ||
      !window.crypto?.subtle ||
      typeof window.indexedDB === 'undefined'
    ) {
      return { email, password: '', rememberMe };
    }

    const key = await getStoredCryptoKey();
    if (!key) {
      return { email, password: '', rememberMe };
    }

    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(parsed.iv) },
      key,
      base64ToBytes(parsed.ct)
    );
    const password = new TextDecoder().decode(decrypted);
    return { email, password, rememberMe };
  } catch {
    const fallback = readRememberedEmailSync();
    return { ...fallback, password: '' };
  }
}

export async function clearRememberedCredentials(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  await deleteCryptoKey();
}
