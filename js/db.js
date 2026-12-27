const DB = (() => {
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB'));
      const req = indexedDB.open(CONFIG.DB_NAME, CONFIG.DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(CONFIG.STORE)) {
          req.result.createObjectStore(CONFIG.STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    }).catch((err) => { dbPromise = null; throw err; });
    return dbPromise;
  }

  async function run(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(CONFIG.STORE, mode);
      const req = action(tx.objectStore(CONFIG.STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    saveGame: (game) => run('readwrite', (store) => store.put(game)),
    getAllGames: () => run('readonly', (store) => store.getAll()),
    deleteGame: (id) => run('readwrite', (store) => store.delete(id))
  };
})();
