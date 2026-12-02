(function () {
  const DB_NAME = 'sleep-my-angel';
  const DB_VERSION = 4;
  const STORES = ['imported-audio', 'imported-books', 'offline-docs', 'mood-boards', 'mood-folders', 'mood-pins', 'mood-images', 'shift-images'];
  const VERSION = 1;

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        STORES.forEach(function (name) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
        });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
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
        if (!file) throw new Error('O backup está incompleto.');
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
    database.close();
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
      stores: stores
    }));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } });
    const file = new File([blob], 'sleep-my-angel-backup-' + new Date().toISOString().slice(0, 10) + '.zip', { type: 'application/zip' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file], title: 'Backup do Sleep My Angel' });
      return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  async function importBackup(file) {
    if (!window.JSZip || !file) throw new Error('Escolha um arquivo de backup válido.');
    const zip = await JSZip.loadAsync(file);
    const manifestFile = zip.file('backup.json');
    if (!manifestFile) throw new Error('Esse arquivo não parece ser um backup do Sleep My Angel.');
    const manifest = JSON.parse(await manifestFile.async('string'));
    if (manifest.format !== 'sleep-my-angel-backup' || manifest.version !== VERSION || !manifest.stores) {
      throw new Error('Esse backup não é compatível com esta versão do aplicativo.');
    }
    const restored = {};
    for (const name of STORES) {
      const records = manifest.stores[name];
      if (!Array.isArray(records)) throw new Error('O backup está incompleto.');
      restored[name] = [];
      for (const record of records) restored[name].push(await decodeValue(record, zip));
    }
    const database = await openDatabase();
    await new Promise(function (resolve, reject) {
      const transaction = database.transaction(STORES.filter(name => database.objectStoreNames.contains(name)), 'readwrite');
      for (const name of STORES) {
        if (!database.objectStoreNames.contains(name)) continue;
        const store = transaction.objectStore(name);
        store.clear();
        restored[name].forEach(record => store.put(record));
      }
      transaction.oncomplete = resolve;
      transaction.onerror = function () { reject(transaction.error); };
      transaction.onabort = function () { reject(transaction.error); };
    });
    database.close();
    localStorage.clear();
    Object.entries(manifest.localStorage || {}).forEach(function (entry) {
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
      try {
        await exportBackup();
        if (window.SMA) SMA.toast('backup preparado com sucesso 𖹭');
      } catch (error) {
        if (error && error.name !== 'AbortError' && window.SMA) SMA.toast(error.message || 'não consegui criar o backup');
      } finally {
        exportButton.disabled = false;
      }
    });
    importButton.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', async function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (!window.confirm('Importar este backup vai substituir os dados atuais do Sleep My Angel. Faça um backup do estado atual antes de continuar. Deseja prosseguir?')) return;
      importButton.disabled = true;
      try {
        await importBackup(file);
        window.alert('Backup restaurado. O aplicativo será atualizado agora.');
        window.location.reload();
      } catch (error) {
        if (window.SMA) SMA.toast(error.message || 'não consegui restaurar o backup');
      } finally {
        importButton.disabled = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.SMA = window.SMA || {};
  window.SMA.Backup = { init: init };
})();