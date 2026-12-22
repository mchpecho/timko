// IndexedDB storage. Events and settings only; all rules live in logic.js.
const NAME = 'timko';
const VERSION = 1;

let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('events', { keyPath: 'id' }).createIndex('ts', 'ts');
      db.createObjectStore('settings', { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

// Runs fn(tx) in one transaction; resolves with the request fn returns once the transaction commits.
// Any failure aborts the whole transaction, so a half-done write never reaches disk.
async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const out = fn(tx);
    tx.oncomplete = () => resolve(out?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const putEvent = (e) => run('events', 'readwrite', (tx) => tx.objectStore('events').put(e)).then(() => undefined);
export const deleteEvent = (id) => run('events', 'readwrite', (tx) => tx.objectStore('events').delete(id)).then(() => undefined);
export const allEvents = () => run('events', 'readonly', (tx) => tx.objectStore('events').getAll()).then((r) => r.sort((a, b) => b.ts - a.ts || b.upd - a.upd));

export function replaceAll(events) {
  return run('events', 'readwrite', (tx) => {
    const store = tx.objectStore('events');
    store.clear();
    for (const e of events) store.put(e);
  }).then(() => undefined);
}

export const getSetting = (k) => run('settings', 'readonly', (tx) => tx.objectStore('settings').get(k)).then((r) => r?.v);
export const setSetting = (k, v) => run('settings', 'readwrite', (tx) => tx.objectStore('settings').put({ k, v })).then(() => undefined);
