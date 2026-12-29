(function () {
  "use strict";

  var databaseName = "hugo-wallpaper-picker";
  var storeName = "wallpapers";
  var activeKey = "active";
  var databasePromise;

  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB is unavailable"));
        return;
      }
      var request = window.indexedDB.open(databaseName, 1);
      request.onupgradeneeded = function () {
        if (!request.result.objectStoreNames.contains(storeName)) request.result.createObjectStore(storeName);
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error("Unable to open IndexedDB")); };
    }).catch(function (error) {
      databasePromise = null;
      throw error;
    });
    return databasePromise;
  }

  function runTransaction(mode, action) {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(storeName, mode);
        var store = transaction.objectStore(storeName);
        var request = action(store);
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { reject(request.error || new Error("IndexedDB request failed")); };
        transaction.oncomplete = function () {};
        database.onversionchange = function () { database.close(); databasePromise = null; };
        transaction.onerror = function () { reject(transaction.error || new Error("IndexedDB transaction failed")); };
      });
    });
  }

  window.HugoWallpaperStore = {
    saveActive: function (item) {
      return runTransaction("readwrite", function (store) {
        return store.put({
          id: activeKey,
          file: item.file,
          src: item.url,
          name: item.name,
          path: item.path,
          kind: item.kind,
          source: item.source,
          rating: item.rating,
          savedAt: Date.now()
        }, activeKey);
      });
    },
    getActive: function () {
      return runTransaction("readonly", function (store) { return store.get(activeKey); });
    },
    clearActive: function () {
      return runTransaction("readwrite", function (store) { return store.delete(activeKey); });
    }
  };
})();
