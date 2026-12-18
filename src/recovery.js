// Keep the rolling copies outside localStorage so a full library doesn't need
// a second copy's worth of room in the primary store.
export const copyLimit = 5;
const storeName = "copies";

function transaction(mode, action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("still.recovery", 1);
    let expired = false;
    const timeout = setTimeout(() => {
      expired = true;
      reject(new Error("Local recovery storage is unavailable."));
    }, 5000);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: "id" });
      store.createIndex("createdAt", "createdAt");
    };
    request.onerror = () => { clearTimeout(timeout); reject(request.error); };
    request.onsuccess = () => {
      clearTimeout(timeout);
      const db = request.result;
      if (expired) { db.close(); return; }
      try {
        const tx = db.transaction(storeName, mode);
        const result = action(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(result?.result);
        tx.onabort = () => reject(tx.error || new Error("Local copy could not be saved."));
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export function saveCopy({ raw, day, words, reason = "", unreadable = false }) {
  const createdAt = Date.now();
  const id = reason ? "before-" + createdAt : "day-" + day;
  return transaction("readwrite", store => {
    store.put({ id, createdAt, reason, words, raw, unreadable });
    // Prune keys in the same transaction. An aborted write keeps older copies.
    let count = 0;
    const keys = store.index("createdAt").openKeyCursor(null, "prev");
    keys.onsuccess = () => {
      const key = keys.result;
      if (!key) return;
      if (++count > copyLimit) store.delete(key.primaryKey);
      key.continue();
    };
  });
}

export async function listCopies() {
  const rows = await transaction("readonly", store => store.getAll());
  return rows.sort((a, b) => b.createdAt - a.createdAt).map(({ id, createdAt, reason, words, unreadable }) =>
    ({ id, createdAt, reason, words, unreadable }));
}

export function readCopy(id) {
  return transaction("readonly", store => store.get(id));
}
