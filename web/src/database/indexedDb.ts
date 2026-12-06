import type { Message, PendingOutboundMessage, SosAlert } from '../types';

const DB_NAME = 'itantra_hybrid_web';
const DB_VERSION = 1;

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
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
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
