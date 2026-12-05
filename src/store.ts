// Persistence of the virtual disk: IndexedDB when available, memory otherwise.
export interface Store {
  readonly kind: 'indexeddb' | 'memory';
  load(): Promise<string | null>;
  save(data: string): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryStore implements Store {
  readonly kind = 'memory' as const;
  private data: string | null = null;
  load = () => Promise.resolve(this.data);
  save = (d: string) => {
    this.data = d;
    return Promise.resolve();
  };
  clear = () => {
    this.data = null;
    return Promise.resolve();
  };
}

const DB = 'evoos';
const TABLE = 'disk';
const KEY = 'system';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(TABLE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB error'));
  });
}

function request<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(TABLE, mode);
        const r = run(tx.objectStore(TABLE));
        tx.oncomplete = () => {
          db.close();
          resolve(r.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('transaction failed'));
        };
      }),
  );
}

export class IdbStore implements Store {
  readonly kind = 'indexeddb' as const;
  load = async () => ((await request('readonly', (s) => s.get(KEY))) as string | undefined) ?? null;
  save = async (d: string) => void (await request('readwrite', (s) => s.put(d, KEY)));
  clear = async () => void (await request('readwrite', (s) => s.delete(KEY)));
}

export async function createStore(): Promise<Store> {
  try {
    if (typeof indexedDB === 'undefined') return new MemoryStore();
    const s = new IdbStore();
    await s.load(); // probe: private modes can throw here
    return s;
  } catch {
    return new MemoryStore();
  }
}
