/* ==========================================================================
   Qwen Skin Studio · Local Custom Skin Pack Store (customSkinStore.js)
   --------------------------------------------------------------------------
   Persists user-imported `.qwskin.zip` / `.json` skins & binary image Blobs
   in IndexedDB (`qwSkinPackDB`), with:
   - Zero localStorage 5MB quota blowup (images stored as Blobs in IDB)
   - Same-origin `blob:` Object URL cache (zero CORS tainting on Canvas intro!)
   - Resilient connection lifecycle (onclose/onversionchange/onabort recovery)
   - Graceful fallback to localStorage mirror for pure-JSON skins in restricted
     storage contexts
   - Unique ID conflict avoidance (including concurrent in-flight saves)
   Exposes `globalThis.__QWEN_SKIN_CUSTOM_STORE__`.
   ========================================================================== */
(function (root) {
  'use strict';

  const DB_NAME = 'qwSkinPackDB';
  const DB_VERSION = 1;
  const STORE_SKINS = 'skins';
  const STORE_ASSETS = 'assets';
  const MIRROR_KEY = 'qw-skin-custom-meta-v1';
  const IDB_SCHEME = 'idb:';

  let dbPromise = null;
  const blobUrlCache = new Map(); // idbKey -> objectUrl
  const cachedSkinsMap = new Map(); // skinId -> manifest
  const pendingSaveIds = new Set(); // guards against double-click ID collisions

  function hasIndexedDb() {
    try {
      return typeof indexedDB !== 'undefined' && !!indexedDB && typeof indexedDB.open === 'function';
    } catch (_) {
      return false;
    }
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (!hasIndexedDb()) {
      return Promise.reject(new Error('IndexedDB unavailable'));
    }
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_SKINS)) {
            db.createObjectStore(STORE_SKINS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_ASSETS)) {
            db.createObjectStore(STORE_ASSETS, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onclose = () => {
            dbPromise = null;
          };
          db.onversionchange = () => {
            try {
              db.close();
            } catch (_) {}
            dbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          dbPromise = null;
          reject(req.error || new Error('IndexedDB open failed'));
        };
        req.onblocked = () => {
          dbPromise = null;
          reject(new Error('IndexedDB open blocked'));
        };
      } catch (err) {
        dbPromise = null;
        reject(err);
      }
    });
    return dbPromise;
  }

  function readMetaMirror() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(MIRROR_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(s => s && s.id) : [];
    } catch (_) {
      return [];
    }
  }

  function writeMetaMirror(skinsList) {
    try {
      if (typeof localStorage === 'undefined') return;
      const safeList = (skinsList || []).map(s => ({ ...s, isCustom: true }));
      localStorage.setItem(MIRROR_KEY, JSON.stringify(safeList));
    } catch (_) {
      // Ignore quota / private-mode issues
    }
  }

  function resolveUniqueId(baseId, existingIds) {
    const taken = new Set(existingIds || []);
    if (!taken.has(baseId)) return baseId;
    let suffix = 2;
    while (taken.has(`${baseId}-${suffix}`) && suffix < 999) {
      suffix++;
    }
    return `${baseId}-${suffix}`;
  }

  function setBlobCacheEntry(key, blob) {
    const prev = blobUrlCache.get(key);
    if (prev) {
      try {
        URL.revokeObjectURL(prev);
      } catch (_) {}
    }
    const nextUrl = URL.createObjectURL(blob);
    blobUrlCache.set(key, nextUrl);
    return nextUrl;
  }

  function revokeSkinUrls(skinId) {
    const revoked = [];
    const prefix = `${skinId}/`;
    for (const [k, url] of blobUrlCache.entries()) {
      if (k.startsWith(prefix)) {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
        blobUrlCache.delete(k);
        revoked.push(url);
      }
    }
    return revoked;
  }

  function getCachedAssetUrl(ref) {
    if (!ref || typeof ref !== 'string' || !ref.startsWith(IDB_SCHEME)) return '';
    const key = ref.slice(IDB_SCHEME.length);
    return blobUrlCache.get(key) || '';
  }

  async function hydrateSkinAssets(db, skin) {
    if (!skin || !skin.assets || typeof skin.assets !== 'object') return;
    const keys = [];
    for (const val of Object.values(skin.assets)) {
      if (typeof val === 'string' && val.startsWith(IDB_SCHEME)) {
        const key = val.slice(IDB_SCHEME.length);
        if (!blobUrlCache.has(key)) keys.push(key);
      }
    }
    if (!keys.length) return;

    await new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        const tx = db.transaction(STORE_ASSETS, 'readonly');
        const store = tx.objectStore(STORE_ASSETS);
        let remaining = keys.length;
        const doneOne = () => {
          remaining--;
          if (remaining <= 0) finish();
        };
        tx.onabort = finish;
        tx.onerror = finish;
        for (const key of keys) {
          const req = store.get(key);
          req.onsuccess = () => {
            const rec = req.result;
            if (rec && rec.blob instanceof Blob) {
              setBlobCacheEntry(key, rec.blob);
            }
            doneOne();
          };
          req.onerror = doneOne;
        }
      } catch (_) {
        finish();
      }
    });
  }

  async function loadAllCustomSkins() {
    if (!hasIndexedDb()) {
      const mirrored = readMetaMirror();
      cachedSkinsMap.clear();
      for (const s of mirrored) cachedSkinsMap.set(s.id, s);
      return mirrored;
    }

    try {
      const db = await openDb();
      const skins = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SKINS, 'readonly');
        const req = tx.objectStore(STORE_SKINS).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB read aborted'));
        tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
      });

      skins.sort((a, b) => (a.importedAt || 0) - (b.importedAt || 0));
      for (const s of skins) {
        s.isCustom = true;
        await hydrateSkinAssets(db, s);
      }

      // Clean up Blob URLs for any skins that were removed in another tab
      const liveIds = new Set(skins.map(s => s.id));
      for (const oldId of cachedSkinsMap.keys()) {
        if (!liveIds.has(oldId)) {
          revokeSkinUrls(oldId);
        }
      }

      cachedSkinsMap.clear();
      for (const s of skins) cachedSkinsMap.set(s.id, s);
      writeMetaMirror(skins);
      return skins;
    } catch (_) {
      const mirrored = readMetaMirror();
      cachedSkinsMap.clear();
      for (const s of mirrored) cachedSkinsMap.set(s.id, s);
      return mirrored;
    }
  }

  function loadCustomSkinsSync() {
    if (cachedSkinsMap.size > 0) {
      return Array.from(cachedSkinsMap.values());
    }
    const mirrored = readMetaMirror();
    for (const s of mirrored) cachedSkinsMap.set(s.id, s);
    return mirrored;
  }

  async function saveInspectedPack(inspected, options = {}) {
    if (!inspected || !inspected.manifest) {
      throw new Error('缺少可保存的皮肤预检数据');
    }

    const customName = typeof options.name === 'string' && options.name.trim()
      ? options.name.trim().slice(0, 40)
      : inspected.manifest.name;

    const existingIds = [
      ...(options.reservedIds || []),
      ...Array.from(cachedSkinsMap.keys()),
      ...Array.from(pendingSaveIds)
    ];
    const packMod = root.__QWEN_SKIN_PACK__;
    const baseSlug = packMod && typeof packMod.slugifyId === 'function'
      ? packMod.slugifyId(inspected.manifest.id || customName, 'custom-skin')
      : String(inspected.manifest.id || 'custom-skin').toLowerCase().replace(/[^a-z0-9-]+/g, '-');

    const finalId = resolveUniqueId(baseSlug, existingIds);
    pendingSaveIds.add(finalId);

    try {
      const now = Date.now();
      const finalManifest = {
        ...inspected.manifest,
        id: finalId,
        name: customName,
        isCustom: true,
        importedAt: now,
        assets: {}
      };

      const assetRecords = [];
      for (const item of inspected.bundledAssets || []) {
        const safeSubKey = item.storageKey || item.filename;
        const key = `${finalId}/${safeSubKey}`;
        assetRecords.push({
          key,
          skinId: finalId,
          filename: item.filename,
          mime: item.mime,
          blob: item.blob
        });
        for (const slot of item.slots || []) {
          finalManifest.assets[slot] = `${IDB_SCHEME}${key}`;
        }
      }

      if (hasIndexedDb()) {
        try {
          const db = await openDb();
          await new Promise((resolve, reject) => {
            const tx = db.transaction([STORE_SKINS, STORE_ASSETS], 'readwrite');
            const skinStore = tx.objectStore(STORE_SKINS);
            const assetStore = tx.objectStore(STORE_ASSETS);

            for (const rec of assetRecords) {
              assetStore.put(rec);
            }
            skinStore.put(finalManifest);

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error || new Error('写入皮肤包到 IndexedDB 失败'));
            tx.onabort = () => reject(tx.error || new Error('皮肤包写入被中止'));
          });
        } catch (err) {
          // Pure JSON skins can still degrade cleanly to localStorage mirror in restricted/private browsing
          if (assetRecords.length > 0) {
            throw err;
          }
        }
      } else if (assetRecords.length > 0) {
        throw new Error('当前环境不支持 IndexedDB，无法持久化含图片素材的皮肤包');
      }

      // Populate live Blob URL cache immediately so the skin renders with zero latency
      for (const rec of assetRecords) {
        setBlobCacheEntry(rec.key, rec.blob);
      }

      cachedSkinsMap.set(finalId, finalManifest);
      writeMetaMirror(Array.from(cachedSkinsMap.values()));
      return finalManifest;
    } finally {
      pendingSaveIds.delete(finalId);
    }
  }

  async function deleteCustomSkin(skinId) {
    if (!skinId) return { deleted: false, revokedUrls: [] };
    const target = cachedSkinsMap.get(skinId);
    const assetKeys = [];
    if (target && target.assets) {
      for (const val of Object.values(target.assets)) {
        if (typeof val === 'string' && val.startsWith(IDB_SCHEME)) {
          assetKeys.push(val.slice(IDB_SCHEME.length));
        }
      }
    }

    if (hasIndexedDb()) {
      let db = null;
      try {
        db = await openDb();
      } catch (err) {
        // Only ignore open failure if skin has no IDB assets (pure-JSON mirror fallback)
        if (assetKeys.length > 0) {
          throw err;
        }
      }
      if (db) {
        await new Promise((resolve, reject) => {
          const tx = db.transaction([STORE_SKINS, STORE_ASSETS], 'readwrite');
          tx.objectStore(STORE_SKINS).delete(skinId);
          const aStore = tx.objectStore(STORE_ASSETS);
          for (const k of assetKeys) {
            aStore.delete(k);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('IndexedDB 删除失败'));
          tx.onabort = () => reject(tx.error || new Error('IndexedDB 删除事务被中止'));
        });
      }
    }

    const revokedUrls = revokeSkinUrls(skinId);
    cachedSkinsMap.delete(skinId);
    writeMetaMirror(Array.from(cachedSkinsMap.values()));
    return { deleted: true, revokedUrls };
  }

  async function getAssetBlob(ref) {
    if (!ref || typeof ref !== 'string' || !ref.startsWith(IDB_SCHEME)) return null;
    if (!hasIndexedDb()) return null;
    const key = ref.slice(IDB_SCHEME.length);
    try {
      const db = await openDb();
      return await new Promise(resolve => {
        let settled = false;
        const finish = val => {
          if (settled) return;
          settled = true;
          resolve(val);
        };
        const tx = db.transaction(STORE_ASSETS, 'readonly');
        tx.onabort = () => finish(null);
        tx.onerror = () => finish(null);
        const req = tx.objectStore(STORE_ASSETS).get(key);
        req.onsuccess = () => finish(req.result && req.result.blob instanceof Blob ? req.result.blob : null);
        req.onerror = () => finish(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function purgeAllCustomSkins() {
    const revokedUrls = [];
    for (const url of blobUrlCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
      revokedUrls.push(url);
    }
    blobUrlCache.clear();
    cachedSkinsMap.clear();
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(MIRROR_KEY);
    } catch (_) {}

    if (hasIndexedDb()) {
      try {
        if (dbPromise) {
          const db = await dbPromise.catch(() => null);
          if (db && typeof db.close === 'function') db.close();
          dbPromise = null;
        }
        await new Promise(resolve => {
          try {
            const req = indexedDB.deleteDatabase(DB_NAME);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
          } catch (_) {
            resolve();
          }
        });
      } catch (_) {}
    }
    return { purged: true, revokedUrls };
  }

  root.__QWEN_SKIN_CUSTOM_STORE__ = {
    IDB_SCHEME,
    MIRROR_KEY,
    loadAllCustomSkins,
    loadCustomSkinsSync,
    saveInspectedPack,
    deleteCustomSkin,
    purgeAllCustomSkins,
    getCachedAssetUrl,
    getAssetBlob
  };
})(globalThis);
