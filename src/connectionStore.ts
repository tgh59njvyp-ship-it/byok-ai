import { endpoint } from './api';
import { defaults, services, type Connection } from './providers';

const store = 'providers';
const encoder = new TextEncoder();
type Entry = { secret: CryptoKey; iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('byok-ai-connections', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveConnection({provider, key, baseUrl, format}:Connection) {
  let entry:Entry | undefined;
  if (key) {
    const secret = await window.crypto.subtle.generateKey({name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const data = await window.crypto.subtle.encrypt(
      {name:'AES-GCM', iv, additionalData:encoder.encode(provider)}, secret,
      encoder.encode(JSON.stringify({key, baseUrl, format}))
    );
    entry = {secret, iv, data};
  }
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const table = tx.objectStore(store);
      if (entry) table.put(entry, provider);
      else table.delete(provider);
    });
  } finally {
    db.close();
  }
}

export async function loadConnections() {
  const db = await openDatabase();
  const connections = {...defaults};
  try {
    const table = db.transaction(store).objectStore(store);
    await Promise.all(services.map(async ({id}) => {
      const entry = await new Promise<Entry | undefined>((resolve, reject) => {
        const request = table.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (!entry) return;
      try {
        const bytes = await window.crypto.subtle.decrypt(
          {name:'AES-GCM', iv:entry.iv, additionalData:encoder.encode(id)}, entry.secret, entry.data
        );
        const {key, baseUrl, format} = JSON.parse(new TextDecoder().decode(bytes));
        if (typeof key !== 'string' || !/^[\x21-\x7e]+$/.test(key) || typeof baseUrl !== 'string' || !['chat','responses','anthropic'].includes(format)) return;
        endpoint(baseUrl, format);
        connections[id] = {...defaults[id], key, baseUrl, format};
      } catch {
        // 1件が読めなくても、ほかのプロバイダは復元する。
      }
    }));
    return connections;
  } finally {
    db.close();
  }
}
