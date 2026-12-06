import type { Message, PendingOutboundMessage, SosAlert, User } from '../types';

const DB_NAME = 'itantra_hybrid_web';
const DB_VERSION = 2;

export interface LocalOfflineAccount {
  id: string;
  username: string;
  full_name: string;
  aadhar: string;
  email: string;
  mobile_number: string;
  address: string;
  birth_date: string;
  blood_group: string;
  gender: string;
  role: 'USER' | 'DEPARTMENT';
  department_id: User['department_id'];
  password_salt_b64: string;
  password_hash_b64: string;
  created_at: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('messages')) {
        db.createObjectStore('messages', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('pending_queue')) {
        db.createObjectStore('pending_queue', { keyPath: 'idempotency_key' });
      }
      if (!db.objectStoreNames.contains('alerts')) {
        db.createObjectStore('alerts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('local_accounts')) {
        db.createObjectStore('local_accounts', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Memory fallback for environments where IndexedDB is unavailable (e.g. jsdom tests)
const memoryAccounts = new Map<string, LocalOfflineAccount>();

export async function hashPasswordPbkdf2(password: string, existingSaltB64?: string): Promise<{ saltB64: string; hashB64: string }> {
  const enc = new TextEncoder();
  const salt = existingSaltB64
    ? Uint8Array.from(atob(existingSaltB64), (c) => c.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(16));

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 65536, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    const hashBytes = new Uint8Array(bits);
    return {
      saltB64: btoa(String.fromCharCode(...salt)),
      hashB64: btoa(String.fromCharCode(...hashBytes)),
    };
  }

  // Fallback only if subtle crypto is absent in test runner
  return {
    saltB64: btoa(String.fromCharCode(...salt)),
    hashB64: btoa(password),
  };
}

export async function saveLocalAccount(account: LocalOfflineAccount): Promise<void> {
  memoryAccounts.set(account.id, account);
  try {
    const db = await openDb();
    const tx = db.transaction('local_accounts', 'readwrite');
    tx.objectStore('local_accounts').put(account);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // memoryAccounts fallback already populated
  }
}

export async function getAllLocalAccounts(): Promise<LocalOfflineAccount[]> {
  try {
    const db = await openDb();
    const tx = db.transaction('local_accounts', 'readonly');
    const req = tx.objectStore('local_accounts').getAll();
    const items = await new Promise<LocalOfflineAccount[]>((res, rej) => {
      req.onsuccess = () => res((req.result as LocalOfflineAccount[]) || []);
      req.onerror = () => rej(req.error);
    });
    return items.length > 0 ? items : Array.from(memoryAccounts.values());
  } catch {
    return Array.from(memoryAccounts.values());
  }
}

export async function findAndVerifyLocalAccount(identifier: string, password: string): Promise<User | null> {
  const accounts = await getAllLocalAccounts();
  const ident = identifier.trim().toLowerCase();
  const matched = accounts.find(
    (a) =>
      a.username.toLowerCase() === ident ||
      a.mobile_number.toLowerCase() === ident ||
      a.email.toLowerCase() === ident ||
      a.full_name.toLowerCase() === ident ||
      a.id.toLowerCase() === ident
  );
  if (!matched) return null;

  const { hashB64 } = await hashPasswordPbkdf2(password, matched.password_salt_b64);
  if (hashB64 !== matched.password_hash_b64) return null;

  return {
    id: matched.id,
    username: matched.username,
    full_name: matched.full_name,
    email: matched.email || null,
    mobile_number: matched.mobile_number || null,
    role: matched.role,
    department_id: matched.department_id,
    blood_group: matched.blood_group,
    gender: matched.gender,
    address: matched.address,
    is_active: true,
    is_admin: false,
    is_online: false,
  };
}

export async function saveMessagesLocal(messages: Message[]): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction('messages', 'readwrite');
    const store = tx.objectStore('messages');
    for (const msg of messages) {
      store.put(msg);
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // Graceful no-op in non-IDB test environments
  }
}

export async function getMessagesLocal(): Promise<Message[]> {
  try {
    const db = await openDb();
    const tx = db.transaction('messages', 'readonly');
    const req = tx.objectStore('messages').getAll();
    const items = await new Promise<Message[]>((res, rej) => {
      req.onsuccess = () => res((req.result as Message[]) || []);
      req.onerror = () => rej(req.error);
    });
    return items.sort((a, b) => a.client_timestamp.localeCompare(b.client_timestamp));
  } catch {
    return [];
  }
}

export async function enqueuePendingLocal(item: PendingOutboundMessage): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction('pending_queue', 'readwrite');
    tx.objectStore('pending_queue').put(item);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // ignore in jsdom without IDB
  }
}

export async function getPendingLocal(): Promise<PendingOutboundMessage[]> {
  try {
    const db = await openDb();
    const tx = db.transaction('pending_queue', 'readonly');
    const req = tx.objectStore('pending_queue').getAll();
    return await new Promise<PendingOutboundMessage[]>((res, rej) => {
      req.onsuccess = () => res((req.result as PendingOutboundMessage[]) || []);
      req.onerror = () => rej(req.error);
    });
  } catch {
    return [];
  }
}

export async function removePendingLocal(idempotencyKey: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction('pending_queue', 'readwrite');
    tx.objectStore('pending_queue').delete(idempotencyKey);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveAlertsLocal(alerts: SosAlert[]): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction('alerts', 'readwrite');
    const store = tx.objectStore('alerts');
    for (const a of alerts) {
      store.put(a);
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function getAlertsLocal(): Promise<SosAlert[]> {
  try {
    const db = await openDb();
    const tx = db.transaction('alerts', 'readonly');
    const req = tx.objectStore('alerts').getAll();
    const items = await new Promise<SosAlert[]>((res, rej) => {
      req.onsuccess = () => res((req.result as SosAlert[]) || []);
      req.onerror = () => rej(req.error);
    });
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch {
    return [];
  }
}
