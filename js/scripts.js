(function () {
  const SMA = (window.SMA = window.SMA || {});
  const STORAGE_KEY = 'sma_scripts_v1';
  const DB_NAME = 'sma_scripts_media';
  const STORE_NAME = 'blobs';
  const STICKER_MANIFEST_URL = 'assets/stickers/manifest.json';
  const DOC_MEDIA_PREFIX = 'sma-media:';
  const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  const MAX_IMPORT_FILE = 120 * 1024 * 1024;
  const MAX_IMPORT_TOTAL = 240 * 1024 * 1024;
  const MAX_ZIP_ENTRIES = 5000;
  const MAX_ZIP_UNCOMPRESSED = 420 * 1024 * 1024;
  const MAX_IMPORT_IMAGES = 220;
  const MAX_IMPORT_PAGES = 150;
  const MAX_PASTE_IMAGES = 12;

  const ACCEPTED_IMPORT = /\.(zip|html?|docx|md|txt)$/i;
  const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?)$/i;

  const CATEGORY_LABELS = {
    all: 'todos',
    agere: 'fofos',
    animais: 'bichinhos',
    canetinhas: 'canetinhas',
    comidinhas: 'comidinhas',
    coracaozinhos: 'corações',
    emoticons: 'emoticons',
    lacinhos: 'lacinhos',
    natureza: 'natureza',
    pelucias: 'pelúcias',
    pooftie: 'pooftie',
    random: 'variados',
    'rendinhas-e-bordas': 'rendinhas'
  };

  const PAGE_ICONS = ['🦢', '🎀', '🕯️', '📖', '🌙', '🌷', '🧸', '💌', '🩰', '✨', '🍓', '🎧'];
  const CARD_TINTS = ['cream', 'rose', 'sage', 'butter', 'lavender'];
  const MODE_ALIASES = { pagina: 'texto', texto: 'texto', misto: 'lado', lado: 'lado', quadro: 'quadro' };

  let root = null;
  let initialized = false;
  let dbPromise = null;
  const blobUrlCache = new Map();
  let storageWarningShown = false;

  let stickerState = {
    loaded: false,
    loading: false,
    all: [],
    categories: ['all'],
    activeCategory: 'all',
    query: '',
    open: false
  };

  let ui = {
    addMenuOpen: false,
    importOpen: false,
    importBusy: false,
    importStatus: null
  };

  let state = {
    activePageId: null,
    sidebarOpen: true,
    focusMode: false,
    query: '',
    pages: []
  };

  let dragSession = null;

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function esc(value) {
    return SMA.escapeHTML ? SMA.escapeHTML(value) : String(value || '');
  }

  function toast(msg, tone) {
    if (typeof SMA.toast === 'function') SMA.toast(msg, tone);
  }

  function pageViewMode(page) {
    return MODE_ALIASES[page && page.mode] || 'lado';
  }

  function sourceLabel(source) {
    if (source === 'notion') return 'importado do notion';
    if (source === 'drive') return 'importado do google docs';
    return 'importado de arquivo';
  }

  function sourceIcon(source) {
    if (source === 'notion') return '📝';
    if (source === 'drive') return '📄';
    return '📥';
  }

  function fileNameTitle(name) {
    if (SMA.fileNameTitle) return SMA.fileNameTitle(name);
    return String(name || '').replace(/\.[^.]+$/, '').trim();
  }

  function mimeFromPath(path) {
    const ext = String(path || '').split('.').pop().toLowerCase();
    const map = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      avif: 'image/avif',
      bmp: 'image/bmp',
      svg: 'image/svg+xml',
      tif: 'image/tiff',
      tiff: 'image/tiff'
    };
    return map[ext] || 'application/octet-stream';
  }

  function sanitizeRichHtml(value) {
    const source = String(value == null ? '' : value);
    const allowed = new Set([
      'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'MARK', 'SMALL',
      'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG',
      'HR', 'PRE', 'CODE', 'SPAN', 'DIV', 'FIGURE', 'FIGCAPTION', 'TABLE',
      'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DETAILS', 'SUMMARY'
    ]);
    const blocked = new Set([
      'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE',
      'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION', 'VIDEO', 'AUDIO',
      'SOURCE', 'LINK', 'META', 'BASE', 'CANVAS', 'NOSCRIPT'
    ]);
    let parsed;
    try {
      parsed = new DOMParser().parseFromString(source, 'text/html');
    } catch (error) {
      return esc(source);
    }
    const output = document.createElement('div');

    function safeUrl(raw, image) {
      const value = String(raw || '').trim();
      if (!value || /^\s*javascript:/i.test(value) || /^\s*vbscript:/i.test(value)) return '';
      if (!image && value.indexOf('sma-page::') === 0) return value;
      if (image && /^data:image\/(?:png|jpeg|gif|webp|avif|bmp);base64,/i.test(value)) return value;
      try {
        const url = new URL(value, document.baseURI);
        if (url.protocol === 'https:' || url.protocol === 'http:' || (!image && url.protocol === 'mailto:')) return url.href;
      } catch (error) {}
      return '';
    }

    function copyChildren(sourceNode, targetNode) {
      Array.from(sourceNode.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          targetNode.appendChild(document.createTextNode(child.nodeValue || ''));
          return;
        }
        if (child.nodeType !== 1) return;
        const tag = child.tagName.toUpperCase();
        if (blocked.has(tag)) return;
        if (!allowed.has(tag)) {
          copyChildren(child, targetNode);
          return;
        }
        const clean = document.createElement(tag.toLowerCase());
        const classTokens = String(child.getAttribute('class') || '').split(/\s+/).filter(function (name) {
          return /^sma-[a-z0-9-]+$/.test(name);
        });
        if (classTokens.length) clean.setAttribute('class', classTokens.join(' '));
        const align = String(child.getAttribute('data-align') || '');
        if (/^(left|center|right)$/.test(align)) clean.setAttribute('data-align', align);
        const width = String(child.getAttribute('data-width') || '');
        if (/^(40|60|100)$/.test(width)) clean.setAttribute('data-width', width);
        const cols = String(child.getAttribute('data-cols') || '');
        if (/^[2-4]$/.test(cols)) clean.setAttribute('data-cols', cols);
        if (tag === 'DETAILS' && child.hasAttribute('open')) clean.setAttribute('open', '');
        if (tag === 'A') {
          const href = safeUrl(child.getAttribute('href'), false);
          if (href) {
            clean.setAttribute('href', href);
            if (/^https?:/i.test(href)) {
              clean.setAttribute('target', '_blank');
              clean.setAttribute('rel', 'noopener noreferrer');
            }
          }
          const title = child.getAttribute('title');
          if (title) clean.setAttribute('title', title.slice(0, 240));
        } else if (tag === 'IMG') {
          const mediaId = String(child.getAttribute('data-media-id') || '').trim();
          if (mediaId && /^[A-Za-z0-9_-]+$/.test(mediaId)) {
            clean.setAttribute('data-media-id', mediaId);
            clean.setAttribute('src', DOC_MEDIA_PREFIX + mediaId);
          } else {
            const src = safeUrl(child.getAttribute('src'), true);
            if (!src) return;
            clean.setAttribute('src', src);
          }
          clean.setAttribute('alt', (child.getAttribute('alt') || '').slice(0, 240));
          const title = child.getAttribute('title');
          if (title) clean.setAttribute('title', title.slice(0, 240));
        } else if (tag === 'TD' || tag === 'TH') {
          const colspan = child.getAttribute('colspan');
          if (colspan && /^\d{1,2}$/.test(colspan)) clean.setAttribute('colspan', colspan);
        }
        targetNode.appendChild(clean);
        if (tag !== 'IMG' && tag !== 'BR' && tag !== 'HR') copyChildren(child, clean);
      });
    }

    copyChildren(parsed.body, output);
    return output.innerHTML;
  }

  function displayDocHtml(html) {
    return sanitizeRichHtml(html).replace(/src="sma-media:[^"]*"/gi, 'src="' + TRANSPARENT_PIXEL + '"');
  }

  function collectDocMediaIds(html) {
    const ids = new Set();
    const source = String(html || '');
    const pattern = /(?:sma-media:|data-media-id=["'])([A-Za-z0-9_-]+)/g;
    let match;
    while ((match = pattern.exec(source))) ids.add(match[1]);
    return ids;
  }

  function pageMediaIds(page) {
    const ids = new Set();
    if (!page) return ids;
    (page.cards || []).forEach(function (card) {
      if (card && card.mediaId) ids.add(card.mediaId);
    });
    collectDocMediaIds(page.docHtml).forEach(function (id) { ids.add(id); });
    return ids;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  async function saveBlob(id, blob) {
    const db = await openDb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = function () { resolve(id); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  async function getBlob(id) {
    if (!id) return null;
    try {
      const db = await openDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    } catch (error) {
      return null;
    }
  }

  async function getBlobUrl(id) {
    if (!id) return '';
    if (blobUrlCache.has(id)) return blobUrlCache.get(id);
    try {
      const blob = await getBlob(id);
      if (!blob) return '';
      const url = URL.createObjectURL(blob);
      blobUrlCache.set(id, url);
      return url;
    } catch (error) {
      return '';
    }
  }

  async function deleteBlob(id) {
    if (!id) return;
    const stillUsed = state.pages.some(function (page) {
      return pageMediaIds(page).has(id);
    });
    if (stillUsed) return;
    const cached = blobUrlCache.get(id);
    if (cached) {
      URL.revokeObjectURL(cached);
      blobUrlCache.delete(id);
    }
    try {
      const db = await openDb();
      await new Promise(function (resolve) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch (error) {}
  }

  function hydrateMedia(scope) {
    if (!scope) return;
    const els = scope.querySelectorAll('img[data-media-id], video[data-media-id], audio[data-media-id]');
    els.forEach(function (el) {
      const id = el.getAttribute('data-media-id');
      if (!id) return;
      getBlobUrl(id).then(function (url) {
        if (url && el.isConnected) {
          if (el.getAttribute('src') !== url) el.setAttribute('src', url);
          el.classList.remove('is-missing-media');
        } else if (el.isConnected) {
          el.classList.add('is-missing-media');
        }
      });
    });
  }

  function removeObjectUrl(url) {
    if (url && /^blob:/i.test(url)) {
      try { URL.revokeObjectURL(url); } catch (error) {}
    }
  }

  async function optimizeImageBlob(blob, limit) {
    if (!blob || !/^image\//i.test(blob.type || '')) return blob;
    if (/gif|svg/i.test(blob.type)) return blob;
    const max = limit || 1800;
    try {
      const bitmap = await createImageBitmap(blob);
      const longest = Math.max(bitmap.width || 0, bitmap.height || 0);
      if (longest <= max && blob.size < 1100 * 1024) {
        if (typeof bitmap.close === 'function') bitmap.close();
        return blob;
      }
      const scale = Math.min(1, max / Math.max(1, longest));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((bitmap.width || 1) * scale));
      canvas.height = Math.max(1, Math.round((bitmap.height || 1) * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (typeof bitmap.close === 'function') bitmap.close();
      const outType = /png/i.test(blob.type) ? 'image/png' : 'image/jpeg';
      const optimized = await new Promise(function (resolve) {
        canvas.toBlob(resolve, outType, 0.86);
      });
      return optimized && optimized.size && optimized.size < blob.size ? optimized : blob;
    } catch (error) {
      return blob;
    }
  }

  async function storeImageBlob(blob, name) {
    const optimized = await optimizeImageBlob(blob, 1800);
    const id = uid('media');
    const type = optimized.type || blob.type || 'application/octet-stream';
    const file = new File([optimized], name || 'imagem', { type: type });
    await saveBlob(id, file);
    return id;
  }

  function dataUrlToBlob(dataUrl) {
    const value = String(dataUrl || '');
    const match = /^data:([^;,]+)?((?:;[^,]*)*),(.*)$/i.exec(value);
    if (!match) return null;
    const mime = match[1] || 'application/octet-stream';
    const meta = match[2] || '';
    const data = match[3] || '';
    try {
      if (/;base64/i.test(meta)) {
        const binary = atob(data.replace(/\s+/g, ''));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      }
      return new Blob([decodeURIComponent(data)], { type: mime });
    } catch (error) {
      return null;
    }
  }

  async function fetchImageBlob(url, timeoutMs) {
    try {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 12000) : null;
      const response = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'force-cache',
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!response.ok) return null;
      const blob = await response.blob();
      if (!blob || !blob.size || blob.size > 18 * 1024 * 1024) return null;
      if (blob.type && !/^image\//i.test(blob.type)) return null;
      return blob;
    } catch (error) {
      return null;
    }
  }

  async function normalizeDocImages(editor) {
    if (!editor) return;
    const page = activePage();
    if (!page) return;
    const imgs = Array.from(editor.querySelectorAll('img')).filter(function (img) {
      if (img.getAttribute('data-media-id')) return false;
      const src = img.getAttribute('src') || '';
      return /^data:image\//i.test(src) || /^blob:/i.test(src) || /^https?:/i.test(src);
    }).slice(0, MAX_PASTE_IMAGES);
    if (!imgs.length) return;

    let changed = false;
    let failed = 0;
    for (const img of imgs) {
      if (!img.isConnected) continue;
      const src = img.getAttribute('src') || '';
      let blob = null;
      if (/^data:image\//i.test(src)) {
        blob = dataUrlToBlob(src);
      } else if (/^blob:/i.test(src)) {
        try {
          const response = await fetch(src);
          if (response.ok) blob = await response.blob();
        } catch (error) {}
      } else if (/^https?:/i.test(src)) {
        blob = await fetchImageBlob(src, 6000);
        if (!blob) failed += 1;
      }
      if (!blob) continue;
      try {
        const id = await storeImageBlob(blob, img.getAttribute('alt') || 'imagem colada');
        if (!img.isConnected) continue;
        img.setAttribute('data-media-id', id);
        img.setAttribute('src', DOC_MEDIA_PREFIX + id);
        img.removeAttribute('srcset');
        removeObjectUrl(src);
        changed = true;
      } catch (error) {}
    }
    if (changed) {
      page.docHtml = sanitizeRichHtml(editor.innerHTML);
      persist();
    }
    hydrateMedia(editor);
    updateDocStats();
    if (failed) {
      toast('algumas imagens externas não puderam ser baixadas. importe o arquivo exportado para manter todas');
    }
  }

  async function insertSafeEditorPaste(event, editor) {
    if (!event.clipboardData) return false;
    event.preventDefault();
    const html = event.clipboardData.getData('text/html');
    const plain = event.clipboardData.getData('text/plain');
    const files = Array.from(event.clipboardData.files || []).filter(function (file) {
      return file && /^image\//i.test(file.type || '');
    });

    if (html) {
      const safe = sanitizeRichHtml(html);
      if (safe) document.execCommand('insertHTML', false, safe);
    } else if (plain) {
      document.execCommand('insertText', false, plain);
    } else if (files.length) {
      files.slice(0, MAX_PASTE_IMAGES).forEach(function (file) {
        const url = URL.createObjectURL(file);
        document.execCommand('insertHTML', false, '<img src="' + url + '" alt="">');
      });
    }

    const page = activePage();
    if (page) {
      page.docHtml = sanitizeRichHtml(editor.innerHTML);
      persist();
    }
    hydrateMedia(editor);
    normalizeDocImages(editor);
    updateDocStats();
    return true;
  }

  function defaultPages() {
    return [
      {
        id: uid('page'),
        icon: '🦢',
        title: 'meu script principal',
        subtitle: 'um cantinho meio notion, meio milanote — texto de um lado, quadro do outro',
        mode: 'lado',
        docHtml: '<p>Escreva aqui seu script, afirmações, rotina ou cenas detalhadas. Você pode <strong>copiar e colar</strong> direto daqui, organizar em listas ou montar um quadro visual.</p>',
        cards: [
          {
            id: uid('card'),
            type: 'note',
            x: 28,
            y: 26,
            w: 250,
            h: 170,
            z: 2,
            tint: 'cream',
            title: '✨ cena da manhã',
            body: 'Acordo tranquila, sentindo a luz suave pela janela. Tudo já está no lugar certo.'
          },
          {
            id: uid('card'),
            type: 'todo',
            x: 304,
            y: 26,
            w: 235,
            h: 185,
            z: 3,
            tint: 'rose',
            title: 'checklist do script',
            items: [
              { id: uid('it'), text: 'aparência & estilo', done: true },
              { id: uid('it'), text: 'quarto e cantinho', done: false },
              { id: uid('it'), text: 'áudio & trilha sonora', done: false }
            ]
          }
        ]
      }
    ];
  }

  function fixStickerPath(value) {
    const src = String(value == null ? '' : value);
    if (!src) return '';
    const marker = '/little-place/assets/';
    const at = src.indexOf(marker);
    if (at >= 0) return 'assets/' + src.slice(at + marker.length);
    if (src.indexOf('little-place/assets/') === 0) return src.slice('little-place/'.length);
    return src;
  }

  function migratePages(pages) {
    let changed = false;
    pages.forEach(function (page) {
      if (typeof page.docHtml === 'string') {
        const safeHtml = sanitizeRichHtml(page.docHtml);
        if (safeHtml !== page.docHtml) {
          page.docHtml = safeHtml;
          changed = true;
        }
      }
      const mode = pageViewMode(page);
      if (page.mode !== mode) {
        page.mode = mode;
        changed = true;
      }
      (page.cards || []).forEach(function (card) {
        if (card && card.type === 'sticker') {
          const next = fixStickerPath(card.src);
          if (next !== card.src) {
            card.src = next;
            changed = true;
          }
        }
      });
    });
    return changed;
  }

  function loadState() {
    const saved = SMA.readJSON ? SMA.readJSON(STORAGE_KEY, null) : null;
    if (saved && Array.isArray(saved.pages) && saved.pages.length > 0) {
      state.pages = saved.pages;
      state.activePageId = saved.activePageId || saved.pages[0].id;
      state.sidebarOpen = saved.sidebarOpen !== false;
      if (migratePages(state.pages)) {
        persistState();
      }
    } else {
      state.pages = defaultPages();
      state.activePageId = state.pages[0].id;
      state.sidebarOpen = true;
    }
    if (window.innerWidth <= 820) state.sidebarOpen = false;
  }

  function persistState() {
    if (!SMA.writeJSON) return false;
    const saved = SMA.writeJSON(STORAGE_KEY, {
      activePageId: state.activePageId,
      sidebarOpen: state.sidebarOpen,
      pages: state.pages
    });
    if (!saved && !storageWarningShown) {
      storageWarningShown = true;
      toast('não consegui salvar as alterações dos scripts. faça um backup e libere espaço no aparelho', 'error');
    } else if (saved) {
      storageWarningShown = false;
    }
    return saved;
  }

  const persist = SMA.debounce(persistState, 180);

  function saveNow() {
    return persistState();
  }

  function activePage() {
    return state.pages.find(function (p) { return p.id === state.activePageId; }) || state.pages[0] || null;
  }

  function maxZ(page) {
    if (!page || !Array.isArray(page.cards)) return 1;
    return page.cards.reduce(function (acc, item) {
      return Math.max(acc, Number(item.z) || 1);
    }, 1);
  }

  function nextCardCoords(page) {
    const count = (page && page.cards ? page.cards.length : 0);
    const col = count % 2;
    const row = Math.floor(count / 2) % 4;
    return {
      x: 28 + col * 270,
      y: 28 + row * 192
    };
  }

  function addPage(initial, focusEditor) {
    const page = Object.assign({
      id: uid('page'),
      icon: PAGE_ICONS[state.pages.length % PAGE_ICONS.length],
      title: 'novo script',
      subtitle: 'escreva, cole referências ou monte um quadro',
      mode: 'texto',
      docHtml: '<p></p>',
      cards: []
    }, initial || {});
    page.mode = pageViewMode(page);
    state.pages.push(page);
    state.activePageId = page.id;
    saveNow();
    render();
    if (focusEditor) focusDocEditor();
    else focusTitleInput();
    return page;
  }

  let docCaret = null;
  let docImageEl = null;

  function rememberDocCaret() {
    const editor = root && root.querySelector('#scripts-doc-editor');
    const selection = window.getSelection();
    if (!editor || !selection || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) docCaret = range.cloneRange();
  }

  function currentDocRange(editor) {
    const selection = window.getSelection();
    if (selection && selection.rangeCount) {
      const range = selection.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) return range;
    }
    if (docCaret && editor.contains(docCaret.commonAncestorContainer)) return docCaret.cloneRange();
    return null;
  }

  function placeDocCaret(editor, range) {
    const selection = window.getSelection();
    editor.focus();
    if (selection && range) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    docCaret = range ? range.cloneRange() : null;
  }

  function insertDocBlock(editor, node) {
    const range = currentDocRange(editor);
    let anchor = null;
    if (range) {
      let start = range.startContainer;
      if (start && start.nodeType === 3) start = start.parentNode;
      anchor = start && start.closest ? start.closest('p, li, h1, h2, h3, h4, blockquote, figure, details') : null;
      if (anchor && !editor.contains(anchor)) anchor = null;
    }
    if (anchor) {
      const empty = !String(anchor.textContent || '').trim() && !anchor.querySelector('img');
      if (empty) anchor.replaceWith(node);
      else anchor.parentNode.insertBefore(node, anchor.nextSibling);
    } else if (range) {
      range.deleteContents();
      range.insertNode(node);
    } else {
      editor.appendChild(node);
    }
    const paragraph = document.createElement('p');
    paragraph.innerHTML = '<br>';
    if (node.parentNode) node.parentNode.insertBefore(paragraph, node.nextSibling);
    const after = document.createRange();
    after.setStart(paragraph, 0);
    after.collapse(true);
    placeDocCaret(editor, after);
    return node;
  }

  function insertDocInline(editor, node) {
    const range = currentDocRange(editor);
    if (range) {
      range.deleteContents();
      range.insertNode(node);
    } else {
      editor.appendChild(node);
    }
    const after = document.createRange();
    after.setStartAfter(node);
    after.collapse(true);
    placeDocCaret(editor, after);
    return node;
  }

  function selectDocImage(image) {
    if (docImageEl && docImageEl !== image) docImageEl.classList.remove('is-doc-selected');
    docImageEl = image || null;
    if (docImageEl) docImageEl.classList.add('is-doc-selected');
    syncDocImageBar();
  }

  function docImageHost(image) {
    const figure = image && image.closest ? image.closest('figure') : null;
    return figure || image;
  }

  function syncDocImageBar() {
    const bar = root && root.querySelector('#scripts-doc-imgbar');
    if (!bar) return;
    const image = docImageEl && docImageEl.isConnected ? docImageEl : null;
    bar.hidden = !image;
    if (!image) return;
    const host = docImageHost(image);
    bar.querySelectorAll('[data-doc-img]').forEach(function (button) {
      const action = button.getAttribute('data-doc-img');
      const active = action === 'align-' + (host.getAttribute('data-align') || 'center')
        || action === 'width-' + (host.getAttribute('data-width') || '100');
      button.classList.toggle('is-active', active);
    });
  }

  function applyDocImageAction(image, action) {
    if (!image) return;
    if (action === 'remove') {
      const figure = image.closest('figure');
      if (figure && figure.querySelectorAll('img').length === 1) figure.remove();
      else image.remove();
      selectDocImage(null);
      return;
    }
    const host = docImageHost(image);
    if (action.indexOf('align-') === 0) host.setAttribute('data-align', action.slice(6));
    else if (action.indexOf('width-') === 0) host.setAttribute('data-width', action.slice(6));
    selectDocImage(image);
  }

  function focusDocEditor() {
    const editor = root && root.querySelector('#scripts-doc-editor');
    if (!editor) return;
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    requestAnimationFrame(function () {
      if (editor.isConnected) editor.scrollIntoView({ block: 'center' });
    });
  }

  function focusTitleInput() {
    const input = root && root.querySelector('#scripts-title-input');
    if (!input) return;
    input.focus();
    input.select();
  }

  async function duplicatePage(pageId) {
    const src = state.pages.find(function (p) { return p.id === pageId; });
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = uid('page');
    copy.title = (copy.title || 'script') + ' (cópia)';
    copy.mode = pageViewMode(copy);
    let missingMedia = false;

    for (const card of copy.cards || []) {
      card.id = uid('card');
      if (!card.mediaId) continue;
      const originalMediaId = card.mediaId;
      const blob = await getBlob(originalMediaId);
      if (!blob) {
        card.mediaId = '';
        missingMedia = true;
        continue;
      }
      const copiedMediaId = uid('media');
      try {
        await saveBlob(copiedMediaId, blob);
        card.mediaId = copiedMediaId;
      } catch (error) {
        card.mediaId = '';
        missingMedia = true;
      }
    }

    const docIds = Array.from(collectDocMediaIds(src.docHtml));
    for (const oldId of docIds) {
      const blob = await getBlob(oldId);
      if (!blob) {
        missingMedia = true;
        continue;
      }
      const newId = uid('media');
      try {
        await saveBlob(newId, blob);
        copy.docHtml = String(copy.docHtml || '')
          .split(DOC_MEDIA_PREFIX + oldId).join(DOC_MEDIA_PREFIX + newId)
          .split('data-media-id="' + oldId + '"').join('data-media-id="' + newId + '"')
          .split("data-media-id='" + oldId + "'").join("data-media-id='" + newId + "'");
      } catch (error) {
        missingMedia = true;
      }
    }

    state.pages.push(copy);
    state.activePageId = copy.id;
    saveNow();
    render();
    toast(missingMedia ? 'script copiado, mas alguma mídia não pôde ser recuperada' : 'script duplicado com todas as mídias');
  }

  function removePage(pageId) {
    if (state.pages.length <= 1) {
      toast('precisa ficar pelo menos um script');
      return;
    }
    const page = state.pages.find(function (p) { return p.id === pageId; });
    if (!page) return;
    const mediaIds = Array.from(pageMediaIds(page));
    state.pages = state.pages.filter(function (p) { return p.id !== pageId; });
    state.pages.forEach(function (p) {
      if (p.parentId === pageId) {
        if (page.parentId && state.pages.some(function (item) { return item.id === page.parentId; })) {
          p.parentId = page.parentId;
        } else {
          delete p.parentId;
        }
      }
    });
    mediaIds.forEach(function (mediaId) { deleteBlob(mediaId); });
    if (state.activePageId === pageId) {
      state.activePageId = state.pages[0].id;
    }
    saveNow();
    render();
  }

  function addCardToActive(card) {
    const page = activePage();
    if (!page) return null;
    const coords = nextCardCoords(page);
    const created = Object.assign({
      id: uid('card'),
      x: coords.x,
      y: coords.y,
      w: 240,
      h: 170,
      z: maxZ(page) + 1,
      tint: 'cream'
    }, card);
    page.cards.push(created);
    saveNow();
    renderBoard();
    return created;
  }

  async function addMediaFiles(files, forcedKind, dropPos) {
    const page = activePage();
    if (!page || !files || !files.length) return;
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const mime = String(file.type || '').toLowerCase();
      let kind = forcedKind || '';
      if (!kind) {
        if (mime.startsWith('image/')) kind = 'photo';
        else if (mime.startsWith('video/')) kind = 'video';
        else if (mime.startsWith('audio/')) kind = 'audio';
      }
      if (!kind) continue;
      const mediaId = uid('media');
      await saveBlob(mediaId, file);
      const offset = i * 24;
      const base = dropPos
        ? { x: Math.max(12, dropPos.x + offset), y: Math.max(12, dropPos.y + offset) }
        : nextCardCoords(page);
      const dims = kind === 'audio'
        ? { w: 270, h: 120 }
        : kind === 'video'
          ? { w: 290, h: 225 }
          : { w: 240, h: 210 };
      page.cards.push({
        id: uid('card'),
        type: kind,
        mediaId: mediaId,
        fileName: file.name || kind,
        caption: (file.name || '').replace(/\.[^.]+$/, ''),
        x: base.x,
        y: base.y,
        w: dims.w,
        h: dims.h,
        z: maxZ(page) + 1,
        tint: 'cream'
      });
    }
    saveNow();
    renderBoard();
  }

  function copyText(text, label) {
    const value = String(text || '').trim();
    if (!value) {
      toast('nada para copiar ainda');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(function () {
        toast(label || 'copiado!');
      }).catch(function () {
        fallbackCopy(value, label);
      });
    } else {
      fallbackCopy(value, label);
    }
  }

  function fallbackCopy(value, label) {
    const area = document.createElement('textarea');
    area.value = value;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      toast(label || 'copiado!');
    } catch (error) {
      toast('não deu para copiar');
    }
    area.remove();
  }

  async function pasteFromClipboard() {
    if (!navigator.clipboard) {
      toast('use Ctrl+V no quadro para colar');
      return;
    }
    try {
      if (navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(function (t) { return t.startsWith('image/'); });
          if (imgType) {
            const blob = await item.getType(imgType);
            await addMediaFiles([blob], 'photo');
            toast('foto colada no quadro');
            return;
          }
        }
      }
      if (navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          addCardToActive({
            type: 'note',
            title: 'nota colada',
            body: text.trim(),
            w: 260,
            h: 175
          });
          toast('texto colado como nota');
          return;
        }
      }
      toast('use Ctrl+V no quadro para colar');
    } catch (error) {
      toast('use Ctrl+V no quadro para colar');
    }
  }

  function spotifyEmbedUrl(raw) {
    const value = String(raw || '').trim();
    const match = value.match(/^https?:\/\/(?:open\.)?spotify\.com\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)(?:[/?#]|$)/i);
    if (!match) return '';
    return 'https://open.spotify.com/embed/' + match[1].toLowerCase() + '/' + match[2];
  }

  async function addDocImages(files) {
    const editor = root && root.querySelector('#scripts-doc-editor');
    const page = activePage();
    if (!editor || !page || !files || !files.length) return;
    let added = 0;
    for (const file of Array.from(files)) {
      if (!file || !/^image\//i.test(file.type || '')) continue;
      try {
        const id = await storeImageBlob(file, file.name || 'imagem');
        const img = document.createElement('img');
        img.setAttribute('data-media-id', id);
        img.setAttribute('src', DOC_MEDIA_PREFIX + id);
        img.setAttribute('alt', (file.name || '').replace(/\.[^.]+$/, ''));
        const figure = document.createElement('figure');
        figure.className = 'sma-figure';
        figure.setAttribute('data-align', 'center');
        figure.setAttribute('data-width', '100');
        figure.appendChild(img);
        insertDocBlock(editor, figure);
        added += 1;
      } catch (error) {}
    }
    if (!added) {
      toast('não consegui adicionar essa imagem');
      return;
    }
    page.docHtml = sanitizeRichHtml(editor.innerHTML);
    saveNow();
    hydrateMedia(editor);
    updateDocStats();
    toast(added === 1 ? 'imagem adicionada ao texto' : added + ' imagens adicionadas ao texto');
  }

  function buildImportPage(result, fallbackTitle) {
    const source = result.source || 'file';
    const title = String(result.title || fallbackTitle || 'script importado').replace(/\s+/g, ' ').trim().slice(0, 140);
    const page = {
      id: uid('page'),
      icon: sourceIcon(source),
      title: title || 'script importado',
      subtitle: sourceLabel(source),
      mode: 'texto',
      docHtml: sanitizeRichHtml(result.docHtml || ''),
      cards: []
    };
    if (result.parentId) page.parentId = result.parentId;
    if (result.sourcePath) page._sourcePath = result.sourcePath;
    return page;
  }

  function normalizeZipPath(value) {
    return String(value || '')
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .replace(/\/+/g, '/');
  }

  function resolveRelativePath(baseDir, relative) {
    const clean = normalizeZipPath(relative);
    if (!baseDir) return clean;
    const parts = (baseDir + '/' + clean).split('/');
    const output = [];
    parts.forEach(function (part) {
      if (!part || part === '.') return;
      if (part === '..') output.pop();
      else output.push(part);
    });
    return output.join('/');
  }

  function buildZipImageIndex(entries) {
    const byPath = new Map();
    const byBase = new Map();
    entries.forEach(function (entry) {
      if (!entry || entry.dir || !IMAGE_EXT.test(entry.name)) return;
      const full = normalizeZipPath(entry.name).toLowerCase();
      byPath.set(full, entry);
      const base = full.split('/').pop();
      if (base && !byBase.has(base)) byBase.set(base, entry);
    });
    return { byPath: byPath, byBase: byBase };
  }

  function zipImageEntry(index, htmlPath, src) {
    const raw = String(src || '').trim();
    if (!raw || /^(?:data:|https?:|blob:|javascript:)/i.test(raw)) return null;
    let decoded = raw.split('#')[0].split('?')[0];
    try { decoded = decodeURIComponent(decoded); } catch (error) {}
    const baseDir = htmlPath && htmlPath.indexOf('/') >= 0 ? htmlPath.slice(0, htmlPath.lastIndexOf('/')) : '';
    const candidates = [
      resolveRelativePath(baseDir, decoded),
      normalizeZipPath(decoded)
    ];
    for (const candidate of candidates) {
      const entry = index.byPath.get(candidate.toLowerCase());
      if (entry) return entry;
    }
    const base = normalizeZipPath(decoded).split('/').pop().toLowerCase();
    return index.byBase.get(base) || null;
  }

  async function zipEntryBlob(entry) {
    if (!entry) return null;
    const buffer = await entry.async('arraybuffer');
    return new Blob([buffer], { type: mimeFromPath(entry.name) });
  }

  function zipPageTarget(htmlPath, href, byPath) {
    const raw = String(href || '').trim();
    if (!raw || /^(?:https?:|mailto:|tel:|data:|blob:|javascript:|#)/i.test(raw)) return '';
    if (raw.indexOf('sma-page::') === 0) return '';
    let decoded = raw.split('#')[0].split('?')[0];
    try { decoded = decodeURIComponent(decoded); } catch (error) {}
    if (!/\.html?$/i.test(decoded)) return '';
    const baseDir = htmlPath && htmlPath.indexOf('/') >= 0 ? htmlPath.slice(0, htmlPath.lastIndexOf('/')) : '';
    const candidates = [
      resolveRelativePath(baseDir, decoded),
      normalizeZipPath(decoded)
    ];
    for (const candidate of candidates) {
      const key = candidate.toLowerCase();
      if (byPath.has(key)) return key;
    }
    const base = normalizeZipPath(decoded).split('/').pop().toLowerCase();
    for (const key of byPath.keys()) {
      if (key.split('/').pop() === base) return key;
    }
    return '';
  }

  function rewriteZipPageLinks(htmlText, htmlPath, byPath) {
    let doc;
    try {
      doc = new DOMParser().parseFromString(String(htmlText || ''), 'text/html');
    } catch (error) {
      return htmlText;
    }
    let changed = false;
    Array.from(doc.querySelectorAll('a[href]')).forEach(function (anchor) {
      const target = zipPageTarget(htmlPath, anchor.getAttribute('href'), byPath);
      if (!target) return;
      anchor.setAttribute('href', 'sma-page::' + encodeURIComponent(target));
      changed = true;
    });
    if (!changed) return htmlText;
    try {
      return doc.documentElement.outerHTML;
    } catch (error) {
      return htmlText;
    }
  }

  function decodePageToken(value) {
    let decoded = String(value || '');
    try { decoded = decodeURIComponent(decoded); } catch (error) {}
    return decoded;
  }

  function linkImportedZipPages(pages) {
    const byPath = new Map();
    pages.forEach(function (page) {
      if (page && page._sourcePath) byPath.set(page._sourcePath, page);
    });
    if (!byPath.size) {
      pages.forEach(function (page) { if (page) delete page._sourcePath; });
      return;
    }
    const parentOf = new Map();
    pages.forEach(function (page) {
      if (!page) return;
      const html = String(page.docHtml || '');
      const pattern = /href="sma-page::([^"]+)"/gi;
      const seen = new Set();
      let match;
      while ((match = pattern.exec(html))) {
        const targetPath = decodePageToken(match[1]);
        const child = byPath.get(targetPath);
        if (!child || child === page || seen.has(child.id)) continue;
        seen.add(child.id);
        if (!parentOf.has(child.id)) parentOf.set(child.id, page.id);
      }
      page.docHtml = html.replace(/href="sma-page::([^"]+)"/gi, function (whole, token) {
        const targetPath = decodePageToken(token);
        const target = byPath.get(targetPath);
        if (!target) return whole;
        return 'href="sma-page::' + encodeURIComponent(target.id) + '"';
      });
    });
    const ancestors = function (pageId) {
      const chain = new Set();
      let current = parentOf.get(pageId);
      while (current && !chain.has(current)) {
        chain.add(current);
        current = parentOf.get(current);
      }
      return chain;
    };
    parentOf.forEach(function (parentId, childId) {
      if (parentId === childId) return;
      if (ancestors(parentId).has(childId)) return;
      const child = pages.find(function (page) { return page && page.id === childId; });
      if (child) child.parentId = parentId;
    });
    pages.forEach(function (page) {
      if (!page) return;
      delete page._sourcePath;
      if (page.parentId && !pages.some(function (item) { return item && item.id === page.parentId; })) {
        delete page.parentId;
      }
    });
  }

  function detectHtmlSource(doc) {
    if (!doc) return 'file';
    const generatorMeta = doc.querySelector('meta[name="generator"]');
    const generator = generatorMeta ? String(generatorMeta.getAttribute('content') || '') : '';
    if (/notion/i.test(generator)) return 'notion';
    if (/google/i.test(generator)) return 'drive';
    if (doc.querySelector('.notion-page-content, .notion-page, .page-body')) return 'notion';
    if (doc.querySelector('[id^="docs-internal-guid"], .docs-editor')) return 'drive';
    return 'file';
  }

  function htmlTitle(doc, fallback) {
    const candidates = [
      doc && doc.querySelector('.page-title'),
      doc && doc.querySelector('header h1'),
      doc && doc.querySelector('h1'),
      doc && doc.querySelector('title')
    ];
    for (const node of candidates) {
      const text = node && String(node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text && text.length <= 180) return text;
    }
    return fallback || 'script importado';
  }

  function prepareImportedLayout(content) {
    if (!content) return;

    function markColumns(list, columns) {
      if (!columns || columns.length < 2) return;
      list.classList.add('sma-columns');
      list.setAttribute('data-cols', String(Math.min(columns.length, 4)));
      list.removeAttribute('style');
      columns.forEach(function (column) {
        if (column.nodeType !== 1) return;
        column.classList.add('sma-column');
        column.removeAttribute('style');
      });
    }

    Array.from(content.querySelectorAll('.column-list')).forEach(function (list) {
      markColumns(list, Array.from(list.children).filter(function (el) { return el.nodeType === 1; }));
    });

    Array.from(content.querySelectorAll('div')).forEach(function (list) {
      if (list.classList.contains('sma-columns') || list.children.length < 2) return;
      if (!/display\s*:\s*flex/i.test(list.getAttribute('style') || '')) return;
      const columns = Array.from(list.children);
      if (!columns.every(function (el) { return /width\s*:/i.test(el.getAttribute('style') || ''); })) return;
      markColumns(list, columns);
    });

    Array.from(content.querySelectorAll('.callout')).forEach(function (callout) {
      callout.classList.add('sma-callout');
      callout.removeAttribute('style');
      const icon = callout.querySelector('.callout-icon, .icon');
      if (icon) {
        icon.classList.add('sma-callout-icon');
        icon.removeAttribute('style');
      }
      const body = callout.querySelector('.callout-content');
      if (body) body.classList.add('sma-callout-body');
    });

    Array.from(content.querySelectorAll('details')).forEach(function (toggle) {
      toggle.classList.add('sma-toggle');
      toggle.removeAttribute('style');
    });

    Array.from(content.querySelectorAll('figure')).forEach(function (figure) {
      figure.classList.add('sma-figure');
      let width = 0;
      [figure, figure.parentElement].forEach(function (node) {
        if (!node || width) return;
        if (node !== figure && (node.classList.contains('sma-column') || node.classList.contains('sma-columns'))) return;
        const match = /width\s*:\s*([\d.]+)\s*%/i.exec(node.getAttribute('style') || '');
        if (match) width = Math.round(Number(match[1]));
      });
      Array.from(figure.querySelectorAll('img')).forEach(function (img) {
        const match = /width\s*:\s*([\d.]+)\s*%/i.exec(img.getAttribute('style') || '');
        if (match && !width) width = Math.round(Number(match[1]));
        img.removeAttribute('style');
      });
      figure.setAttribute('data-width', width >= 80 ? '100' : width >= 50 ? '60' : width > 0 ? '40' : '100');
      figure.setAttribute('data-align', 'center');
      figure.removeAttribute('style');
    });
  }

  function convertNotionCheckboxes(content) {
    Array.from(content.querySelectorAll('li')).forEach(function (li) {
      const box = li.querySelector('.checkbox');
      if (!box) return;
      const checked = /checkbox-on|checked/i.test(box.className || '');
      if (checked) li.insertBefore(document.createTextNode('☑ '), li.firstChild);
      else li.insertBefore(document.createTextNode('☐ '), li.firstChild);
      box.remove();
    });
  }

  async function importHtmlText(htmlText, options) {
    const opts = options || {};
    let doc;
    try {
      doc = new DOMParser().parseFromString(String(htmlText || ''), 'text/html');
    } catch (error) {
      throw new Error('não consegui ler esse arquivo html');
    }
    const source = detectHtmlSource(doc);
    let content = doc.querySelector('.page-content')
      || doc.querySelector('.page-body')
      || doc.querySelector('article')
      || doc.body;
    if (!content) throw new Error('não encontrei conteúdo nesse html');

    content.querySelectorAll('header, script, style, noscript, iframe, object, embed, form, input, button, select, textarea, svg, canvas, link, meta, base').forEach(function (node) {
      node.remove();
    });
    prepareImportedLayout(content);
    convertNotionCheckboxes(content);

    const imgs = Array.from(content.querySelectorAll('img')).slice(0, MAX_IMPORT_IMAGES);
    let images = 0;
    let missing = 0;
    let remoteTries = 0;

    for (const img of imgs) {
      let src = img.getAttribute('src') || '';
      if (!src) {
        const srcset = img.getAttribute('srcset') || '';
        if (srcset) src = srcset.split(',')[0].trim().split(/\s+/)[0];
      }
      const alt = img.getAttribute('alt') || img.getAttribute('title') || '';
      if (!src) {
        missing += 1;
        img.remove();
        continue;
      }
      if (/^data:image\//i.test(src)) {
        const blob = dataUrlToBlob(src);
        if (blob) {
          try {
            const id = await storeImageBlob(blob, alt || 'imagem');
            img.setAttribute('data-media-id', id);
            img.setAttribute('src', DOC_MEDIA_PREFIX + id);
            img.removeAttribute('srcset');
            images += 1;
            continue;
          } catch (error) {}
        }
        missing += 1;
        img.remove();
        continue;
      }
      if (/^https?:/i.test(src)) {
        if (opts.fetchRemote !== false && remoteTries < 16) {
          remoteTries += 1;
          const remoteBlob = await fetchImageBlob(src, 6000);
          if (remoteBlob) {
            try {
              const id = await storeImageBlob(remoteBlob, alt || 'imagem');
              img.setAttribute('data-media-id', id);
              img.setAttribute('src', DOC_MEDIA_PREFIX + id);
              img.removeAttribute('srcset');
              images += 1;
              continue;
            } catch (error) {}
          }
        }
        img.setAttribute('src', src);
        img.removeAttribute('srcset');
        continue;
      }
      let blob = null;
      if (opts.resolveImage) {
        try { blob = await opts.resolveImage(src); } catch (error) { blob = null; }
      }
      if (!blob) {
        missing += 1;
        const altText = alt || 'imagem importada';
        img.replaceWith(document.createTextNode('[' + altText + ']'));
        continue;
      }
      try {
        const id = await storeImageBlob(blob, alt || 'imagem');
        img.setAttribute('data-media-id', id);
        img.setAttribute('src', DOC_MEDIA_PREFIX + id);
        img.removeAttribute('srcset');
        images += 1;
      } catch (error) {
        missing += 1;
        img.remove();
      }
    }

    const safeHtml = sanitizeRichHtml(content.innerHTML);
    const textOnly = safeHtml.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    if (!textOnly && !images) {
      throw new Error('esse arquivo não tem texto nem imagens que eu consiga importar');
    }

    return {
      title: htmlTitle(doc, opts.titleFallback),
      docHtml: safeHtml,
      source: opts.source || source,
      images: images,
      missing: missing
    };
  }

  function xmlAttr(node, name) {
    if (!node || !node.attributes) return '';
    for (const attr of Array.from(node.attributes)) {
      if (attr.localName === name || attr.name === name || attr.name.endsWith(':' + name)) return attr.value;
    }
    return '';
  }

  function xmlChild(node, name) {
    if (!node) return null;
    for (const child of Array.from(node.children || [])) {
      if (child.localName === name) return child;
    }
    return null;
  }

  function xmlAll(node, name) {
    if (!node) return [];
    try {
      return Array.from(node.getElementsByTagNameNS('*', name));
    } catch (error) {
      return [];
    }
  }

  async function importDocx(file) {
    if (!window.JSZip) throw new Error('o leitor de .docx não está disponível');
    const zip = await JSZip.loadAsync(file);
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) throw new Error('esse .docx parece incompleto');
    const relsEntry = zip.file('word/_rels/document.xml.rels');
    const rels = {};
    if (relsEntry) {
      const relsDoc = new DOMParser().parseFromString(await relsEntry.async('text'), 'application/xml');
      xmlAll(relsDoc, 'Relationship').forEach(function (rel) {
        const id = rel.getAttribute('Id') || rel.getAttribute('id');
        if (!id) return;
        rels[id] = {
          target: rel.getAttribute('Target') || '',
          external: /external/i.test(rel.getAttribute('TargetMode') || '')
        };
      });
    }

    const doc = new DOMParser().parseFromString(await docEntry.async('text'), 'application/xml');
    const body = xmlAll(doc, 'body')[0];
    if (!body) throw new Error('não encontrei o texto desse .docx');

    const ctx = { zip: zip, rels: rels, images: 0 };
    const parts = [];
    let listTag = null;

    function closeList() {
      if (listTag) {
        parts.push('</' + listTag + '>');
        listTag = null;
      }
    }

    async function docxImageHtml(rid) {
      if (!rid || ctx.images >= MAX_IMPORT_IMAGES) return '';
      const rel = ctx.rels[rid];
      if (!rel || rel.external) return '';
      const path = resolveRelativePath('word', rel.target);
      let entry = zip.file(path);
      if (!entry) {
        const base = normalizeZipPath(rel.target).split('/').pop().toLowerCase();
        const found = Object.keys(zip.files).find(function (name) {
          return !zip.files[name].dir && name.toLowerCase().split('/').pop() === base;
        });
        if (found) entry = zip.files[found];
      }
      if (!entry) return '';
      try {
        const blob = await zipEntryBlob(entry);
        if (!blob) return '';
        const id = await storeImageBlob(blob, entry.name || 'imagem');
        ctx.images += 1;
        return '<img data-media-id="' + id + '" src="' + DOC_MEDIA_PREFIX + id + '" alt="">';
      } catch (error) {
        return '';
      }
    }

    async function walkRun(run) {
      const rPr = xmlChild(run, 'rPr');
      const bold = Boolean(rPr && xmlChild(rPr, 'b'));
      const italic = Boolean(rPr && xmlChild(rPr, 'i'));
      const underline = Boolean(rPr && xmlChild(rPr, 'u'));
      let inner = '';
      for (const child of Array.from(run.children || [])) {
        const name = child.localName;
        if (name === 't') inner += esc(child.textContent || '');
        else if (name === 'tab') inner += ' ';
        else if (name === 'br' || name === 'cr') inner += '<br>';
        else if (name === 'drawing' || name === 'pict') {
          const blips = xmlAll(child, 'blip');
          for (const blip of blips) {
            const rid = xmlAttr(blip, 'embed') || xmlAttr(blip, 'link');
            inner += await docxImageHtml(rid);
          }
          const pictures = xmlAll(child, 'imagedata');
          for (const picture of pictures) {
            const rid = xmlAttr(picture, 'id');
            inner += await docxImageHtml(rid);
          }
        } else if (name === 'sym') {
          const code = parseInt(xmlAttr(child, 'char') || '', 16);
          if (code) inner += esc(String.fromCodePoint(code));
        }
      }
      if (!inner) return '';
      if (bold) inner = '<strong>' + inner + '</strong>';
      if (italic) inner = '<em>' + inner + '</em>';
      if (underline) inner = '<u>' + inner + '</u>';
      return inner;
    }

    async function walkInline(node) {
      let output = '';
      for (const child of Array.from(node.childNodes || [])) {
        if (child.nodeType === 3) {
          output += esc(child.nodeValue || '');
          continue;
        }
        if (child.nodeType !== 1) continue;
        const name = child.localName;
        if (name === 'r') {
          output += await walkRun(child);
        } else if (name === 'hyperlink') {
          const rid = xmlAttr(child, 'id');
          let inner = '';
          for (const run of Array.from(child.children || [])) {
            if (run.localName === 'r') inner += await walkRun(run);
          }
          const rel = ctx.rels[rid];
          if (rel && rel.external && /^https?:/i.test(rel.target)) {
            output += '<a href="' + esc(rel.target) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>';
          } else {
            output += inner;
          }
        } else if (name === 'ins' || name === 'smartTag' || name === 'sdt' || name === 'sdtContent' || name === 'fldSimple') {
          output += await walkInline(child);
        }
      }
      return output;
    }

    for (const block of Array.from(body.children || [])) {
      const name = block.localName;
      if (name === 'p') {
        const pPr = xmlChild(block, 'pPr');
        const styleNode = xmlChild(pPr, 'pStyle');
        const style = (styleNode ? xmlAttr(styleNode, 'val') : '').toLowerCase();
        const isList = Boolean(pPr && xmlChild(pPr, 'numPr'));
        const inline = await walkInline(block);
        if (!inline.replace(/<[^>]*>/g, '').trim() && !/<img/i.test(inline)) continue;
        if (isList) {
          if (listTag !== 'ul') {
            closeList();
            listTag = 'ul';
            parts.push('<ul>');
          }
          parts.push('<li>' + inline + '</li>');
        } else {
          closeList();
          let tag = 'p';
          if (/^title$/.test(style) || /^heading1$/.test(style)) tag = 'h1';
          else if (/^subtitle$/.test(style) || /^heading2$/.test(style)) tag = 'h2';
          else if (/^heading3$/.test(style)) tag = 'h3';
          else if (/^heading4$/.test(style)) tag = 'h4';
          parts.push('<' + tag + '>' + inline + '</' + tag + '>');
        }
      } else if (name === 'tbl') {
        closeList();
        const rows = xmlAll(block, 'tr');
        for (const row of rows) {
          const cells = xmlAll(row, 'tc').map(function (cell) {
            return xmlAll(cell, 't').map(function (t) { return t.textContent || ''; }).join(' ').trim();
          }).filter(Boolean);
          if (cells.length) parts.push('<p>' + esc(cells.join(' · ')) + '</p>');
        }
      }
    }
    closeList();

    let title = fileNameTitle(file.name);
    try {
      const coreEntry = zip.file('docProps/core.xml');
      if (coreEntry) {
        const coreDoc = new DOMParser().parseFromString(await coreEntry.async('text'), 'application/xml');
        const titleNode = xmlAll(coreDoc, 'title')[0];
        const coreTitle = titleNode && String(titleNode.textContent || '').trim();
        if (coreTitle) title = coreTitle;
      }
    } catch (error) {}

    const safeHtml = sanitizeRichHtml(parts.join(''));
    const textOnly = safeHtml.replace(/<[^>]*>/g, '').trim();
    if (!textOnly && !ctx.images) throw new Error('esse .docx não tem texto nem imagens que eu consiga importar');

    return {
      title: title,
      docHtml: safeHtml,
      source: 'drive',
      images: ctx.images,
      missing: 0
    };
  }

  function markdownInline(value) {
    let text = esc(value);
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return text;
  }

  function markdownToHtml(text) {
    const lines = String(text || '').split(/\r?\n/);
    const parts = [];
    let listTag = null;
    function closeList() {
      if (listTag) {
        parts.push('</' + listTag + '>');
        listTag = null;
      }
    }
    lines.forEach(function (line) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        return;
      }
      const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
      if (heading) {
        closeList();
        const level = Math.min(4, heading[1].length + 1);
        parts.push('<h' + level + '>' + markdownInline(heading[2]) + '</h' + level + '>');
        return;
      }
      if (/^>\s?/.test(trimmed)) {
        closeList();
        parts.push('<blockquote>' + markdownInline(trimmed.replace(/^>\s?/, '')) + '</blockquote>');
        return;
      }
      const bullet = /^[-*+]\s+(.*)$/.exec(trimmed);
      if (bullet) {
        if (listTag !== 'ul') {
          closeList();
          listTag = 'ul';
          parts.push('<ul>');
        }
        parts.push('<li>' + markdownInline(bullet[1]) + '</li>');
        return;
      }
      const numbered = /^\d+\.\s+(.*)$/.exec(trimmed);
      if (numbered) {
        if (listTag !== 'ol') {
          closeList();
          listTag = 'ol';
          parts.push('<ol>');
        }
        parts.push('<li>' + markdownInline(numbered[1]) + '</li>');
        return;
      }
      closeList();
      parts.push('<p>' + markdownInline(trimmed) + '</p>');
    });
    closeList();
    return parts.join('');
  }

  function plainTextToHtml(text) {
    const paragraphs = String(text || '').split(/\r?\n\s*\r?\n/);
    return paragraphs.map(function (block) {
      const lines = block.split(/\r?\n/).map(function (line) { return esc(line.trim()); }).filter(Boolean);
      if (!lines.length) return '';
      return '<p>' + lines.join('<br>') + '</p>';
    }).join('');
  }

  async function importPlainFile(file) {
    const text = await file.text();
    const isMarkdown = /\.md$/i.test(file.name);
    const html = isMarkdown ? markdownToHtml(text) : plainTextToHtml(text);
    const safeHtml = sanitizeRichHtml(html);
    const textOnly = safeHtml.replace(/<[^>]*>/g, '').trim();
    if (!textOnly) throw new Error('esse arquivo está vazio');
    return {
      title: fileNameTitle(file.name),
      docHtml: safeHtml,
      source: 'file',
      images: 0,
      missing: 0
    };
  }

  async function importZipFile(file) {
    if (!window.JSZip) throw new Error('o leitor de zip não está disponível');
    const zip = await JSZip.loadAsync(file);
    const entries = Object.keys(zip.files).map(function (name) { return zip.files[name]; });
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new Error('esse zip tem arquivos demais para importar com segurança');
    }
    let uncompressed = 0;
    entries.forEach(function (entry) {
      const size = entry && entry._data && Number(entry._data.uncompressedSize);
      if (size && isFinite(size)) uncompressed += size;
    });
    if (uncompressed > MAX_ZIP_UNCOMPRESSED) {
      throw new Error('esse zip é grande demais para importar de uma vez');
    }

    const imageIndex = buildZipImageIndex(entries);
    const htmlEntries = entries
      .filter(function (entry) {
        return entry && !entry.dir && /\.html?$/i.test(entry.name) && !/(^|\/)(__MACOSX|\.DS_Store)/i.test(entry.name);
      })
      .sort(function (a, b) {
        const depthA = a.name.split('/').length;
        const depthB = b.name.split('/').length;
        if (depthA !== depthB) return depthA - depthB;
        return a.name.localeCompare(b.name, 'pt-BR');
      })
      .slice(0, MAX_IMPORT_PAGES);

    if (!htmlEntries.length) {
      throw new Error('o zip não tem nenhuma página .html. exporte do notion como “HTML” ou do docs como “Página da Web”');
    }

    const pageIndex = new Map();
    htmlEntries.forEach(function (entry) {
      pageIndex.set(normalizeZipPath(entry.name).toLowerCase(), entry);
    });

    const results = [];
    const errors = [];
    for (const entry of htmlEntries) {
      try {
        let text = await entry.async('text');
        text = rewriteZipPageLinks(text, normalizeZipPath(entry.name), pageIndex);
        const result = await importHtmlText(text, {
          titleFallback: fileNameTitle(entry.name),
          resolveImage: async function (src) {
            const imageEntry = zipImageEntry(imageIndex, entry.name, src);
            if (!imageEntry) return null;
            return zipEntryBlob(imageEntry);
          }
        });
        result.sourcePath = normalizeZipPath(entry.name).toLowerCase();
        results.push(result);
      } catch (error) {
        errors.push((entry.name.split('/').pop() || entry.name) + ': ' + (error.message || 'falhou'));
      }
    }
    return { results: results, errors: errors };
  }

  async function importSelectedFiles(files) {
    const summary = { pages: [], images: 0, missing: 0, errors: [] };
    const list = Array.from(files || []);
    const htmlFiles = [];
    const imageFiles = new Map();

    list.forEach(function (file) {
      if (!file) return;
      if (IMAGE_EXT.test(file.name)) {
        imageFiles.set(String(file.name).toLowerCase(), file);
      }
    });

    function acceptResult(result, fallbackTitle) {
      try {
        const page = buildImportPage(result, fallbackTitle);
        state.pages.push(page);
        summary.pages.push(page);
        summary.images += result.images || 0;
        summary.missing += result.missing || 0;
        return page;
      } catch (error) {
        summary.errors.push(error.message || 'falhou ao montar a página');
        return null;
      }
    }

    for (const file of list) {
      const name = file.name || 'arquivo';
      const size = Number(file.size) || 0;
      if (size > MAX_IMPORT_FILE) {
        summary.errors.push(name + ': arquivo grande demais (limite de 120 MB)');
        continue;
      }
      if (/\/(__MACOSX|\.DS_Store)$/i.test(name)) continue;
      if (/\.zip$/i.test(name)) {
        try {
          const zipResult = await importZipFile(file);
          const startIndex = summary.pages.length;
          zipResult.results.forEach(function (result) { acceptResult(result); });
          const importedPages = summary.pages.slice(startIndex);
          if (importedPages.length) linkImportedZipPages(importedPages);
          zipResult.errors.forEach(function (error) { summary.errors.push(error); });
        } catch (error) {
          summary.errors.push(name + ': ' + (error.message || 'não consegui abrir o zip'));
        }
      } else if (/\.docx$/i.test(name)) {
        try {
          acceptResult(await importDocx(file));
        } catch (error) {
          summary.errors.push(name + ': ' + (error.message || 'não consegui abrir o .docx'));
        }
      } else if (/\.html?$/i.test(name)) {
        htmlFiles.push(file);
      } else if (/\.(md|txt)$/i.test(name)) {
        try {
          acceptResult(await importPlainFile(file));
        } catch (error) {
          summary.errors.push(name + ': ' + (error.message || 'não consegui abrir o arquivo'));
        }
      } else if (!IMAGE_EXT.test(name)) {
        summary.errors.push(name + ': formato não suportado');
      }
    }

    for (const file of htmlFiles) {
      try {
        const text = await file.text();
        const result = await importHtmlText(text, {
          titleFallback: fileNameTitle(file.name),
          resolveImage: async function (src) {
            const clean = normalizeZipPath(src).toLowerCase();
            const base = clean.split('/').pop();
            return imageFiles.get(clean) || imageFiles.get(base) || null;
          }
        });
        acceptResult(result);
      } catch (error) {
        summary.errors.push(file.name + ': ' + (error.message || 'não consegui abrir o html'));
      }
    }

    return summary;
  }

  function setImportStatus(text, tone) {
    ui.importStatus = text ? { text: text, tone: tone || '' } : null;
    const el = root && root.querySelector('#scripts-import-status');
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = '';
      el.className = 'scripts-import-status';
      return;
    }
    el.hidden = false;
    el.className = 'scripts-import-status' + (tone ? ' is-' + tone : '');
    el.textContent = text;
  }

  function setImportBusy(busy) {
    ui.importBusy = busy;
    const modal = root && root.querySelector('.scripts-modal');
    if (modal) modal.classList.toggle('is-busy', busy);
    if (!root) return;
    root.querySelectorAll('[data-import-lock]').forEach(function (button) {
      button.disabled = busy;
    });
    const drop = root.querySelector('#scripts-dropzone');
    if (drop) drop.classList.toggle('is-busy', busy);
  }

  async function handleImportFiles(files) {
    if (ui.importBusy || !files || !files.length) return;
    const list = Array.from(files);
    const accepted = list.filter(function (file) { return ACCEPTED_IMPORT.test(file.name || '') || IMAGE_EXT.test(file.name || ''); });
    if (!accepted.length) {
      setImportStatus('formato não aceito. use zip, html, docx, md ou txt.', 'error');
      return;
    }
    if (!accepted.some(function (file) { return !IMAGE_EXT.test(file.name || ''); })) {
      setImportStatus('essas são só imagens. escolha também o .html da página (ou importe o zip exportado).', 'error');
      return;
    }
    const total = accepted.reduce(function (sum, file) { return sum + (Number(file.size) || 0); }, 0);
    if (total > MAX_IMPORT_TOTAL) {
      setImportStatus('esses arquivos somam mais de 240 MB. importe um de cada vez.', 'error');
      return;
    }

    setImportBusy(true);
    setImportStatus('lendo ' + (accepted.length === 1 ? 'o arquivo' : accepted.length + ' arquivos') + '...', 'busy');
    saveNow();

    try {
      const summary = await importSelectedFiles(accepted);
      if (!summary.pages.length) {
        const reason = summary.errors[0] || 'não encontrei texto nem imagens nesse arquivo';
        throw new Error(reason);
      }
      state.activePageId = summary.pages[0].id;
      ui.importOpen = false;
      ui.importStatus = null;
      ui.importBusy = false;
      saveNow();
      render();
      const parts = [];
      parts.push(summary.pages.length === 1 ? 'script importado!' : summary.pages.length + ' scripts importados!');
      if (summary.images) parts.push(summary.images + (summary.images === 1 ? ' imagem mantida' : ' imagens mantidas'));
      if (summary.missing) parts.push(summary.missing + (summary.missing === 1 ? ' imagem não encontrada' : ' imagens não encontradas'));
      toast(parts.join(' · '));
      if (summary.errors.length) {
        setTimeout(function () {
          toast(summary.errors.length + ' arquivo(s) ignorado(s). confira o formato e tente de novo');
        }, 700);
      }
    } catch (error) {
      ui.importBusy = false;
      setImportBusy(false);
      setImportStatus(error.message || 'não consegui importar esse arquivo', 'error');
    }
  }

  function setAddMenu(open) {
    ui.addMenuOpen = Boolean(open);
    const menu = root && root.querySelector('#scripts-add-menu');
    const trigger = root && root.querySelector('[data-sc-act="toggle-add-menu"]');
    if (menu) menu.hidden = !ui.addMenuOpen;
    if (trigger) trigger.setAttribute('aria-expanded', ui.addMenuOpen ? 'true' : 'false');
  }

  function orderPagesForSidebar(pages) {
    const ids = new Set(pages.map(function (page) { return page.id; }));
    const children = new Map();
    pages.forEach(function (page) {
      const parent = page.parentId && ids.has(page.parentId) && page.parentId !== page.id ? page.parentId : '';
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(page);
    });
    const ordered = [];
    const visited = new Set();
    function walk(parentId, depth) {
      (children.get(parentId) || []).forEach(function (page) {
        if (visited.has(page.id)) return;
        visited.add(page.id);
        ordered.push({ page: page, depth: depth });
        walk(page.id, depth + 1);
      });
    }
    walk('', 0);
    pages.forEach(function (page) {
      if (visited.has(page.id)) return;
      visited.add(page.id);
      ordered.push({ page: page, depth: 0 });
    });
    return ordered;
  }

  function renderSidebar() {
    const sidebar = root && root.querySelector('.scripts-sidebar');
    if (!sidebar) return;
    const q = state.query.trim().toLowerCase();
    const list = state.pages.filter(function (p) {
      if (!q) return true;
      return (p.title || '').toLowerCase().includes(q) || (p.subtitle || '').toLowerCase().includes(q);
    });
    const ordered = orderPagesForSidebar(list);

    const items = ordered.length
      ? ordered.map(function (entry) {
          const page = entry.page;
          const depth = entry.depth;
          const isActive = page.id === state.activePageId;
          const subtitle = String(page.subtitle || '').trim();
          return '<div class="scripts-page-item' + (isActive ? ' is-active' : '') + (depth > 0 ? ' is-child' : '') + '" data-page-id="' + esc(page.id) + '" data-depth="' + depth + '"'
            + (depth > 0 ? ' style="--page-depth:' + depth + '"' : '') + '>'
            + '  <button type="button" class="scripts-page-open" data-sc-act="open-page" data-page-id="' + esc(page.id) + '">'
            + '    <span class="scripts-page-ico">' + esc(page.icon || (depth > 0 ? '↳' : '🦢')) + '</span>'
            + '    <span class="scripts-page-copy">'
            + '      <span class="scripts-page-name">' + esc(page.title || 'sem título') + '</span>'
            + '      <span class="scripts-page-sub">' + esc(subtitle || 'script vazio') + '</span>'
            + '    </span>'
            + '  </button>'
            + '  <div class="scripts-page-actions">'
            + '    <button type="button" class="scripts-mini-btn" data-sc-act="dup-page" data-page-id="' + esc(page.id) + '" title="duplicar script">⧉</button>'
            + '    <button type="button" class="scripts-mini-btn is-del" data-sc-act="del-page" data-page-id="' + esc(page.id) + '" title="apagar script">✕</button>'
            + '  </div>'
            + '</div>';
        }).join('')
      : '<div class="scripts-side-empty">nenhum script com esse nome</div>';

    sidebar.innerHTML = ''
      + '<div class="scripts-side-head">'
      + '  <div class="scripts-side-brand"><span>sleep my angel</span><strong>scripts</strong></div>'
      + '  <button type="button" class="scripts-side-close" data-sc-act="toggle-side" title="fechar lista">✕</button>'
      + '</div>'
      + '<button type="button" class="scripts-new-btn" data-sc-act="new-page">＋ novo script</button>'
      + '<label class="scripts-side-search">'
      + '  <span aria-hidden="true">⌕</span>'
      + '  <input type="search" id="scripts-page-search" placeholder="buscar no seu cantinho..." value="' + esc(state.query) + '">'
      + '</label>'
      + '<div class="scripts-side-label"><span>seus scripts</span><em>' + state.pages.length + '</em></div>'
      + '<div class="scripts-page-list">' + items + '</div>'
      + '<button type="button" class="scripts-side-import" data-sc-act="open-import">'
      + '  <span class="scripts-side-import-ico">⇪</span>'
      + '  <span><strong>importar</strong><small>do notion ou drive</small></span>'
      + '</button>';
  }

  function cardHtml(card) {
    const style = 'left:' + Math.round(card.x) + 'px;top:' + Math.round(card.y) + 'px;width:' + Math.round(card.w) + 'px;height:' + Math.round(card.h) + 'px;z-index:' + (card.z || 1) + ';';

    if (card.type === 'sticker') {
      const rot = Number(card.rot) || 0;
      return '<div class="sc-card sc-sticker-card" data-card-id="' + esc(card.id) + '" style="' + style + 'transform:rotate(' + rot + 'deg);">'
        + '  <img src="' + esc(card.src) + '" alt="adesivo" draggable="false">'
        + '  <div class="sc-sticker-tools">'
        + '    <button type="button" data-card-act="rot-left" title="girar para a esquerda">↺</button>'
        + '    <button type="button" data-card-act="rot-right" title="girar para a direita">↻</button>'
        + '    <button type="button" data-card-act="delete" title="remover">✕</button>'
        + '  </div>'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</div>';
    }

    const tint = card.tint || 'cream';
    const header = ''
      + '<div class="sc-card-head" data-drag-handle="1">'
      + '  <span class="sc-card-dots" aria-hidden="true">⋮⋮</span>'
      + '  <div class="sc-card-tools">'
      + (card.type !== 'sticker' ? '<button type="button" data-card-act="tint" title="mudar cor">◐</button>' : '')
      + (card.type === 'note' || card.type === 'todo' ? '<button type="button" data-card-act="copy" title="copiar">copiar</button>' : '')
      + '    <button type="button" data-card-act="delete" title="apagar">✕</button>'
      + '  </div>'
      + '</div>';

    if (card.type === 'note') {
      return '<article class="sc-card sc-note-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <input type="text" class="sc-note-title" value="' + esc(card.title || '') + '" placeholder="título da nota...">'
        + '  <textarea class="sc-note-body" placeholder="escreva ou cole seu texto aqui...">' + esc(card.body || '') + '</textarea>'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</article>';
    }

    if (card.type === 'todo') {
      const items = Array.isArray(card.items) ? card.items : [];
      return '<article class="sc-card sc-todo-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <input type="text" class="sc-note-title" value="' + esc(card.title || '') + '" placeholder="checklist...">'
        + '  <div class="sc-todo-list">'
        + items.map(function (it) {
            return '<div class="sc-todo-row" data-todo-id="' + esc(it.id) + '">'
              + '  <input type="checkbox"' + (it.done ? ' checked' : '') + '>'
              + '  <input type="text" class="sc-todo-text' + (it.done ? ' is-done' : '') + '" value="' + esc(it.text || '') + '" placeholder="item...">'
              + '  <button type="button" class="sc-todo-del" data-card-act="del-todo" title="remover item">×</button>'
              + '</div>';
          }).join('')
        + '  </div>'
        + '  <button type="button" class="sc-todo-add" data-card-act="add-todo">＋ item</button>'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</article>';
    }

    if (card.type === 'photo') {
      return '<figure class="sc-card sc-media-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <div class="sc-media-box"><img class="sc-media-el" data-media-id="' + esc(card.mediaId || '') + '" src="' + esc(card.src || '') + '" alt="' + esc(card.caption || 'foto') + '" draggable="false"></div>'
        + '  <input type="text" class="sc-media-cap" value="' + esc(card.caption || '') + '" placeholder="legenda da foto...">'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</figure>';
    }

    if (card.type === 'video') {
      return '<figure class="sc-card sc-media-card sc-video-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <div class="sc-media-box"><video class="sc-media-el" data-media-id="' + esc(card.mediaId || '') + '" controls playsinline preload="metadata"></video></div>'
        + '  <input type="text" class="sc-media-cap" value="' + esc(card.caption || '') + '" placeholder="nome do vídeo...">'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</figure>';
    }

    if (card.type === 'spotify') {
      const embedUrl = spotifyEmbedUrl(card.spotifyUrl);
      if (!embedUrl) return '';
      return '<article class="sc-card sc-spotify-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <div class="sc-spotify-frame"><iframe src="' + esc(embedUrl) + '" title="Spotify player" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</article>';
    }

    if (card.type === 'audio') {
      return '<div class="sc-card sc-audio-card tint-' + esc(tint) + '" data-card-id="' + esc(card.id) + '" style="' + style + '">'
        + header
        + '  <div class="sc-audio-row"><span class="sc-audio-ico">🎵</span><input type="text" class="sc-media-cap" value="' + esc(card.caption || '') + '" placeholder="título do áudio..."></div>'
        + '  <audio class="sc-media-el" data-media-id="' + esc(card.mediaId || '') + '" controls preload="metadata"></audio>'
        + '  <span class="sc-resize-handle" data-resize="1" title="redimensionar"></span>'
        + '</div>';
    }

    return '';
  }

  function renderBoard() {
    const board = root && root.querySelector('#scripts-board');
    const page = activePage();
    if (!board || !page) return;
    const cards = Array.isArray(page.cards) ? page.cards : [];
    const maxBottom = cards.reduce(function (acc, c) {
      return Math.max(acc, (Number(c.y) || 0) + (Number(c.h) || 180) + 80);
    }, 520);
    board.style.minHeight = maxBottom + 'px';

    if (cards.length === 0) {
      board.innerHTML = '<div class="sc-board-empty">'
        + '<span>✨</span>'
        + '<strong>seu quadro está prontinho</strong>'
        + '<p>use <b>＋ adicionar</b> para criar notas, listas, fotos, vídeos, áudios e adesivos — ou arraste arquivos e cole com Ctrl+V</p>'
        + '</div>';
      return;
    }

    board.innerHTML = cards.map(cardHtml).join('');
    hydrateMedia(board);
  }

  function renderStickerDrawer() {
    const drawer = root && root.querySelector('#scripts-sticker-drawer');
    if (!drawer) return;
    drawer.hidden = !stickerState.open;
    if (!stickerState.open) return;

    const tabsHtml = stickerState.categories.map(function (cat) {
      const label = CATEGORY_LABELS[cat] || cat;
      return '<button type="button" class="sc-st-cat' + (cat === stickerState.activeCategory ? ' is-active' : '') + '" data-st-cat="' + esc(cat) + '">' + esc(label) + '</button>';
    }).join('');

    const q = stickerState.query.trim().toLowerCase();
    const filtered = stickerState.all.filter(function (item) {
      if (stickerState.activeCategory !== 'all' && item.category !== stickerState.activeCategory) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 140);

    drawer.innerHTML = ''
      + '<div class="sc-st-head">'
      + '  <div class="sc-st-head-title"><strong>adesivos</strong><small>do little place</small></div>'
      + '  <input type="search" id="sc-st-search" placeholder="buscar adesivo..." value="' + esc(stickerState.query) + '">'
      + '  <button type="button" class="sc-st-close" data-sc-act="close-stickers" title="fechar adesivos">✕</button>'
      + '</div>'
      + '<div class="sc-st-cats">' + tabsHtml + '</div>'
      + '<div class="sc-st-grid">'
      + (stickerState.loading
          ? '<p class="sc-st-msg">carregando adesivos...</p>'
          : filtered.length === 0
            ? '<p class="sc-st-msg">nenhum adesivo encontrado</p>'
            : filtered.map(function (item) {
                return '<button type="button" class="sc-st-item" data-st-src="' + esc(item.path) + '" title="' + esc(item.name) + '">'
                  + '<img src="' + esc(item.path) + '" alt="' + esc(item.name) + '" loading="lazy">'
                  + '</button>';
              }).join(''))
      + '</div>';
  }

  async function loadStickers() {
    if (stickerState.loaded || stickerState.loading) return;
    stickerState.loading = true;
    try {
      let list = Array.isArray(window.SMA_STICKER_MANIFEST) ? window.SMA_STICKER_MANIFEST : null;
      if (!list) {
        const response = await fetch(STICKER_MANIFEST_URL);
        const data = await response.json();
        list = Array.isArray(data && data.stickers) ? data.stickers : [];
      }
      const categories = new Set(['all']);
      stickerState.all = list.map(function (rel) {
        const parts = String(rel).split('/');
        const category = parts.length >= 4 ? parts[2] : 'random';
        categories.add(category);
        return {
          path: String(rel),
          category: category,
          name: (parts[parts.length - 1] || '').replace(/\.[^.]+$/, '')
        };
      });
      stickerState.categories = Array.from(categories);
      stickerState.loaded = true;
    } catch (error) {
      toast('não consegui carregar os adesivos');
    } finally {
      stickerState.loading = false;
      renderStickerDrawer();
    }
  }

  function pageStats(page) {
    const cards = Array.isArray(page && page.cards) ? page.cards : [];
    const mediaCards = cards.filter(function (card) {
      return card && (card.type === 'photo' || card.type === 'video' || card.type === 'audio' || card.type === 'spotify');
    }).length;
    const notes = cards.filter(function (card) { return card && (card.type === 'note' || card.type === 'todo'); }).length;
    const docImages = collectDocMediaIds(page && page.docHtml).size;
    return { cards: cards.length, media: mediaCards, notes: notes, images: docImages };
  }

  function renderDocPanel(page) {
    const stats = pageStats(page);
    const children = state.pages.filter(function (p) { return p.parentId === page.id; });
    const parent = page.parentId ? state.pages.find(function (p) { return p.id === page.parentId; }) : null;
    let subpages = '';
    if (parent || children.length) {
      subpages = '<div class="scripts-subpages">'
        + (parent ? '<button type="button" class="scripts-subpage-chip is-parent" data-sc-act="open-page" data-page-id="' + esc(parent.id) + '"><span>↰</span>' + esc(parent.title || 'página anterior') + '</button>' : '')
        + (children.length ? '<span class="scripts-subpages-label">páginas dentro desta</span>' + children.map(function (child) {
            return '<button type="button" class="scripts-subpage-chip" data-sc-act="open-page" data-page-id="' + esc(child.id) + '"><span>' + esc(child.icon || '↳') + '</span>' + esc(child.title || 'sem título') + '</button>';
          }).join('') : '')
        + '</div>';
    }
    return '<section class="scripts-doc-panel">'
      + '  <div class="scripts-panel-head">'
      + '    <div class="scripts-panel-title">'
      + '      <span class="scripts-panel-ico">✍️</span>'
      + '      <div><strong>texto</strong><small>escreva, cole do notion ou do docs</small></div>'
      + '    </div>'
      + '    <div class="scripts-doc-bar" role="toolbar" aria-label="formatação do texto">'
      + '      <button type="button" data-doc-cmd="bold" title="negrito"><b>B</b></button>'
      + '      <button type="button" data-doc-cmd="italic" title="itálico"><i>I</i></button>'
      + '      <button type="button" data-doc-cmd="underline" title="sublinhado"><u>U</u></button>'
      + '      <button type="button" data-doc-cmd="formatBlock" data-doc-val="H2" title="título">H2</button>'
      + '      <button type="button" data-doc-cmd="insertUnorderedList" title="lista">• lista</button>'
      + '      <button type="button" data-doc-cmd="formatBlock" data-doc-val="BLOCKQUOTE" title="citação">❝</button>'
      + '      <button type="button" data-sc-act="add-doc-image" title="adicionar imagem ao texto">🖼 imagem</button>'
      + '      <button type="button" data-sc-act="add-doc-page" title="criar uma página e ligar aqui">↳ página</button>'
      + '      <button type="button" class="scripts-doc-copy" data-sc-act="copy-doc" title="copiar o texto">copiar</button>'
      + '    </div>'
      + '  </div>'
      + '  <div class="scripts-doc-imgbar" id="scripts-doc-imgbar" role="toolbar" aria-label="ajustes da imagem" hidden>'
      + '    <span class="scripts-doc-imgbar-label">imagem</span>'
      + '    <button type="button" data-doc-img="align-left" title="colar à esquerda">⬅ esquerda</button>'
      + '    <button type="button" data-doc-img="align-center" title="centralizar">↔ centro</button>'
      + '    <button type="button" data-doc-img="align-right" title="colar à direita">direita ➡</button>'
      + '    <span class="scripts-doc-imgbar-sep"></span>'
      + '    <button type="button" data-doc-img="width-40" title="imagem pequena">P</button>'
      + '    <button type="button" data-doc-img="width-60" title="imagem média">M</button>'
      + '    <button type="button" data-doc-img="width-100" title="imagem grande">G</button>'
      + '    <span class="scripts-doc-imgbar-sep"></span>'
      + '    <button type="button" class="is-del" data-doc-img="remove" title="remover imagem">remover</button>'
      + '  </div>'
      + subpages
      + '  <div class="scripts-doc-editor" id="scripts-doc-editor" contenteditable="true" spellcheck="true" data-placeholder="escreva ou cole seu script aqui...">' + displayDocHtml(page.docHtml || '') + '</div>'
      + '  <div class="scripts-doc-foot">'
      + '    <span id="scripts-doc-stats">' + stats.images + (stats.images === 1 ? ' imagem' : ' imagens') + '</span>'
      + '    <span>clique numa imagem para ajustar o lado e o tamanho</span>'
      + '  </div>'
      + '</section>';
  }

  function renderBoardPanel(page) {
    const stats = pageStats(page);
    return '<section class="scripts-board-panel">'
      + '  <div class="scripts-panel-head">'
      + '    <div class="scripts-panel-title">'
      + '      <span class="scripts-panel-ico">🧩</span>'
      + '      <div><strong>quadro</strong><small>arraste os cartões para organizar</small></div>'
      + '    </div>'
      + '    <div class="scripts-board-actions">'
      + '      <div class="scripts-add-wrap">'
      + '        <button type="button" class="scripts-btn is-primary" data-sc-act="toggle-add-menu" aria-expanded="' + (ui.addMenuOpen ? 'true' : 'false') + '">＋ adicionar</button>'
      + '        <div class="scripts-add-menu" id="scripts-add-menu" role="menu"' + (ui.addMenuOpen ? '' : ' hidden') + '>'
      + '          <button type="button" role="menuitem" data-sc-act="add-note"><span>📝</span> nota</button>'
      + '          <button type="button" role="menuitem" data-sc-act="add-todo"><span>☑️</span> checklist</button>'
      + '          <button type="button" role="menuitem" data-sc-act="add-photo"><span>🖼️</span> foto</button>'
      + '          <button type="button" role="menuitem" data-sc-act="add-video"><span>🎬</span> vídeo</button>'
      + '          <button type="button" role="menuitem" data-sc-act="add-audio"><span>🎵</span> áudio</button>'
      + '          <button type="button" role="menuitem" data-sc-act="add-spotify"><span>♫</span> spotify</button>'
      + '          <button type="button" role="menuitem" data-sc-act="toggle-stickers"><span>🎀</span> adesivo</button>'
      + '          <button type="button" role="menuitem" data-sc-act="paste"><span>📋</span> colar do clipboard</button>'
      + '        </div>'
      + '      </div>'
      + '      <button type="button" class="scripts-icon-button" data-sc-act="toggle-stickers" title="adesivos">🎀</button>'
      + '      <button type="button" class="scripts-icon-button" data-sc-act="paste" title="colar do clipboard">📋</button>'
      + '    </div>'
      + '  </div>'
      + '  <div class="scripts-sticker-drawer" id="scripts-sticker-drawer" hidden></div>'
      + '  <div class="scripts-board-scroll">'
      + '    <div class="scripts-board" id="scripts-board"></div>'
      + '  </div>'
      + '  <div class="scripts-board-foot"><span>' + stats.cards + (stats.cards === 1 ? ' cartão' : ' cartões') + '</span><span>clique no ⋮⋮ para arrastar</span></div>'
      + '</section>';
  }

  function renderImportModal() {
    const status = ui.importStatus;
    return '<div class="scripts-modal"' + (ui.importOpen ? '' : ' hidden') + ' role="dialog" aria-modal="true" aria-labelledby="scripts-import-title">'
      + '  <div class="scripts-modal-card">'
      + '    <div class="scripts-modal-head">'
      + '      <div><span class="scripts-eyebrow">importar</span><h2 id="scripts-import-title">traga um script de outro lugar</h2></div>'
      + '      <button type="button" class="scripts-modal-close" data-sc-act="close-import" data-import-lock title="fechar" aria-label="fechar">✕</button>'
      + '    </div>'
      + '    <p class="scripts-modal-text">o texto e as imagens são mantidos. para vir tudo certinho, importe o arquivo exportado (não só o texto copiado).</p>'
      + '    <div class="scripts-import-tips">'
      + '      <div class="scripts-import-tip"><strong>notion</strong><span>⋯ → exportar → <b>HTML</b>, marque <b>incluir subpáginas</b> e envie o <b>.zip</b></span></div>'
      + '      <div class="scripts-import-tip"><strong>google docs</strong><span>arquivo → fazer download → <b>página da web (.zip)</b> ou <b>.docx</b></span></div>'
      + '    </div>'
      + '    <div class="scripts-dropzone" id="scripts-dropzone">'
      + '      <input type="file" id="scripts-import-input" accept=".zip,.html,.htm,.docx,.md,.txt,image/*" multiple hidden>'
      + '      <span class="scripts-dropzone-ico">⇪</span>'
      + '      <strong>arraste o arquivo aqui</strong>'
      + '      <small>zip, html, docx, md ou txt · até 120 MB</small>'
      + '      <button type="button" class="scripts-btn is-primary" data-sc-act="pick-import-file" data-import-lock>escolher arquivo</button>'
      + '    </div>'
      + '    <div class="scripts-import-status' + (status ? ' is-' + status.tone : '') + '" id="scripts-import-status"' + (status ? '' : ' hidden') + '>' + esc(status ? status.text : '') + '</div>'
      + '    <div class="scripts-modal-actions">'
      + '      <button type="button" class="scripts-btn" data-sc-act="close-import" data-import-lock>cancelar</button>'
      + '      <button type="button" class="scripts-btn" data-sc-act="paste-import">colar do notion/drive</button>'
      + '    </div>'
      + '    <p class="scripts-modal-hint">dica: no notion você também pode selecionar tudo, copiar e colar direto no texto — imagens coladas são baixadas quando o site permite.</p>'
      + '  </div>'
      + '</div>';
  }

  function render() {
    if (!root) return;
    const page = activePage();
    if (!page) return;
    const mode = pageViewMode(page);
    const stats = pageStats(page);
    document.body.classList.toggle('scripts-focus-mode', Boolean(state.focusMode));

    root.innerHTML = ''
      + '<div class="scripts-shell' + (state.sidebarOpen ? '' : ' is-side-closed') + '">'
      + '  <button type="button" class="scripts-side-scrim" data-sc-act="toggle-side" aria-label="fechar lista de scripts"></button>'
      + '  <aside class="scripts-sidebar"></aside>'
      + '  <div class="scripts-workspace">'
      + '    <div class="scripts-topbar">'
      + '      <div class="scripts-topbar-left">'
      + '        <button type="button" class="scripts-icon-button" data-sc-act="toggle-side" title="mostrar/esconder scripts">☰</button>'
      + '        <div class="scripts-crumb"><span>scripts</span><em>/</em><strong>' + esc(page.title || 'script') + '</strong></div>'
      + '      </div>'
      + '      <div class="scripts-topbar-actions">'
      + '        <button type="button" class="scripts-btn" data-sc-act="open-import">⇪ importar</button>'
      + '        <button type="button" class="scripts-btn" data-sc-act="copy-doc">⧉ copiar texto</button>'
      + '        <button type="button" class="scripts-btn scripts-focus-btn" data-sc-act="toggle-focus" aria-pressed="' + (state.focusMode ? 'true' : 'false') + '" title="' + (state.focusMode ? 'voltar à visualização normal' : 'esconder o cabeçalho e ampliar o script') + '">'
      + '          <span>' + (state.focusMode ? '↙' : '⛶') + '</span><span data-focus-label>' + (state.focusMode ? 'sair' : 'ampliar') + '</span>'
      + '        </button>'
      + '      </div>'
      + '    </div>'
      + '    <div class="scripts-page-scroll">'
      + '      <header class="scripts-page-head">'
      + '        <button type="button" class="scripts-icon-btn" data-sc-act="cycle-icon" title="trocar ícone">' + esc(page.icon || '🦢') + '</button>'
      + '        <div class="scripts-notion-titles">'
      + '          <input type="text" class="scripts-title-input" id="scripts-title-input" value="' + esc(page.title || '') + '" placeholder="título do seu script...">'
      + '          <input type="text" class="scripts-sub-input" id="scripts-sub-input" value="' + esc(page.subtitle || '') + '" placeholder="uma intenção, um subtítulo...">'
      + '        </div>'
      + '        <div class="scripts-page-meta">'
      + '          <span class="scripts-meta-chip">' + stats.cards + (stats.cards === 1 ? ' cartão' : ' cartões') + '</span>'
      + '          <span class="scripts-meta-chip">' + stats.images + (stats.images === 1 ? ' imagem' : ' imagens') + '</span>'
      + '        </div>'
      + '      </header>'
      + '      <div class="scripts-viewbar">'
      + '        <div class="scripts-mode-group" role="tablist" aria-label="como ver o script">'
      + '          <button type="button" role="tab" aria-selected="' + (mode === 'texto' ? 'true' : 'false') + '" class="scripts-mode-btn' + (mode === 'texto' ? ' is-active' : '') + '" data-sc-mode="texto" title="só o texto">📝 texto</button>'
      + '          <button type="button" role="tab" aria-selected="' + (mode === 'lado' ? 'true' : 'false') + '" class="scripts-mode-btn' + (mode === 'lado' ? ' is-active' : '') + '" data-sc-mode="lado" title="texto e quadro juntos">◫ lado a lado</button>'
      + '          <button type="button" role="tab" aria-selected="' + (mode === 'quadro' ? 'true' : 'false') + '" class="scripts-mode-btn' + (mode === 'quadro' ? ' is-active' : '') + '" data-sc-mode="quadro" title="só o quadro">🧩 quadro</button>'
      + '        </div>'
      + '        <span class="scripts-view-hint">' + (mode === 'texto' ? 'um espaço limpo para escrever' : mode === 'quadro' ? 'notas e referências visuais' : 'texto de um lado, quadro do outro') + '</span>'
      + '      </div>'
      + '      <div class="scripts-content is-' + mode + '">'
      + (mode !== 'quadro' ? renderDocPanel(page) : '')
      + (mode !== 'texto' ? renderBoardPanel(page) : '')
      + '      </div>'
      + '    </div>'
      + '  </div>'
      + '  <input type="file" id="scripts-photo-input" accept="image/*" multiple hidden>'
      + '  <input type="file" id="scripts-video-input" accept="video/*" multiple hidden>'
      + '  <input type="file" id="scripts-audio-input" accept="audio/*" multiple hidden>'
      + '  <input type="file" id="scripts-doc-image-input" accept="image/*" multiple hidden>'
      + '</div>'
      + renderImportModal();

    renderSidebar();
    renderBoard();
    renderStickerDrawer();
    docCaret = null;
    docImageEl = null;
    hydrateMedia(root.querySelector('#scripts-doc-editor'));
    updateDocStats();
    syncDocImageBar();
  }

  function updateDocStats() {
    const editor = root && root.querySelector('#scripts-doc-editor');
    const statsEl = root && root.querySelector('#scripts-doc-stats');
    if (!editor || !statsEl) return;
    const text = String(editor.innerText || '').replace(/\u00a0/g, ' ').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const images = editor.querySelectorAll('img').length;
    const parts = [words + (words === 1 ? ' palavra' : ' palavras')];
    if (images) parts.push(images + (images === 1 ? ' imagem' : ' imagens'));
    statsEl.textContent = parts.join(' · ');
  }

  function startPointerSession(event) {
    const board = root && root.querySelector('#scripts-board');
    if (!board) return;
    const cardEl = event.target.closest('[data-card-id]');
    if (!cardEl) return;

    const isResize = event.target.closest('[data-resize="1"]');
    const isSticker = cardEl.classList.contains('sc-sticker-card');
    const isHandle = event.target.closest('[data-drag-handle="1"]');
    if (!isResize && !isHandle && !isSticker) return;
    if (event.target.closest('button, input, textarea, video, audio')) return;

    const page = activePage();
    const card = page && page.cards.find(function (c) { return c.id === cardEl.getAttribute('data-card-id'); });
    if (!card) return;

    event.preventDefault();
    card.z = maxZ(page) + 1;
    cardEl.style.zIndex = card.z;
    cardEl.classList.add('is-dragging');

    dragSession = {
      type: isResize ? 'resize' : 'move',
      card: card,
      el: cardEl,
      startX: event.clientX,
      startY: event.clientY,
      origX: card.x,
      origY: card.y,
      origW: card.w,
      origH: card.h
    };
  }

  function movePointerSession(event) {
    if (!dragSession) return;
    const dx = event.clientX - dragSession.startX;
    const dy = event.clientY - dragSession.startY;
    const card = dragSession.card;
    if (dragSession.type === 'move') {
      card.x = Math.max(8, dragSession.origX + dx);
      card.y = Math.max(8, dragSession.origY + dy);
      dragSession.el.style.left = Math.round(card.x) + 'px';
      dragSession.el.style.top = Math.round(card.y) + 'px';
    } else {
      const minW = card.type === 'sticker' ? 56 : 180;
      const minH = card.type === 'sticker' ? 56 : 110;
      card.w = Math.max(minW, dragSession.origW + dx);
      card.h = Math.max(minH, dragSession.origH + dy);
      dragSession.el.style.width = Math.round(card.w) + 'px';
      dragSession.el.style.height = Math.round(card.h) + 'px';
    }
  }

  function endPointerSession() {
    if (!dragSession) return;
    dragSession.el.classList.remove('is-dragging');
    dragSession = null;
    saveNow();
    renderBoard();
  }

  function bindEvents() {
    root.addEventListener('click', function (event) {
      const page = activePage();

      const modalEl = event.target.closest && event.target.closest('.scripts-modal');
      if (modalEl && event.target === modalEl && ui.importOpen) {
        if (!ui.importBusy) {
          ui.importOpen = false;
          ui.importStatus = null;
          render();
        }
        return;
      }

      const internalLink = event.target.closest && event.target.closest('a[href^="sma-page::"]');
      if (internalLink) {
        event.preventDefault();
        event.stopPropagation();
        const targetId = decodePageToken(internalLink.getAttribute('href').slice('sma-page::'.length));
        const target = state.pages.find(function (item) { return item.id === targetId; });
        if (target) {
          state.activePageId = target.id;
          if (window.innerWidth <= 820) state.sidebarOpen = false;
          saveNow();
          render();
          toast('abrindo “' + (target.title || 'script') + '”');
        } else {
          toast('essa página não está mais aqui');
        }
        return;
      }

      const editorClick = event.target.closest && event.target.closest('#scripts-doc-editor');
      if (editorClick) {
        const clickedImage = event.target.closest('img');
        if (clickedImage && editorClick.contains(clickedImage)) selectDocImage(clickedImage);
        else selectDocImage(null);
      }

      const imageAction = event.target.closest('[data-doc-img]');
      if (imageAction && page) {
        const editor = root.querySelector('#scripts-doc-editor');
        const image = docImageEl && docImageEl.isConnected && editor && editor.contains(docImageEl) ? docImageEl : null;
        if (!image) return;
        applyDocImageAction(image, imageAction.getAttribute('data-doc-img'));
        page.docHtml = sanitizeRichHtml(editor.innerHTML);
        persist();
        hydrateMedia(editor);
        updateDocStats();
        return;
      }

      if (ui.addMenuOpen && !event.target.closest('.scripts-add-wrap')) {
        setAddMenu(false);
      }

      const modeBtn = event.target.closest('[data-sc-mode]');
      if (modeBtn && page) {
        page.mode = pageViewMode({ mode: modeBtn.getAttribute('data-sc-mode') });
        saveNow();
        render();
        return;
      }

      const docCmd = event.target.closest('[data-doc-cmd]');
      if (docCmd) {
        const editor = root.querySelector('#scripts-doc-editor');
        if (editor) {
          editor.focus();
          document.execCommand(docCmd.getAttribute('data-doc-cmd'), false, docCmd.getAttribute('data-doc-val') || null);
          if (page) {
            page.docHtml = sanitizeRichHtml(editor.innerHTML);
            persist();
          }
          updateDocStats();
        }
        return;
      }

      const stCat = event.target.closest('[data-st-cat]');
      if (stCat) {
        stickerState.activeCategory = stCat.getAttribute('data-st-cat');
        renderStickerDrawer();
        return;
      }

      const stItem = event.target.closest('[data-st-src]');
      if (stItem) {
        addCardToActive({
          type: 'sticker',
          src: stItem.getAttribute('data-st-src'),
          w: 118,
          h: 118,
          rot: 0
        });
        toast('adesivo colado no quadro');
        return;
      }

      const cardAct = event.target.closest('[data-card-act]');
      if (cardAct && page) {
        const cardEl = cardAct.closest('[data-card-id]');
        const card = cardEl && page.cards.find(function (c) { return c.id === cardEl.getAttribute('data-card-id'); });
        if (!card) return;
        const action = cardAct.getAttribute('data-card-act');
        if (action === 'delete') {
          const mediaId = card.mediaId;
          page.cards = page.cards.filter(function (c) { return c.id !== card.id; });
          if (mediaId) deleteBlob(mediaId);
          saveNow();
          renderBoard();
        } else if (action === 'tint') {
          const idx = CARD_TINTS.indexOf(card.tint || 'cream');
          card.tint = CARD_TINTS[(idx + 1) % CARD_TINTS.length];
          saveNow();
          renderBoard();
        } else if (action === 'copy') {
          if (card.type === 'note') {
            copyText((card.title ? card.title + '\n' : '') + (card.body || ''), 'nota copiada');
          } else if (card.type === 'todo') {
            const lines = (card.items || []).map(function (it) {
              return (it.done ? '[x] ' : '[ ] ') + it.text;
            }).join('\n');
            copyText((card.title ? card.title + '\n' : '') + lines, 'lista copiada');
          }
        } else if (action === 'rot-left' || action === 'rot-right') {
          card.rot = (Number(card.rot) || 0) + (action === 'rot-left' ? -12 : 12);
          saveNow();
          renderBoard();
        } else if (action === 'add-todo') {
          card.items = Array.isArray(card.items) ? card.items : [];
          card.items.push({ id: uid('it'), text: '', done: false });
          saveNow();
          renderBoard();
        } else if (action === 'del-todo') {
          const row = cardAct.closest('[data-todo-id]');
          const todoId = row && row.getAttribute('data-todo-id');
          card.items = (card.items || []).filter(function (it) { return it.id !== todoId; });
          saveNow();
          renderBoard();
        }
        return;
      }

      const actEl = event.target.closest('[data-sc-act]');
      if (!actEl) return;
      const act = actEl.getAttribute('data-sc-act');
      const pid = actEl.getAttribute('data-page-id');

      if (act === 'new-page') {
        state.sidebarOpen = window.innerWidth > 820;
        addPage(null, false);
      } else if (act === 'open-page' && pid) {
        state.activePageId = pid;
        if (window.innerWidth <= 820) state.sidebarOpen = false;
        saveNow();
        render();
      } else if (act === 'dup-page' && pid) duplicatePage(pid);
      else if (act === 'del-page' && pid) removePage(pid);
      else if (act === 'toggle-side') {
        state.sidebarOpen = !state.sidebarOpen;
        saveNow();
        const shell = root.querySelector('.scripts-shell');
        if (shell) shell.classList.toggle('is-side-closed', !state.sidebarOpen);
      } else if (act === 'toggle-focus') {
        state.focusMode = !state.focusMode;
        document.body.classList.toggle('scripts-focus-mode', state.focusMode);
        const label = root.querySelector('[data-focus-label]');
        if (label) label.textContent = state.focusMode ? 'sair' : 'ampliar';
        actEl.setAttribute('aria-pressed', state.focusMode ? 'true' : 'false');
        actEl.title = state.focusMode ? 'voltar à visualização normal' : 'esconder o cabeçalho e ampliar o script';
      } else if (act === 'cycle-icon' && page) {
        const idx = PAGE_ICONS.indexOf(page.icon || '🦢');
        page.icon = PAGE_ICONS[(idx + 1) % PAGE_ICONS.length];
        saveNow();
        render();
      } else if (act === 'copy-doc') {
        const editor = root.querySelector('#scripts-doc-editor');
        copyText(editor ? editor.innerText : '', 'texto do script copiado');
      } else if (act === 'toggle-add-menu') {
        setAddMenu(!ui.addMenuOpen);
      } else if (act === 'add-note') {
        setAddMenu(false);
        addCardToActive({ type: 'note', title: '', body: '', w: 250, h: 175 });
      } else if (act === 'add-todo') {
        setAddMenu(false);
        addCardToActive({
          type: 'todo',
          title: 'checklist',
          items: [{ id: uid('it'), text: 'novo item', done: false }],
          w: 240,
          h: 185
        });
      } else if (act === 'add-photo') {
        setAddMenu(false);
        root.querySelector('#scripts-photo-input')?.click();
      } else if (act === 'add-video') {
        setAddMenu(false);
        root.querySelector('#scripts-video-input')?.click();
      } else if (act === 'add-audio') {
        setAddMenu(false);
        root.querySelector('#scripts-audio-input')?.click();
      } else if (act === 'add-doc-image') {
        root.querySelector('#scripts-doc-image-input')?.click();
      } else if (act === 'add-doc-page') {
        if (!page) return;
        const editor = root.querySelector('#scripts-doc-editor');
        if (!editor) return;
        const name = window.prompt(
          SMA.I18n ? SMA.I18n.translate('nome da nova página:') : 'nome da nova página:',
          SMA.I18n ? SMA.I18n.translate('nova página') : 'nova página'
        );
        if (name === null) return;
        const child = {
          id: uid('page'),
          icon: '↳',
          title: (name.trim() || (SMA.I18n ? SMA.I18n.translate('nova página') : 'nova página')).slice(0, 80),
          subtitle: 'ligada dentro de ' + (page.title || 'script'),
          mode: 'texto',
          docHtml: '<p></p>',
          cards: [],
          parentId: page.id
        };
        state.pages.push(child);
        const anchor = document.createElement('a');
        anchor.setAttribute('href', 'sma-page::' + encodeURIComponent(child.id));
        anchor.className = 'sma-page-chip';
        anchor.textContent = child.title;
        insertDocInline(editor, anchor);
        page.docHtml = sanitizeRichHtml(editor.innerHTML);
        saveNow();
        hydrateMedia(editor);
        updateDocStats();
        toast('página criada e ligada aqui ♡');
      } else if (act === 'add-spotify') {
        setAddMenu(false);
        const link = window.prompt('cole o link de uma música, álbum ou playlist do Spotify:');
        if (link !== null) {
          const embedUrl = spotifyEmbedUrl(link);
          if (!embedUrl) {
            toast('esse link do Spotify não parece válido');
          } else {
            addCardToActive({
              type: 'spotify',
              spotifyUrl: link.trim(),
              w: 360,
              h: 210,
              tint: 'cream'
            });
          }
        }
      } else if (act === 'toggle-stickers') {
        setAddMenu(false);
        stickerState.open = !stickerState.open;
        renderStickerDrawer();
        if (stickerState.open && !stickerState.loaded) loadStickers();
      } else if (act === 'close-stickers') {
        stickerState.open = false;
        renderStickerDrawer();
      } else if (act === 'paste') {
        setAddMenu(false);
        pasteFromClipboard();
      } else if (act === 'open-import') {
        saveNow();
        ui.importOpen = true;
        ui.importStatus = null;
        state.sidebarOpen = window.innerWidth > 820 ? state.sidebarOpen : false;
        render();
      } else if (act === 'close-import') {
        if (ui.importBusy) return;
        ui.importOpen = false;
        ui.importStatus = null;
        render();
      } else if (act === 'pick-import-file') {
        if (ui.importBusy) return;
        root.querySelector('#scripts-import-input')?.click();
      } else if (act === 'paste-import') {
        if (ui.importBusy) return;
        ui.importOpen = false;
        ui.importStatus = null;
        state.sidebarOpen = window.innerWidth > 820 ? state.sidebarOpen : false;
        addPage({
          title: 'script colado',
          subtitle: 'cole aqui o conteúdo copiado do notion ou do drive',
          mode: 'texto'
        }, true);
        setTimeout(function () {
          toast('agora cole com Ctrl+V dentro do texto');
        }, 300);
      }
    });

    root.addEventListener('input', function (event) {
      const target = event.target;
      if (target.id === 'scripts-page-search') {
        state.query = target.value;
        renderSidebar();
        const input = root.querySelector('#scripts-page-search');
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
        return;
      }
      if (target.id === 'sc-st-search') {
        stickerState.query = target.value;
        renderStickerDrawer();
        const input = root.querySelector('#sc-st-search');
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
        return;
      }

      const page = activePage();
      if (!page) return;
      if (target.id === 'scripts-title-input') {
        page.title = target.value;
        const crumb = root.querySelector('.scripts-crumb strong');
        if (crumb) crumb.textContent = page.title || 'script';
        const sideTitle = root.querySelector('.scripts-page-item.is-active .scripts-page-name');
        if (sideTitle) sideTitle.textContent = page.title || 'sem título';
        persist();
        return;
      }
      if (target.id === 'scripts-sub-input') {
        page.subtitle = target.value;
        const sideSub = root.querySelector('.scripts-page-item.is-active .scripts-page-sub');
        if (sideSub) sideSub.textContent = page.subtitle || 'script vazio';
        persist();
        return;
      }
      if (target.id === 'scripts-doc-editor') {
        page.docHtml = sanitizeRichHtml(target.innerHTML);
        persist();
        updateDocStats();
        return;
      }

      const cardEl = target.closest('[data-card-id]');
      const card = cardEl && page.cards.find(function (c) { return c.id === cardEl.getAttribute('data-card-id'); });
      if (!card) return;
      if (target.classList.contains('sc-note-title')) card.title = target.value;
      else if (target.classList.contains('sc-note-body')) card.body = target.value;
      else if (target.classList.contains('sc-media-cap')) card.caption = target.value;
      else if (target.classList.contains('sc-todo-text')) {
        const row = target.closest('[data-todo-id]');
        const it = row && (card.items || []).find(function (x) { return x.id === row.getAttribute('data-todo-id'); });
        if (it) it.text = target.value;
      }
      persist();
    });

    root.addEventListener('change', function (event) {
      const target = event.target;
      if (target.id === 'scripts-photo-input' && target.files.length) {
        addMediaFiles(target.files, 'photo');
        target.value = '';
        return;
      }
      if (target.id === 'scripts-video-input' && target.files.length) {
        addMediaFiles(target.files, 'video');
        target.value = '';
        return;
      }
      if (target.id === 'scripts-audio-input' && target.files.length) {
        addMediaFiles(target.files, 'audio');
        target.value = '';
        return;
      }
      if (target.id === 'scripts-doc-image-input' && target.files.length) {
        addDocImages(target.files);
        target.value = '';
        return;
      }
      if (target.id === 'scripts-import-input' && target.files.length) {
        const files = Array.from(target.files);
        target.value = '';
        handleImportFiles(files);
        return;
      }
      if (target.type === 'checkbox') {
        const page = activePage();
        const cardEl = target.closest('[data-card-id]');
        const row = target.closest('[data-todo-id]');
        const card = page && cardEl && page.cards.find(function (c) { return c.id === cardEl.getAttribute('data-card-id'); });
        const it = card && row && (card.items || []).find(function (x) { return x.id === row.getAttribute('data-todo-id'); });
        if (it) {
          it.done = target.checked;
          const textInput = row.querySelector('.sc-todo-text');
          if (textInput) textInput.classList.toggle('is-done', it.done);
          saveNow();
        }
      }
    });

    root.addEventListener('pointerdown', startPointerSession);
    window.addEventListener('pointermove', movePointerSession);
    window.addEventListener('pointerup', endPointerSession);
    document.addEventListener('selectionchange', rememberDocCaret);

    root.addEventListener('dragover', function (event) {
      const modal = event.target.closest('.scripts-modal');
      if (modal) {
        event.preventDefault();
        modal.classList.add('is-dragging-file');
        return;
      }
      if (event.target.closest('#scripts-board')) {
        event.preventDefault();
      }
      if (event.target.closest('#scripts-doc-editor')) {
        event.preventDefault();
      }
    });

    root.addEventListener('dragleave', function (event) {
      const modal = event.target.closest('.scripts-modal');
      if (modal && !modal.contains(event.relatedTarget)) {
        modal.classList.remove('is-dragging-file');
      }
    });

    root.addEventListener('drop', function (event) {
      const modal = event.target.closest('.scripts-modal');
      if (modal) {
        event.preventDefault();
        modal.classList.remove('is-dragging-file');
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
          handleImportFiles(event.dataTransfer.files);
        }
        return;
      }
      const editorTarget = event.target.closest && event.target.closest('#scripts-doc-editor');
      if (editorTarget && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
        const images = Array.from(event.dataTransfer.files).filter(function (file) {
          return file && /^image\//i.test(file.type || '');
        });
        if (!images.length) return;
        event.preventDefault();
        let range = null;
        if (document.caretRangeFromPoint) {
          range = document.caretRangeFromPoint(event.clientX, event.clientY);
        } else if (document.caretPositionFromPoint) {
          const position = document.caretPositionFromPoint(event.clientX, event.clientY);
          if (position) {
            range = document.createRange();
            range.setStart(position.offsetNode, position.offset);
            range.collapse(true);
          }
        }
        if (range && editorTarget.contains(range.commonAncestorContainer)) docCaret = range.cloneRange();
        addDocImages(images);
        return;
      }

      const board = event.target.closest('#scripts-board');
      if (!board || !event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return;
      event.preventDefault();
      const rect = board.getBoundingClientRect();
      addMediaFiles(event.dataTransfer.files, '', {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      });
    });

    document.addEventListener('paste', function (event) {
      const activeEditor = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest('#scripts-doc-editor')
        : null;
      if (activeEditor) {
        insertSafeEditorPaste(event, activeEditor);
        return;
      }
      const pane = document.getElementById('tab-scripts');
      if (!pane || !pane.classList.contains('active')) return;
      if (ui.importOpen) return;
      const activeEl = document.activeElement;
      const inEditable = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable);
      const items = event.clipboardData && event.clipboardData.items ? Array.from(event.clipboardData.items) : [];
      const imgItem = items.find(function (it) { return it.type && it.type.startsWith('image/'); });
      if (imgItem && !inEditable) {
        event.preventDefault();
        const file = imgItem.getAsFile();
        if (file) {
          addMediaFiles([file], 'photo');
          toast('foto colada no quadro');
        }
        return;
      }
      if (!inEditable) {
        const text = event.clipboardData && event.clipboardData.getData('text/plain');
        if (text && text.trim()) {
          event.preventDefault();
          addCardToActive({
            type: 'note',
            title: 'nota colada',
            body: text.trim(),
            w: 260,
            h: 175
          });
          toast('texto colado como nota');
        }
      }
    });

    document.addEventListener('click', function (event) {
      const tabBtn = event.target.closest && event.target.closest('.nav-tab-btn');
      if (!tabBtn) return;
      if (tabBtn.getAttribute('data-tab') === 'tab-scripts') return;
      if (!state.focusMode && !ui.importOpen) return;
      state.focusMode = false;
      ui.importOpen = false;
      ui.importStatus = null;
      render();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      const pane = document.getElementById('tab-scripts');
      if (!pane || !pane.classList.contains('active')) return;
      if (ui.importOpen && !ui.importBusy) {
        ui.importOpen = false;
        ui.importStatus = null;
        render();
        return;
      }
      if (ui.addMenuOpen) {
        setAddMenu(false);
        return;
      }
      if (stickerState.open) {
        stickerState.open = false;
        renderStickerDrawer();
        return;
      }
      if (state.focusMode) {
        state.focusMode = false;
        render();
      }
    });
  }

  SMA.Scripts = {
    init: function () {
      if (initialized) return;
      root = document.getElementById('scripts-root');
      if (!root) return;
      initialized = true;
      loadState();
      render();
      bindEvents();
    }
  };
})();
