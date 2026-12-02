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

  async function decodeValue(value, zip) {
    if (Array.isArray(value)) {
      const result = [];
      for (const item of value) result.push(await decodeValue(item, zip));
      return result;
    }
    if (value && typeof value === 'object') {
      if (Object.prototype.hasOwnProperty.call(value, '__smaBlob')) {
        const name = value.__smaBlob;
        if (typeof name !== 'string' || !/^files\/[A-Za-z0-9._-]+$/.test(name)) {
          throw new Error('O backup contém uma referência de arquivo inválida.');
        }
        const file = zip.file(name);
        if (!file || file.dir) throw new Error('O backup está incompleto: um arquivo interno não foi encontrado.');
        return new Blob([await file.async('uint8array')], { type: typeof value.type === 'string' ? value.type : '' });
      }
      const result = {};
      for (const key of Object.keys(value)) result[key] = await decodeValue(value[key], zip);
      return result;
    }
    return value;
  }

  function transactionDone(transaction) {
    return new Promise(function (resolve, reject) {
      transaction.oncomplete = resolve;
      transaction.onerror = function () { reject(transaction.error || new Error('Falha ao gravar os dados.')); };
      transaction.onabort = function () { reject(transaction.error || new Error('A operação foi interrompida.')); };
    });
  }

  async function readStores(database) {
    const result = {};
    for (const name of STORES) {
      if (!database.objectStoreNames.contains(name)) {
        result[name] = [];
        continue;
      }
      const transaction = database.transaction(name, 'readonly');
      result[name] = await requestValue(transaction.objectStore(name).getAll());
    }
    return result;
  }

  async function writeStores(database, records) {
    const available = STORES.filter(function (name) {
      return database.objectStoreNames.contains(name);
    });
    if (!available.length) return;
    const transaction = database.transaction(available, 'readwrite');
    const done = transactionDone(transaction);
    available.forEach(function (name) {
      const store = transaction.objectStore(name);
      store.clear();
      records[name].forEach(function (record) { store.put(record); });
    });
    await done;
  }

  async function readScriptMedia(database) {
    if (!database.objectStoreNames.contains(SCRIPT_STORE)) return [];
    const transaction = database.transaction(SCRIPT_STORE, 'readonly');
    const store = transaction.objectStore(SCRIPT_STORE);
    const values = await Promise.all([
      requestValue(store.getAllKeys()),
      requestValue(store.getAll())
    ]);
    return values[0].map(function (id, index) {
      return { id: id, blob: values[1][index] };
    });
  }

  async function writeScriptMedia(database, records) {
    if (!database.objectStoreNames.contains(SCRIPT_STORE)) {
      throw new Error('O armazenamento de mídias dos scripts não está disponível.');
    }
    const transaction = database.transaction(SCRIPT_STORE, 'readwrite');
    const done = transactionDone(transaction);
    const store = transaction.objectStore(SCRIPT_STORE);
    store.clear();
    records.forEach(function (record) { store.put(record.blob, record.id); });
    await done;
  }

  function readLocalStorage() {
    const result = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      result[key] = localStorage.getItem(key);
    }
    return result;
  }

  function writeLocalStorage(values) {
    localStorage.clear();
    Object.entries(values).forEach(function (entry) {
      localStorage.setItem(entry[0], entry[1]);
    });
  }

  function validateArchive(zip, file) {
    if (!file || file.size > 1024 * 1024 * 1024) {
      throw new Error('O backup excede o limite de 1 GB.');
    }
    const entries = Object.values(zip.files);
    if (entries.length > 10000) throw new Error('O backup contém arquivos demais.');
    let expandedSize = 0;
    for (const entry of entries) {
      if (entry.dir) continue;
      const name = String(entry.name || '');
      if (name.startsWith('/') || name.includes('\\') || /^[A-Za-z]:/.test(name) || name.split('/').some(function (part) { return part === '..'; })) {
        throw new Error('O backup contém um caminho interno inválido.');
      }
      const size = entry._data && Number(entry._data.uncompressedSize);
      if (Number.isFinite(size) && size > 0) expandedSize += size;
      if (Number.isFinite(size) && size > 500 * 1024 * 1024) {
        throw new Error('Um arquivo interno do backup é grande demais.');
      }
      if (expandedSize > 2 * 1024 * 1024 * 1024) {
        throw new Error('O conteúdo descompactado do backup excede 2 GB.');
      }
    }
  }

  async function prepareBackup(file) {
    if (!window.JSZip || !file) throw new Error('Escolha um arquivo de backup .zip.');
    if (file.size > 1024 * 1024 * 1024) throw new Error('O backup excede o limite de 1 GB.');
    const metadataZip = await JSZip.loadAsync(file, { checkCRC32: false, createFolders: false });
    validateArchive(metadataZip, file);
    const zip = await JSZip.loadAsync(file, { checkCRC32: true, createFolders: false });
    validateArchive(zip, file);
    const manifestFile = zip.file('backup.json');
    if (!manifestFile || manifestFile.dir) {
      throw new Error('Esse arquivo não parece ser um backup do Sleep My Angel.');
    }
    const manifestSize = manifestFile._data && Number(manifestFile._data.uncompressedSize);
    if (Number.isFinite(manifestSize) && manifestSize > 16 * 1024 * 1024) {
      throw new Error('As informações do backup excedem o limite permitido.');
    }

    let manifest;
    try {
      manifest = JSON.parse(await manifestFile.async('string'));
    } catch (error) {
      throw new Error('Não consegui ler as informações deste backup. O arquivo pode estar danificado.');
    }

    if (!manifest || manifest.format !== 'sleep-my-angel-backup' ||
        !Number.isInteger(manifest.version) || manifest.version < 1 ||
        manifest.version > VERSION || !manifest.stores ||
        typeof manifest.stores !== 'object' || Array.isArray(manifest.stores)) {
      throw new Error('Esse backup não é compatível com esta versão do aplicativo.');
    }

    const restored = {};
    for (const name of STORES) {
      const records = manifest.stores[name] === undefined ? [] : manifest.stores[name];
      if (!Array.isArray(records)) throw new Error('O backup está incompleto na seção ' + name + '.');
      restored[name] = [];
      const seenIds = new Set();
      for (const encoded of records) {
        if (!encoded || typeof encoded !== 'object' || Array.isArray(encoded) ||
            !Object.prototype.hasOwnProperty.call(encoded, 'id') || encoded.id === null) {
          throw new Error('O backup contém um registro inválido na seção ' + name + '.');
        }
        const idType = typeof encoded.id;
        if ((idType !== 'string' && !(idType === 'number' && Number.isFinite(encoded.id))) ||
            seenIds.has(idType + ':' + String(encoded.id))) {
          throw new Error('O backup contém identificadores inválidos ou duplicados na seção ' + name + '.');
        }
        seenIds.add(idType + ':' + String(encoded.id));
        const record = await decodeValue(encoded, zip);
        if (!record || typeof record !== 'object' || Array.isArray(record) ||
            record.id !== encoded.id) {
          throw new Error('O backup contém um registro inválido na seção ' + name + '.');
        }
        restored[name].push(record);
      }
    }

    const rawScriptRecords = manifest.databases &&
      manifest.databases[SCRIPT_DB_NAME] &&
      manifest.databases[SCRIPT_DB_NAME][SCRIPT_STORE];
    const decodedMedia = rawScriptRecords === undefined || rawScriptRecords === null ? null : [];
    if (decodedMedia !== null) {
      if (!Array.isArray(rawScriptRecords)) throw new Error('O backup está incompleto nas mídias dos scripts.');
      const seenMediaIds = new Set();
      for (const record of rawScriptRecords) {
        if (!record || typeof record !== 'object' || Array.isArray(record) ||
            !Object.prototype.hasOwnProperty.call(record, 'id') || record.id === null ||
            !Object.prototype.hasOwnProperty.call(record, 'blob')) {
          throw new Error('O backup contém uma mídia de script inválida.');
        }
        const idType = typeof record.id;
        if ((idType !== 'string' && !(idType === 'number' && Number.isFinite(record.id))) ||
            seenMediaIds.has(idType + ':' + String(record.id))) {
          throw new Error('O backup contém mídias com identificadores inválidos ou duplicados.');
        }
        seenMediaIds.add(idType + ':' + String(record.id));
        decodedMedia.push({
          id: record.id,
          blob: await decodeValue(record.blob, zip)
        });
      }
    }

    const restoredLocal = manifest.localStorage === undefined ? {} : manifest.localStorage;
    if (!restoredLocal || typeof restoredLocal !== 'object' || Array.isArray(restoredLocal)) {
      throw new Error('O backup contém dados locais inválidos.');
    }
    for (const [key, value] of Object.entries(restoredLocal)) {
      if (typeof key !== 'string' || typeof value !== 'string') {
        throw new Error('O backup contém uma preferência inválida.');
      }
    }

    return { stores: restored, scriptMedia: decodedMedia, localStorage: restoredLocal };
  }

  async function importBackup(file) {
    const prepared = await prepareBackup(file);

    const database = await openDatabase();
    const scriptDatabase = await openScriptDatabase();
    let previousStores;
    let previousMedia;
    let previousLocal;
    try {
      previousStores = await readStores(database);
      previousMedia = await readScriptMedia(scriptDatabase);
      previousLocal = readLocalStorage();

      try {
        await writeStores(database, prepared.stores);
        if (prepared.scriptMedia !== null) await writeScriptMedia(scriptDatabase, prepared.scriptMedia);
        writeLocalStorage(prepared.localStorage);
      } catch (error) {
        let rollbackError = null;
        try { await writeStores(database, previousStores); } catch (restoreError) { rollbackError = restoreError; }
        if (prepared.scriptMedia !== null) {
          try { await writeScriptMedia(scriptDatabase, previousMedia); } catch (restoreError) { rollbackError = rollbackError || restoreError; }
        }
        try { writeLocalStorage(previousLocal); } catch (restoreError) { rollbackError = rollbackError || restoreError; }
        if (rollbackError) {
          throw new Error('A restauração falhou e a recuperação automática também encontrou um erro. Não feche o aplicativo; procure suporte. Detalhe: ' + error.message);
        }
        throw new Error('A restauração não foi concluída. Os dados anteriores foram recuperados. Detalhe: ' + error.message);
      }
    } finally {
      database.close();
      scriptDatabase.close();
    }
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
