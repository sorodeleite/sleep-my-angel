(function () {
  const DB_NAME = 'sleep-my-angel';
  const DB_VERSION = 4;
  const STORES = ['imported-audio', 'imported-books', 'offline-docs', 'mood-boards', 'mood-folders', 'mood-pins', 'mood-images', 'shift-images'];
  const VERSION = 2;
  const SCRIPT_DB_NAME = 'sma_scripts_media';
  const SCRIPT_STORE = 'blobs';

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        STORES.forEach(function (name) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
        });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Não consegui abrir os dados do aplicativo.')); };
      request.onblocked = function () { reject(new Error('Feche outras telas do Sleep My Angel e tente novamente.')); };
    });
  }

  function openScriptDatabase() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(SCRIPT_DB_NAME, 1);
      request.onupgradeneeded = function () {
        if (!request.result.objectStoreNames.contains(SCRIPT_STORE)) {
          request.result.createObjectStore(SCRIPT_STORE);
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Não consegui acessar as mídias dos scripts.')); };
      request.onblocked = function () { reject(new Error('Feche outras telas do Sleep My Angel e tente novamente.')); };
    });
  }

  function requestValue(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  async function encodeValue(value, zip, counter) {
    if (value instanceof Blob) {
      const name = 'files/' + counter.value++;
      zip.file(name, value);
      return { __smaBlob: name, type: value.type || '' };
    }
    if (Array.isArray(value)) {
      const result = [];
      for (const item of value) result.push(await encodeValue(item, zip, counter));
      return result;
    }
    if (value && typeof value === 'object') {
      const result = {};
      for (const key of Object.keys(value)) result[key] = await encodeValue(value[key], zip, counter);
      return result;
    }
    return value;
  }

  async function decodeValue(value, zip) {
    if (Array.isArray(value)) {
      const result = [];
      for (const item of value) result.push(await decodeValue(item, zip));
      return result;
    }
    if (value && typeof value === 'object') {
      if (typeof value.__smaBlob === 'string') {
        const file = zip.file(value.__smaBlob);
        if (!file) throw new Error('O backup está incompleto: um arquivo interno não foi encontrado.');
        return new Blob([await file.async('uint8array')], { type: value.type || '' });
      }
      const result = {};
      for (const key of Object.keys(value)) result[key] = await decodeValue(value[key], zip);
      return result;
    }
    return value;
  }

  async function exportBackup() {
    if (!window.JSZip || !('indexedDB' in window)) throw new Error('Não foi possível acessar os dados salvos.');
    const zip = new JSZip();
    const database = await openDatabase();
    const stores = {};
    const counter = { value: 0 };
    try {
      for (const name of STORES) {
        if (!database.objectStoreNames.contains(name)) {
          stores[name] = [];
          continue;
        }
        const transaction = database.transaction(name, 'readonly');
        const records = await requestValue(transaction.objectStore(name).getAll());
        const encoded = [];
        for (const record of records) encoded.push(await encodeValue(record, zip, counter));
        stores[name] = encoded;
      }
    } finally {
      database.close();
    }

    const scriptDatabase = await openScriptDatabase();
    const scriptMedia = [];
    try {
      if (scriptDatabase.objectStoreNames.contains(SCRIPT_STORE)) {
        const transaction = scriptDatabase.transaction(SCRIPT_STORE, 'readonly');
        const store = transaction.objectStore(SCRIPT_STORE);
        const results = await Promise.all([
          requestValue(store.getAllKeys()),
          requestValue(store.getAll())
        ]);
        const keys = results[0];
        const blobs = results[1];
        for (let index = 0; index < keys.length; index += 1) {
          scriptMedia.push({
            id: keys[index],
            blob: await encodeValue(blobs[index], zip, counter)
          });
        }
      }
    } finally {
      scriptDatabase.close();
    }

    const local = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      local[key] = localStorage.getItem(key);
    }
    zip.file('backup.json', JSON.stringify({
      format: 'sleep-my-angel-backup',
      version: VERSION,
      createdAt: new Date().toISOString(),
      localStorage: local,
      stores: stores,
      databases: {
        [SCRIPT_DB_NAME]: {
          [SCRIPT_STORE]: scriptMedia
        }
      }
    }));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } });
    const fileName = 'sleep-my-angel-backup-' + new Date().toISOString().slice(0, 10) + '.zip';
    const file = new File([blob], fileName, { type: 'application/zip' });
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      await navigator.share({ files: [file], title: 'Backup do Sleep My Angel' });
      return 'shared';
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    return 'download';
  }

  async function importBackup(file) {
    if (!window.JSZip || !file) throw new Error('Escolha um arquivo de backup .zip.');
    const zip = await JSZip.loadAsync(file);
    const manifestFile = zip.file('backup.json');
    if (!manifestFile) throw new Error('Esse arquivo não parece ser um backup do Sleep My Angel.');
    let manifest;
    try {
      manifest = JSON.parse(await manifestFile.async('string'));
    } catch (error) {
      throw new Error('Não consegui ler as informações deste backup. O arquivo pode estar danificado.');
    }
    if (!manifest || manifest.format !== 'sleep-my-angel-backup' || !Number.isInteger(manifest.version) || manifest.version < 1 || manifest.version > VERSION || !manifest.stores) {
      throw new Error('Esse backup não é compatível com esta versão do aplicativo.');
    }
    const restored = {};
    for (const name of STORES) {
      const records = manifest.stores[name] || [];
      if (!Array.isArray(records)) throw new Error('O backup está incompleto na seção ' + name + '.');
      restored[name] = [];
      for (const record of records) restored[name].push(await decodeValue(record, zip));
    }

    const database = await openDatabase();
    try {
      await new Promise(function (resolve, reject) {
        const availableStores = STORES.filter(function (name) { return database.objectStoreNames.contains(name); });
        const transaction = database.transaction(availableStores, 'readwrite');
        availableStores.forEach(function (name) {
          const store = transaction.objectStore(name);
          store.clear();
          restored[name].forEach(function (record) { store.put(record); });
        });
        transaction.oncomplete = resolve;
        transaction.onerror = function () { reject(transaction.error || new Error('Falha ao gravar os dados restaurados.')); };
        transaction.onabort = function () { reject(transaction.error || new Error('A restauração foi interrompida.')); };
      });
    } finally {
      database.close();
    }

    const scriptRecords = manifest.databases && manifest.databases[SCRIPT_DB_NAME]
      ? manifest.databases[SCRIPT_DB_NAME][SCRIPT_STORE]
      : null;
    if (scriptRecords !== null && scriptRecords !== undefined) {
      if (!Array.isArray(scriptRecords)) throw new Error('O backup está incompleto nas mídias dos scripts.');
      const decodedMedia = [];
      for (const record of scriptRecords) {
        if (!record || !Object.prototype.hasOwnProperty.call(record, 'id')) {
          throw new Error('O backup contém uma mídia de script inválida.');
        }
        decodedMedia.push({
          id: record.id,
          blob: await decodeValue(record.blob, zip)
        });
      }
      const scriptDatabase = await openScriptDatabase();
      try {
        await new Promise(function (resolve, reject) {
          const transaction = scriptDatabase.transaction(SCRIPT_STORE, 'readwrite');
          const store = transaction.objectStore(SCRIPT_STORE);
          store.clear();
          decodedMedia.forEach(function (record) { store.put(record.blob, record.id); });
          transaction.oncomplete = resolve;
          transaction.onerror = function () { reject(transaction.error || new Error('Falha ao restaurar as mídias dos scripts.')); };
          transaction.onabort = function () { reject(transaction.error || new Error('A restauração das mídias dos scripts foi interrompida.')); };
        });
      } finally {
        scriptDatabase.close();
      }
    }

    const restoredLocal = manifest.localStorage && typeof manifest.localStorage === 'object' ? manifest.localStorage : {};
    localStorage.clear();
    Object.entries(restoredLocal).forEach(function (entry) {
      localStorage.setItem(entry[0], entry[1]);
    });
  }

  let initialized = false;

  function init() {
    if (initialized) return;
    const exportButton = document.getElementById('backup-export');
    const importButton = document.getElementById('backup-import');
    const input = document.getElementById('backup-file');
    if (!exportButton || !importButton || !input) return;
    initialized = true;

    exportButton.addEventListener('click', async function () {
      exportButton.disabled = true;
      exportButton.textContent = 'preparando...';
      try {
        const result = await exportBackup();
        if (window.SMA) SMA.toast(result === 'shared' ? 'backup pronto! escolha onde guardar ou enviar 𖹭' : 'download do backup iniciado 𖹭');
      } catch (error) {
        if (error && error.name !== 'AbortError' && window.SMA) SMA.toast(error.message || 'não consegui criar o backup', 'error');
      } finally {
        exportButton.disabled = false;
        exportButton.textContent = 'exportar backup';
      }
    });

    importButton.addEventListener('click', function () {
      input.value = '';
      input.click();
    });

    input.addEventListener('change', async function () {
      const file = input.files && input.files[0];
      if (!file) return;
      importButton.disabled = true;
      importButton.textContent = 'lendo arquivo...';
      try {
        if (!/\.zip$/i.test(file.name) && file.type && !/zip|octet-stream/i.test(file.type)) {
          throw new Error('Escolha o arquivo .zip criado pelo Sleep My Angel.');
        }
        const confirmed = window.confirm('O arquivo "' + file.name + '" será importado e substituirá os dados atuais do Sleep My Angel. Deseja continuar?');
        if (!confirmed) return;
        await importBackup(file);
        window.alert('Backup importado com sucesso! O Sleep My Angel será reiniciado para carregar seus dados.');
        window.location.reload();
      } catch (error) {
        window.alert(error.message || 'Não consegui importar este backup.');
      } finally {
        input.value = '';
        importButton.disabled = false;
        importButton.textContent = 'importar backup';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.SMA = window.SMA || {};
  window.SMA.Backup = { init: init };
})();
