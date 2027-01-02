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
        if (!req.result.objectStoreNames.contains(CONFIG.SAVE_STORE)) {
          req.result.createObjectStore(CONFIG.SAVE_STORE, { keyPath: 'id' });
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

  async function run(mode, action, name = CONFIG.STORE) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode);
      const req = action(tx.objectStore(name));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    saveGame: (game) => run('readwrite', (store) => store.put(game)),
    getAllGames: () => run('readonly', (store) => store.getAll()),
    getAllSaves: () => run('readonly', (store) => store.getAll(), CONFIG.SAVE_STORE),
    deleteGame: (id) => run('readwrite', (store) => store.delete(id)),
    clearGames: () => run('readwrite', (store) => store.clear()),
    deleteSave: (id) => run('readwrite', (store) => store.delete(id), CONFIG.SAVE_STORE),
    getSave: async (id) => {
      const row = await run('readonly', (store) => store.get(id), CONFIG.SAVE_STORE);
      return row ? row.data : null;
    },
    putSave: (id, data) => run('readwrite', (store) => store.put({ id, data }), CONFIG.SAVE_STORE)
  };
})();
