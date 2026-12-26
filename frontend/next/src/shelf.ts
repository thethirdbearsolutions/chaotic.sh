/** Yesterday's copy, so the next visit opens on something true enough. */
export const shelf = {
    open: () => new Promise<IDBObjectStore>((ok, no) => {
        const r = indexedDB.open('chaotic-next', 2);
        r.onupgradeneeded = () => { if (r.result.objectStoreNames.contains('kept')) r.result.deleteObjectStore('kept'); r.result.createObjectStore('kept'); };
        r.onsuccess = () => ok(r.result.transaction('kept', 'readwrite').objectStore('kept'));
        r.onerror = () => no(r.error);
    }),
    read: (key: string) => shelf.open().then((s) => new Promise<any>((ok) => { const r = s.get(key); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })).catch(() => null),
    write: (key: string, value: unknown) => shelf.open().then((s) => { s.put(value, key); }).catch(() => {}),
};
