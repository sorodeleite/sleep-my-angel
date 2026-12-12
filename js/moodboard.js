(function () {
  const SMA = window.SMA;
  if (!SMA) return;

  const MAX_PIN_SIZE = 1600;

  let root = null;
  let observer = null;
  let menu = null;
  let lightbox = null;
  let busy = null;
  let nameResolve = null;
  let movingPin = null;
  let movingFolder = null;
  let initialized = false;
  let pinterestSyncing = false;

  const state = {
    boards: [],
    folders: [],
    pins: [],
    view: 'shelf',
    boardId: null,
    folderId: null,
    filter: 'public',
    query: '',
    organize: false,
    dragPinId: null,
    pinterest: {
      connected: false,
      username: '',
      name: '',
      boards: [],
      loading: false,
      autoSync: SMA.readJSON('sma_pinterest_auto_sync', true),
      autoImport: SMA.readJSON('sma_pinterest_auto_import', true)
    }
  };

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function now() {
    return Date.now();
  }

  function esc(value) {
    return SMA.escapeHTML(value == null ? '' : String(value));
  }

  function plural(count, singular, pluralForm) {
    return count + ' ' + (count === 1 ? singular : pluralForm);
  }

  function timeAgo(timestamp) {
    if (!timestamp) return '';
    const minutes = Math.floor(Math.max(0, Date.now() - timestamp) / 60000);
    if (minutes < 1) return 'agora';
    if (minutes < 60) return minutes + ' min';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + ' h';
    const days = Math.floor(hours / 24);
    if (days < 7) return days + ' d';
    return new Date(timestamp).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  }

  function httpUrl(value) {
    try {
      let raw = String(value || '').trim();
      if (raw.indexOf('//') === 0) raw = 'https:' + raw;
      const url = new URL(raw);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
      return url.href;
    } catch (error) {
      return '';
    }
  }

  function lockIcon() {
    return '<span class="mood-lock" aria-label="oculta" title="oculta"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg></span>';
  }

  function deckle() {
    return '<span class="mood-spark" aria-hidden="true">✦</span>';
  }

  function boardById(id) {
    return state.boards.find(function (board) { return board.id === id; }) || null;
  }

  function folderById(id) {
    return state.folders.find(function (folder) { return folder.id === id; }) || null;
  }

  function pinById(id) {
    return state.pins.find(function (pin) { return pin.id === id; }) || null;
  }

  function boardFolders(boardId) {
    return state.folders
      .filter(function (folder) { return folder.boardId === boardId; })
      .sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'pt-BR'); });
  }

  function childFolders(boardId, parentId) {
    return boardFolders(boardId).filter(function (folder) {
      return (folder.parentId || null) === (parentId || null);
    });
  }

  function descendants(folderId) {
    const output = [];
    const walk = function (id, depth) {
      if (depth > 20) return;
      childFolders(state.boardId, id).forEach(function (folder) {
        output.push(folder);
        walk(folder.id, depth + 1);
      });
    };
    walk(folderId, 0);
    return output;
  }

  function chainTo(folderId) {
    const chain = [];
    let current = folderById(folderId);
    let guard = 0;
    while (current && guard < 20) {
      chain.unshift(current);
      current = current.parentId ? folderById(current.parentId) : null;
      guard += 1;
    }
    return chain;
  }

  function comparePins(a, b) {
    const orderA = Number.isFinite(a.order) ? a.order : -Infinity;
    const orderB = Number.isFinite(b.order) ? b.order : -Infinity;
    if (orderA !== orderB) return orderB - orderA;
    return (b.createdAt || 0) - (a.createdAt || 0);
  }

  function pinsDirect(boardId, folderId) {
    const target = folderId || null;
    return state.pins
      .filter(function (pin) {
        return pin.boardId === boardId && (pin.folderId || null) === target;
      })
      .sort(comparePins);
  }

  function pinsUnder(boardId, folderId) {
    if (!folderId) {
      return state.pins
        .filter(function (pin) { return pin.boardId === boardId; })
        .sort(comparePins);
    }
    const ids = new Set([folderId]);
    descendants(folderId).forEach(function (folder) { ids.add(folder.id); });
    return state.pins
      .filter(function (pin) { return pin.boardId === boardId && ids.has(pin.folderId); })
      .sort(comparePins);
  }

  function touchBoard(boardId) {
    const board = boardById(boardId);
    if (!board) return Promise.resolve();
    board.updatedAt = now();
    return SMA.moodStore.saveBoard(board);
  }

  async function refresh() {
    const loaded = await Promise.all([
      SMA.moodStore.boards(),
      SMA.moodStore.folders(),
      SMA.moodStore.pins()
    ]);
    state.boards = loaded[0];
    state.folders = loaded[1];
    state.pins = loaded[2];

    if (state.boardId && !boardById(state.boardId)) {
      state.view = 'shelf';
      state.boardId = null;
      state.folderId = null;
    }
    if (state.folderId && !folderById(state.folderId)) {
      state.folderId = null;
    }
    await ensurePinOrder();
  }

  async function ensurePinOrder() {
    const groups = new Map();
    state.pins.forEach(function (pin) {
      if (Number.isFinite(pin.order)) return;
      const key = pin.boardId + '|' + (pin.folderId || '');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(pin);
    });
    if (!groups.size) return;
    const tasks = [];
    groups.forEach(function (group) {
      group.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      group.forEach(function (pin, index) {
        pin.order = group.length - index;
        tasks.push(SMA.moodStore.savePin(pin));
      });
    });
    if (tasks.length) await Promise.all(tasks);
  }

  function render(options) {
    if (!root) return;
    const scroller = SMA.select('.tab-content-area');
    root.innerHTML = state.view === 'board' ? boardViewHtml() : shelfHtml();
    hydrateImages();
    if (options && options.top && scroller) {
      scroller.scrollTop = 0;
      requestAnimationFrame(function () {
        scroller.scrollTop = 0;
        setTimeout(function () { scroller.scrollTop = 0; }, 0);
      });
    }
  }

  function visibleBoards() {
    const query = state.query.trim().toLowerCase();
    return state.boards
      .slice()
      .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); })
      .filter(function (board) {
        if (state.filter === 'private' && !board.private) return false;
        if (state.filter !== 'private' && board.private) return false;
        if (query && String(board.title).toLowerCase().indexOf(query) === -1) return false;
        return true;
      });
  }

  function shelfHtml() {
    const boards = state.boards;
    const privateCount = boards.filter(function (board) { return board.private; }).length;
    return ''
      + '<div class="mood-shell">'
      + '  <header class="mood-head">'
      + '    <div class="mood-heading">'
      + '      <h1 class="mood-title">moodboard ' + deckle() + '</h1>'
      + '      <p class="mood-sub">pastas do pinterest, referências e pequenos desejos ‧ seu cantinho de imagens</p>'
      + '    </div>'
      + '    <div class="mood-head-actions">'
      + '      <label class="mood-search" aria-label="procurar nas pastas">'
      + '        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>'
      + '        <input type="search" id="mood-search" placeholder="procurar nas suas pastas" autocomplete="off" value="' + esc(state.query) + '">'
      + '      </label>'
      + '      <button class="mood-btn" type="button" data-mood-act="new-board">＋ nova pasta</button>'
      + (state.pinterest.connected ? '      <button class="mood-btn" type="button" data-mood-act="sync-pinterest">sincronizar pinterest</button>' : '')
      + '      <button class="mood-btn mood-btn-dark" type="button" data-mood-act="open-import">＋ importar</button>'
      + '    </div>'
      + '  </header>'
      + '  <div class="mood-bar">'
      + '    <div class="mood-chips">'
      + '      <button class="mood-chip' + (state.filter === 'public' ? ' active' : '') + '" type="button" data-mood-act="filter" data-filter="public">pastas</button>'
      + '      <button class="mood-chip' + (state.filter === 'private' ? ' active' : '') + '" type="button" data-mood-act="filter" data-filter="private">ocultas' + (privateCount ? ' ‧ ' + privateCount : '') + '</button>'
      + '    </div>'
      + '    <span class="mood-count" id="mood-shelf-count">' + plural(visibleBoards().length, 'pasta', 'pastas') + '</span>'
      + '  </div>'
      + '  <div class="mood-shelf" id="mood-shelf">' + shelfGridHtml() + '</div>'
      + '</div>';
  }

  function shelfGridHtml() {
    const boards = visibleBoards();
    if (!state.boards.length) {
      return ''
        + '<div class="mood-empty mood-empty-shelf">'
        + '  <span class="mood-empty-icon" aria-hidden="true">✧</span>'
        + '  <strong>seu moodboard ainda tá vazio</strong>'
        + '  <p>importe uma pasta pública do pinterest, uma pasta de imagens do computador ou comece criando do zero.</p>'
        + '  <div class="mood-empty-actions">'
        + '    <button class="mood-btn mood-btn-dark" type="button" data-mood-act="open-import">＋ importar do pinterest</button>'
        + '    <button class="mood-btn" type="button" data-mood-act="new-board">＋ criar pasta</button>'
        + '  </div>'
        + '</div>';
    }
    if (!boards.length) {
      const searching = Boolean(state.query.trim());
      if (searching) {
        return ''
          + '<div class="mood-empty mood-empty-shelf">'
          + '  <span class="mood-empty-icon" aria-hidden="true">☾</span>'
          + '  <strong>nada encontrado por aqui</strong>'
          + '  <p>tenta outro nome de pasta.</p>'
          + '  <div class="mood-empty-actions"><button class="mood-btn" type="button" data-mood-act="clear-search">limpar busca</button></div>'
          + '</div>';
      }
      if (state.filter === 'private') {
        return ''
          + '<div class="mood-empty mood-empty-shelf">'
          + '  <span class="mood-empty-icon" aria-hidden="true">☾</span>'
          + '  <strong>nenhuma pasta oculta ainda</strong>'
          + '  <p>quando você ocultar uma pasta, ela fica guardadinha aqui.</p>'
          + '  <div class="mood-empty-actions"><button class="mood-btn" type="button" data-mood-act="filter" data-filter="public">ver pastas</button></div>'
          + '</div>';
      }
      return ''
        + '<div class="mood-empty mood-empty-shelf">'
        + '  <span class="mood-empty-icon" aria-hidden="true">☾</span>'
        + '  <strong>suas pastas ocultas estão no cadeadinho</strong>'
        + '  <p>elas ficam escondidas da vista principal. toca em ocultas pra abrir.</p>'
        + '  <div class="mood-empty-actions"><button class="mood-btn" type="button" data-mood-act="filter" data-filter="private">ver ocultas</button></div>'
        + '</div>';
    }
    return boards.map(boardCardHtml).join('');
  }

  function iconPinsFor(entity, directPins) {
    const boardId = entity.boardId || entity.id;
    const folderId = entity.boardId ? (entity.parentId || null) : null;
    const chosen = Array.isArray(entity.iconPinIds)
      ? entity.iconPinIds.map(pinById).filter(function (pin) {
        return pin && pin.boardId === boardId && (pin.folderId || null) === folderId;
      })
      : [];
    return (chosen.length ? chosen : directPins).slice(0, 3);
  }

  async function setIconSlot(pin, slot) {
    const board = boardById(pin.boardId);
    const folder = pin.folderId ? folderById(pin.folderId) : null;
    const entity = folder || board;
    if (!entity) return;
    const direct = pinsDirect(pin.boardId, pin.folderId);
    let ids = Array.isArray(entity.iconPinIds) && entity.iconPinIds.length
      ? entity.iconPinIds.slice(0, 3)
      : direct.slice(0, 3).map(function (item) { return item.id; });
    while (ids.length < 3) ids.push(null);
    const previous = ids.indexOf(pin.id);
    const displaced = ids[slot];
    ids[slot] = pin.id;
    if (previous !== -1 && previous !== slot) ids[previous] = displaced || null;
    entity.iconPinIds = ids.filter(Boolean).slice(0, 3);
    entity.updatedAt = now();
    if (folder) await SMA.moodStore.saveFolder(entity);
    else await SMA.moodStore.saveBoard(entity);
    await refresh();
    render();
    SMA.toast('ícone atualizado ✧');
  }

  function boardCardHtml(board) {
    const pins = pinsUnder(board.id, null);
    const iconPins = iconPinsFor(board, pinsDirect(board.id, null));
    const folders = boardFolders(board.id).length;
    return ''
      + '<article class="mood-board-card' + (board.private ? ' is-private' : '') + '" data-mood-act="open-board" data-id="' + esc(board.id) + '" role="button" tabindex="0">'
      + collageHtml(iconPins)
      + '  <div class="mood-card-info">'
      + '    <div class="mood-card-title"><span class="mood-card-name">' + esc(board.title) + '</span>' + (board.private ? lockIcon() : '') + '</div>'
      + '    <div class="mood-card-meta">' + plural(pins.length, 'pin', 'pins') + ' ‧ ' + plural(folders, 'subpasta', 'subpastas') + (board.updatedAt ? ' ‧ ' + timeAgo(board.updatedAt) : '') + '</div>'
      + '  </div>'
      + '  <button class="mood-card-more" type="button" data-mood-act="board-menu" data-id="' + esc(board.id) + '" aria-label="opções da pasta">⋯</button>'
      + '</article>';
  }

  function boardViewHtml() {
    const board = boardById(state.boardId);
    if (!board) return shelfHtml();
    const folder = state.folderId ? folderById(state.folderId) : null;
    const children = childFolders(board.id, state.folderId);
    const pins = pinsDirect(board.id, state.folderId);
    const under = pinsUnder(board.id, state.folderId);
    const chain = folder ? chainTo(folder.id) : [];
    const title = folder ? folder.title : board.title;
    const directPins = pinsDirect(board.id, null);
    const coverPin = !folder && board.coverPinId ? pinById(board.coverPinId) : null;
    const cover = !folder && coverPin && coverPin.boardId === board.id ? coverPin : null;
    const kicker = board.source === 'pinterest' ? 'pasta do pinterest' : board.source === 'local' ? 'pasta importada' : 'sua pasta';

    const crumbs = []
      .concat('<button class="mood-crumb" type="button" data-mood-act="go-shelf">moodboard</button>')
      .concat('<span class="mood-crumb-sep">/</span>')
      .concat('<button class="mood-crumb" type="button" data-mood-act="go-board" data-id="' + esc(board.id) + '">' + esc(board.title) + '</button>')
      .concat(chain.map(function (item, index) {
        const last = index === chain.length - 1;
        return '<span class="mood-crumb-sep">/</span>'
          + (last
            ? '<span class="mood-crumb is-current">' + esc(item.title) + '</span>'
            : '<button class="mood-crumb" type="button" data-mood-act="go-folder" data-id="' + esc(item.id) + '">' + esc(item.title) + '</button>');
      }))
      .join('');

    const folderCards = children.map(function (item) {
      const childPins = pinsUnder(board.id, item.id);
      const iconPins = iconPinsFor(item, pinsDirect(board.id, item.id));
      const subfolders = childFolders(board.id, item.id).length;
      return ''
        + '<article class="mood-folder-card" data-mood-act="open-folder" data-id="' + esc(item.id) + '" role="button" tabindex="0">'
        + collageHtml(iconPins)
        + '  <div class="mood-card-info">'
        + '    <div class="mood-card-title"><span class="mood-card-name">' + esc(item.title) + '</span></div>'
        + '    <div class="mood-card-meta">' + plural(childPins.length, 'pin', 'pins') + ' ‧ ' + plural(subfolders, 'subpasta', 'subpastas') + '</div>'
        + '  </div>'
        + '  <button class="mood-card-more" type="button" data-mood-act="folder-menu" data-id="' + esc(item.id) + '" aria-label="opções da subpasta">⋯</button>'
        + '</article>';
    }).join('');

    const pinCards = pins.map(pinCardHtml).join('');
    const organizeTiles = pins.map(organizeTileHtml).join('');
    const organizeButton = pins.length
      ? '<button class="mood-section-action" type="button" data-mood-act="toggle-organize">' + (state.organize ? 'pronto' : 'organizar') + '</button>'
      : '';
    const emptyPins = children.length
      ? '<div class="mood-inline-empty">os pins estão nas subpastas acima ‧ toque numa pra abrir ☾</div>'
      : '<div class="mood-empty mood-empty-board">'
        + '  <span class="mood-empty-icon" aria-hidden="true">✦</span>'
        + '  <strong>essa pasta ainda tá vazia</strong>'
        + '  <p>arraste imagens pra cá, toque em ＋ imagens ou importe outra pasta do pinterest.</p>'
        + '  <div class="mood-empty-actions">'
        + '    <button class="mood-btn mood-btn-dark" type="button" data-mood-act="add-images">＋ imagens</button>'
        + '    <button class="mood-btn" type="button" data-mood-act="new-folder">＋ subpasta</button>'
        + '  </div>'
        + '</div>';

    return ''
      + '<div class="mood-shell mood-shell-board">'
      + (!folder && cover ? '  <div class="mood-board-cover"><img data-mood-pin="' + esc(cover.id) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span>imagem do cabeçalho</span></div>' : '')
      + '  <div class="mood-board-head">'
      + '    <button class="mood-icon-btn mood-back" type="button" data-mood-act="back" aria-label="voltar">'
      + '      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>'
      + '    </button>'
      + '    <div class="mood-board-heading">'
      + '      <nav class="mood-crumbs" aria-label="caminho">' + crumbs + '</nav>'
      + '      <h1 class="mood-board-title">' + esc(title) + ' ' + deckle() + (board.private ? '<span class="mood-private-pill">oculta</span>' : '') + '</h1>'
      + '      <p class="mood-board-meta">' + esc(kicker) + ' ‧ ' + plural(under.length, 'pin', 'pins') + ' ‧ ' + plural(boardFolders(board.id).length, 'subpasta', 'subpastas') + ' ‧ atualizada ' + timeAgo(board.updatedAt) + '</p>'
      + '    </div>'
      + '    <div class="mood-board-actions">'
      + '      <button class="mood-btn" type="button" data-mood-act="add-images">＋ imagens</button>'
      + '      <button class="mood-btn" type="button" data-mood-act="header-gallery">cabeçalho</button>'
      + '      <button class="mood-btn" type="button" data-mood-act="new-folder">＋ subpasta</button>'
      + '      <button class="mood-icon-btn" type="button" data-mood-act="board-menu" data-id="' + esc(board.id) + '" aria-label="opções da pasta">⋯</button>'
      + '    </div>'
      + '  </div>'
      + (children.length
        ? '  <section class="mood-section"><div class="mood-section-head"><h2>subpastas</h2><span>' + children.length + '</span></div><div class="mood-folder-grid">' + folderCards + '</div></section>'
        : '')
      + '  <section class="mood-section">'
      + '    <div class="mood-section-head"><h2>' + (state.organize ? 'organizando pins' : (folder ? 'pins desta pasta' : 'seus pins')) + '</h2><span>' + pins.length + '</span>' + organizeButton + '</div>'
      + (pins.length
        ? (state.organize
          ? '<p class="mood-organize-hint">arraste os pins no computador ou usa as setinhas pra mudar a ordem ‧ o primeiro da lista é o primeiro na pasta</p><div class="mood-organize-grid">' + organizeTiles + '</div>'
          : '<div class="mood-pin-grid">' + pinCards + '</div>')
        : emptyPins)
      + '  </section>'
      + '  <div class="mood-drop-hint">arraste imagens pra cá pra guardar' + (folder ? ' em “' + esc(folder.title) + '”' : '') + ' ‧°✧</div>'
      + '</div>';
  }

  function collageHtml(pins) {
    const chosen = pins.slice(0, 3);
    if (!chosen.length) {
      return '<div class="mood-collage is-empty"><span aria-hidden="true">☾</span></div>';
    }
    return '<div class="mood-collage mood-collage-' + chosen.length + '">' + chosen.map(function (pin) {
      return '<div class="mood-cover"><img data-mood-pin="' + esc(pin.id) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>';
    }).join('') + '</div>';
  }

  function pinCardHtml(pin) {
    const ratio = pin.width && pin.height ? ' style="aspect-ratio:' + Number(pin.width) + '/' + Number(pin.height) + '"' : '';
    return ''
      + '<figure class="mood-pin" data-mood-act="pin-open" data-id="' + esc(pin.id) + '" tabindex="0" role="button" aria-label="' + esc(pin.title || 'abrir pin') + '">'
      + '  <img data-mood-pin="' + esc(pin.id) + '" alt="' + esc(pin.title || '') + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"' + ratio + '>'
      + '  <figcaption class="mood-pin-veil">'
      + '    <span class="mood-pin-name">' + esc(pin.title || '') + '</span>'
      + '    <button class="mood-pin-more" type="button" data-mood-act="pin-menu" data-id="' + esc(pin.id) + '" aria-label="opções do pin">⋯</button>'
      + '  </figcaption>'
      + '</figure>';
  }

  function organizeTileHtml(pin, index) {
    return ''
      + '<div class="mood-organize-tile" draggable="true" data-mood-pin-id="' + esc(pin.id) + '">'
      + '  <img data-mood-pin="' + esc(pin.id) + '" alt="" draggable="false" loading="lazy" decoding="async" referrerpolicy="no-referrer">'
      + '  <span class="mood-tile-index">' + (index + 1) + '</span>'
      + '  <div class="mood-tile-tools">'
      + '    <button type="button" data-mood-act="pin-move" data-id="' + esc(pin.id) + '" data-dir="-1" aria-label="mover pra esquerda">←</button>'
      + '    <button type="button" data-mood-act="pin-move" data-id="' + esc(pin.id) + '" data-dir="1" aria-label="mover pra direita">→</button>'
      + '    <button type="button" data-mood-act="pin-menu" data-id="' + esc(pin.id) + '" aria-label="opções do pin">⋯</button>'
      + '  </div>'
      + '  <span class="mood-tile-name">' + esc(pin.title || 'sem nome') + '</span>'
      + '</div>';
  }

  function hydrateImages() {
    if (!root) return;
    const images = SMA.selectAll('img[data-mood-pin]', root);
    if (!('IntersectionObserver' in window)) {
      images.forEach(loadPinImage);
      return;
    }
    if (!observer) {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          loadPinImage(entry.target);
        });
      }, { rootMargin: '420px 0px' });
    }
    observer.disconnect();
    images.forEach(function (image) { observer.observe(image); });
  }

  function loadPinImage(image) {
    if (!image || image.dataset.loaded === '1') return;
    image.dataset.loaded = '1';
    const pin = pinById(image.dataset.moodPin);
    if (!pin) return;
    SMA.moodStore.pinUrl(pin).then(function (url) {
      if (!url || !image.isConnected) {
        markMissing(image);
        return;
      }
      image.addEventListener('load', function () { image.classList.add('is-loaded'); }, { once: true });
      image.addEventListener('error', function () { markMissing(image); }, { once: true });
      image.src = url;
    }).catch(function () {
      markMissing(image);
    });
  }

  function markMissing(image) {
    image.classList.add('is-missing');
    const holder = image.closest('.mood-pin, .mood-cover, .mood-folder-card');
    if (holder) holder.classList.add('is-missing');
  }

  function openShelf() {
    state.view = 'shelf';
    state.boardId = null;
    state.folderId = null;
    state.query = '';
    state.organize = false;
    state.dragPinId = null;
    render({ top: true });
  }

  function openBoard(id) {
    const board = boardById(id);
    if (!board) return;
    state.view = 'board';
    state.boardId = board.id;
    state.folderId = null;
    state.organize = false;
    state.dragPinId = null;
    render({ top: true });
  }

  function openFolder(id) {
    const folder = folderById(id);
    if (!folder) return;
    state.boardId = folder.boardId;
    state.folderId = folder.id;
    state.view = 'board';
    state.organize = false;
    state.dragPinId = null;
    render({ top: true });
  }

  function goBack() {
    if (!state.boardId) {
      openShelf();
      return;
    }
    if (state.folderId) {
      const folder = folderById(state.folderId);
      state.folderId = folder && folder.parentId ? folder.parentId : null;
      state.organize = false;
      state.dragPinId = null;
      render({ top: true });
      return;
    }
    openShelf();
  }

  async function createBoard(title, source) {
    const board = {
      id: uid('board'),
      title: String(title || 'nova pasta').trim().slice(0, 80) || 'nova pasta',
      private: false,
      source: source || 'manual',
      sourceKey: '',
      createdAt: now(),
      updatedAt: now()
    };
    await SMA.moodStore.saveBoard(board);
    return board;
  }

  async function createFolder(boardId, parentId, title) {
    const folder = {
      id: uid('folder'),
      boardId: boardId,
      parentId: parentId || null,
      title: String(title || 'nova subpasta').trim().slice(0, 80) || 'nova subpasta',
      createdAt: now(),
      updatedAt: now()
    };
    await SMA.moodStore.saveFolder(folder);
    return folder;
  }

  function askNewBoard() {
    askName({
      title: 'nova pasta',
      subtitle: 'um nome bem seu pra esse cantinho de imagens.',
      value: '',
      placeholder: 'ex: & foreveryoung, room, nails…',
      confirm: 'criar pasta'
    }).then(async function (name) {
      if (!name) return;
      const board = await createBoard(name, 'manual');
      await refresh();
      openBoard(board.id);
      SMA.toast('pasta criada ‧°✧');
    });
  }

  function askNewFolder() {
    const board = boardById(state.boardId);
    if (!board) return;
    const current = state.folderId ? folderById(state.folderId) : null;
    askName({
      title: 'nova subpasta',
      subtitle: current ? 'ela vai ficar dentro de “' + current.title + '”.' : 'ela vai ficar dentro de “' + board.title + '”.',
      value: '',
      placeholder: 'ex: unhas, pilotis, pinterest finds…',
      confirm: 'criar subpasta'
    }).then(async function (name) {
      if (!name) return;
      const folder = await createFolder(board.id, state.folderId, name);
      await touchBoard(board.id);
      await refresh();
      openFolder(folder.id);
      SMA.toast('subpasta criada ✧');
    });
  }

  function renameBoard(board) {
    askName({
      title: 'renomear pasta',
      value: board.title,
      confirm: 'salvar'
    }).then(async function (name) {
      if (!name) return;
      board.title = name.slice(0, 80);
      board.updatedAt = now();
      await SMA.moodStore.saveBoard(board);
      await refresh();
      render();
    });
  }

  function renameFolder(folder) {
    askName({
      title: 'renomear subpasta',
      value: folder.title,
      confirm: 'salvar'
    }).then(async function (name) {
      if (!name) return;
      folder.title = name.slice(0, 80);
      folder.updatedAt = now();
      await SMA.moodStore.saveFolder(folder);
      await touchBoard(folder.boardId);
      await refresh();
      render();
    });
  }

  function renamePin(pin) {
    askName({
      title: 'renomear pin',
      subtitle: 'um nome pra achar essa imagem depois.',
      value: pin.title || '',
      placeholder: 'ex: unhas glossy, quarto dos sonhos…',
      confirm: 'salvar'
    }).then(async function (name) {
      if (!name) return;
      pin.title = name.slice(0, 120);
      pin.updatedAt = now();
      await SMA.moodStore.savePin(pin);
      await refresh();
      render();
    });
  }

  async function togglePrivate(board) {
    board.private = !board.private;
    board.updatedAt = now();
    state.filter = board.private ? 'private' : 'public';
    await SMA.moodStore.saveBoard(board);
    await refresh();
    render();
    SMA.toast(board.private ? 'pasta oculta ‧ ela fica no cantinho das ocultas' : 'pasta visível ‧°✧');
  }

  async function deleteBoard(board) {
    if (!window.confirm('apagar a pasta "' + board.title + '"? as imagens e subpastas vão junto.')) return;
    closeLightbox();
    await SMA.moodStore.removeMany(board.id);
    if (state.boardId === board.id) openShelf();
    await refresh();
    render();
    SMA.toast('pasta apagada');
  }

  async function deleteFolder(folder) {
    if (!window.confirm('apagar a subpasta "' + folder.title + '"? as imagens dentro dela também vão.')) return;
    const all = [folder].concat(descendants(folder.id));
    const ids = new Set(all.map(function (item) { return item.id; }));
    const pins = state.pins.filter(function (pin) { return ids.has(pin.folderId); });
    await Promise.all(pins.map(async function (pin) {
      await SMA.moodStore.removeImage(pin.id);
      await SMA.moodStore.removePin(pin.id);
    }));
    await Promise.all(all.map(function (item) { return SMA.moodStore.removeFolder(item.id); }));
    if (state.folderId && ids.has(state.folderId)) {
      state.folderId = folder.parentId || null;
    }
    await touchBoard(folder.boardId);
    await refresh();
    render();
    SMA.toast('subpasta apagada');
  }

  async function deletePin(pin) {
    if (!window.confirm('apagar esse pin? ele vai sumir da pasta.')) return;
    closeLightbox();
    await SMA.moodStore.removeImage(pin.id);
    await SMA.moodStore.removePin(pin.id);
    await refresh();
    render();
    SMA.toast('pin apagado');
  }

  function movePin(pin) {
    movingPin = pin;
    movingFolder = null;
    const board = boardById(pin.boardId);
    if (!board) return;
    const modal = document.getElementById('modal-mood-move');
    const title = document.getElementById('mood-move-title');
    const select = document.getElementById('mood-move-select');
    if (!modal || !select) return;
    if (title) title.textContent = 'mover “' + (pin.title || 'pin') + '”';
    const options = ['<option value="">raiz de ' + esc(board.title) + '</option>'];
    const walk = function (parentId, depth) {
      childFolders(board.id, parentId).forEach(function (folder) {
        options.push('<option value="' + esc(folder.id) + '">' + '— '.repeat(depth) + esc(folder.title) + '</option>');
        walk(folder.id, depth + 1);
      });
    };
    walk(null, 0);
    select.innerHTML = options.join('');
    select.value = pin.folderId || '';
    modal.classList.add('open');
  }

  function moveFolder(folder) {
    movingPin = null;
    movingFolder = folder;
    const board = boardById(folder.boardId);
    if (!board) return;
    const modal = document.getElementById('modal-mood-move');
    const title = document.getElementById('mood-move-title');
    const select = document.getElementById('mood-move-select');
    if (!modal || !select) return;
    if (title) title.textContent = 'mover “' + (folder.title || 'subpasta') + '”';
    const blocked = new Set([folder.id].concat(descendants(folder.id).map(function (item) { return item.id; })));
    const options = ['<option value="">raiz de ' + esc(board.title) + '</option>'];
    const walk = function (parentId, depth) {
      childFolders(board.id, parentId).forEach(function (item) {
        if (blocked.has(item.id)) return;
        options.push('<option value="' + esc(item.id) + '">' + '— '.repeat(depth) + esc(item.title) + '</option>');
        walk(item.id, depth + 1);
      });
    };
    walk(null, 0);
    select.innerHTML = options.join('');
    select.value = folder.parentId || '';
    modal.classList.add('open');
  }

  async function savePinMove() {
    const select = document.getElementById('mood-move-select');
    if (!select || (!movingPin && !movingFolder)) return;
    if (movingFolder) {
      const folder = movingFolder;
      const parentId = select.value || null;
      const blocked = new Set([folder.id].concat(descendants(folder.id).map(function (item) { return item.id; })));
      if (parentId && blocked.has(parentId)) {
        SMA.toast('não dá pra mover uma subpasta pra dentro dela mesma');
        return;
      }
      folder.parentId = parentId;
      folder.updatedAt = now();
      await SMA.moodStore.saveFolder(folder);
      await touchBoard(folder.boardId);
      document.getElementById('modal-mood-move').classList.remove('open');
      movingFolder = null;
      await refresh();
      render();
      SMA.toast('subpasta movida ✧');
      return;
    }
    movingPin.folderId = select.value || null;
    movingPin.updatedAt = now();
    let maxOrder = 0;
    state.pins.forEach(function (pin) {
      if (pin.boardId === movingPin.boardId && (pin.folderId || null) === (movingPin.folderId || null) && Number.isFinite(pin.order)) {
        maxOrder = Math.max(maxOrder, pin.order);
      }
    });
    movingPin.order = maxOrder + 1;
    await SMA.moodStore.savePin(movingPin);
    await touchBoard(movingPin.boardId);
    document.getElementById('modal-mood-move').classList.remove('open');
    movingPin = null;
    movingFolder = null;
    await refresh();
    render();
    SMA.toast('pin movido ✧');
  }

  async function applyPinOrder(list) {
    if (!list.length) return;
    const tasks = list.map(function (pin, index) {
      pin.order = list.length - index;
      pin.updatedAt = now();
      return SMA.moodStore.savePin(pin);
    });
    await Promise.all(tasks);
    await touchBoard(list[0].boardId);
    await refresh();
    render();
  }

  async function movePinBy(pin, direction) {
    if (!pin || !direction) return;
    const list = pinsDirect(pin.boardId, pin.folderId);
    const index = list.findIndex(function (item) { return item.id === pin.id; });
    const target = index + direction;
    if (index === -1 || target < 0 || target >= list.length) return;
    const moved = list.splice(index, 1)[0];
    list.splice(target, 0, moved);
    await applyPinOrder(list);
  }

  async function reorderPinDrag(dragId, targetId) {
    const drag = pinById(dragId);
    const target = pinById(targetId);
    if (!drag || !target || drag.id === target.id || (drag.folderId || null) !== (target.folderId || null)) return;
    const list = pinsDirect(drag.boardId, drag.folderId);
    const from = list.findIndex(function (pin) { return pin.id === drag.id; });
    if (from === -1) return;
    const moved = list.splice(from, 1)[0];
    const to = list.findIndex(function (pin) { return pin.id === target.id; });
    list.splice(to === -1 ? list.length : to, 0, moved);
    await applyPinOrder(list);
  }

  function closeMenu() {
    if (menu) {
      menu.remove();
      menu = null;
    }
  }

  function openMenu(anchor, items) {
    closeMenu();
    if (!anchor) return;
    menu = document.createElement('div');
    menu.className = 'mood-menu';
    menu.setAttribute('role', 'menu');
    items.forEach(function (item) {
      if (!item) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mood-menu-item' + (item.danger ? ' is-danger' : '');
      button.textContent = item.label;
      button.addEventListener('click', function () {
        closeMenu();
        item.run();
      });
      menu.appendChild(button);
    });
    document.body.appendChild(menu);
    const rect = anchor.getBoundingClientRect();
    const width = menu.offsetWidth || 184;
    const height = menu.offsetHeight || 120;
    let left = rect.right - width;
    left = Math.max(10, Math.min(left, window.innerWidth - width - 10));
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 10) top = Math.max(10, rect.top - height - 6);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    setTimeout(function () {
      document.addEventListener('pointerdown', onMenuOutside, true);
      document.addEventListener('keydown', onMenuKey, true);
    }, 0);
  }

  function onMenuOutside(event) {
    if (menu && !menu.contains(event.target)) closeMenu();
  }

  function onMenuKey(event) {
    if (event.key === 'Escape') closeMenu();
  }

  function removeMenuListeners() {
    document.removeEventListener('pointerdown', onMenuOutside, true);
    document.removeEventListener('keydown', onMenuKey, true);
  }

  function boardMenu(anchor, board) {
    const items = [
      { label: 'abrir pasta', run: function () { openBoard(board.id); } },
      { label: 'renomear', run: function () { renameBoard(board); } },
      { label: 'organizar pins', run: function () { openBoard(board.id); state.organize = true; render(); } },
      { label: 'usar primeiras fotos no ícone', run: function () { board.iconPinIds = []; board.updatedAt = now(); SMA.moodStore.saveBoard(board).then(function () { refresh().then(render); }); } },
      { label: 'importar pasta…', run: function () { openImportModal('folder'); } }
    ];
    if (board.source === 'pinterest' && pinterestBoardUrl(board)) {
      items.push({ label: 'sincronizar pins', run: function () { syncPinterestBoard(board); } });
    }
    items.push(
      { label: board.private ? 'mostrar pasta' : 'ocultar pasta', run: function () { togglePrivate(board); } },
      { label: 'apagar pasta', danger: true, run: function () { deleteBoard(board); } }
    );
    openMenu(anchor, items);
  }

  function folderMenu(anchor, folder) {
    openMenu(anchor, [
      { label: 'abrir subpasta', run: function () { openFolder(folder.id); } },
      { label: 'usar primeiras fotos no ícone', run: function () { folder.iconPinIds = []; folder.updatedAt = now(); SMA.moodStore.saveFolder(folder).then(function () { refresh().then(render); }); } },
      { label: 'renomear', run: function () { renameFolder(folder); } },
      { label: 'mover pra…', run: function () { moveFolder(folder); } },
      { label: 'apagar subpasta', danger: true, run: function () { deleteFolder(folder); } }
    ]);
  }

  function pinMenu(anchor, pin) {
    openMenu(anchor, [
      { label: 'ver grande', run: function () { openLightbox(pin); } },
      { label: 'renomear pin', run: function () { renamePin(pin); } },
      { label: 'mover pra…', run: function () { movePin(pin); } },
      { label: 'usar como cabeçalho', run: function () {
        const board = boardById(pin.boardId);
        if (!board) return;
        board.coverPinId = pin.id;
        board.updatedAt = now();
        SMA.moodStore.saveBoard(board).then(function () {
          refresh().then(function () { render(); SMA.toast('cabeçalho atualizado ✧'); });
        });
      } },
      { label: 'usar como 1ª foto do ícone', run: function () { setIconSlot(pin, 0); } },
      { label: 'usar como 2ª foto do ícone', run: function () { setIconSlot(pin, 1); } },
      { label: 'usar como 3ª foto do ícone', run: function () { setIconSlot(pin, 2); } },
      pin.sourceUrl ? { label: 'abrir no pinterest', run: function () { window.open(pin.sourceUrl, '_blank', 'noopener'); } } : null,
      { label: 'apagar pin', danger: true, run: function () { deletePin(pin); } }
    ].filter(Boolean));
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.remove();
    lightbox = null;
  }

  function openLightbox(pin) {
    closeLightbox();
    lightbox = document.createElement('div');
    lightbox.className = 'mood-lightbox';
    lightbox.innerHTML = ''
      + '<button class="mood-lightbox-close" type="button" aria-label="fechar">×</button>'
      + '<figure class="mood-lightbox-figure"><img alt="' + esc(pin.title || '') + '" referrerpolicy="no-referrer"></figure>'
      + '<div class="mood-lightbox-bar">'
      + '  <span class="mood-lightbox-title">' + esc(pin.title || 'sem título') + '</span>'
      + '  <div class="mood-lightbox-actions">'
      + (pin.sourceUrl ? '<a class="mood-lightbox-link" href="' + esc(pin.sourceUrl) + '" target="_blank" rel="noopener">abrir no pinterest</a>' : '')
      + '    <button class="mood-lightbox-btn" type="button" data-light="rename">renomear</button>'
      + '    <button class="mood-lightbox-btn" type="button" data-light="move">mover</button>'
      + '    <button class="mood-lightbox-btn is-danger" type="button" data-light="delete">apagar</button>'
      + '  </div>'
      + '</div>';
    document.body.appendChild(lightbox);

    const image = lightbox.querySelector('img');
    SMA.moodStore.pinUrl(pin).then(function (url) {
      if (url) image.src = url;
    });

    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.querySelector('.mood-lightbox-close').addEventListener('click', closeLightbox);
    lightbox.querySelectorAll('[data-light]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.dataset.light === 'rename') {
          closeLightbox();
          renamePin(pin);
        }
        if (button.dataset.light === 'move') {
          closeLightbox();
          movePin(pin);
        }
        if (button.dataset.light === 'delete') deletePin(pin);
      });
    });
  }

  function importModalOpen() {
    const modal = document.getElementById('modal-mood-import');
    return Boolean(modal && modal.classList.contains('open'));
  }

  function openImportModal(tab) {
    const modal = document.getElementById('modal-mood-import');
    if (!modal) return;
    modal.classList.add('open');
    setStatus('', '');
    const chosen = tab === 'folder' || tab === 'images' ? tab : 'pinterest';
    setImportTab(chosen);
    updateImportTarget();
    paintPinterestConnect();
    if (chosen !== 'pinterest') return;
    refreshPinterestStatus().then(function () {
      const input = document.getElementById('mood-pinterest-url');
      if (input && !state.pinterest.connected) setTimeout(function () { input.focus(); }, 60);
    });
  }

  function closeImportModal() {
    const modal = document.getElementById('modal-mood-import');
    if (modal) modal.classList.remove('open');
    setStatus('', '');
  }

  function setImportTab(name) {
    SMA.selectAll('[data-mood-import-tab]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.moodImportTab === name);
    });
    SMA.selectAll('[data-mood-panel]').forEach(function (panel) {
      panel.hidden = panel.dataset.moodPanel !== name;
    });
    updateImportTarget();
  }

  function updateImportTarget() {
    const label = document.getElementById('mood-import-target');
    if (!label) return;
    if (!state.boardId) {
      label.textContent = 'vai criar uma pasta nova';
      return;
    }
    const board = boardById(state.boardId);
    const folder = state.folderId ? folderById(state.folderId) : null;
    label.textContent = 'vai guardar em ' + (folder ? board.title + ' / ' + folder.title : board.title);
  }

  function setStatus(text, tone, progress) {
    const box = document.getElementById('mood-import-status');
    if (!box) return;
    if (!text) {
      box.hidden = true;
      box.className = 'mood-import-status';
      return;
    }
    box.hidden = false;
    box.className = 'mood-import-status' + (tone ? ' is-' + tone : '');
    box.classList.toggle('is-busy', progress == null && !tone);
    const textEl = box.querySelector('.mood-import-status-text');
    if (textEl) textEl.textContent = text;
    const bar = document.getElementById('mood-import-bar');
    if (bar) bar.style.width = progress == null ? '0%' : Math.round(Math.max(0, Math.min(1, progress)) * 100) + '%';
  }

  function setBusy(text) {
    if (!text) {
      if (busy) {
        busy.remove();
        busy = null;
      }
      return;
    }
    if (!busy) {
      busy = document.createElement('div');
      busy.className = 'mood-busy';
      busy.innerHTML = '<span class="mood-spinner" aria-hidden="true"></span><span class="mood-busy-text"></span>';
      busy.setAttribute('role', 'status');
      document.body.appendChild(busy);
    }
    const label = busy.querySelector('.mood-busy-text');
    if (label) label.textContent = text;
  }

  function report(text, progress) {
    if (importModalOpen()) {
      setStatus(text, '', progress);
    } else {
      setBusy(text);
    }
  }

  function finishReport() {
    setBusy('');
  }

  function normalizePinterestUrl(value) {
    let raw = String(value || '').trim();
    if (!raw) throw new Error('cola o link da sua pasta do pinterest primeiro.');
    const embedded = raw.match(/https?:\/\/[^\s<>"']+/i);
    if (embedded) raw = embedded[0];
    raw = raw.replace(/[)\].,;!?]+$/, '');
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    let url;
    try {
      url = new URL(raw);
    } catch (error) {
      throw new Error('esse link não parece um endereço do pinterest.');
    }
    const host = url.hostname.toLowerCase();

    if (/(^|\.)pin\.it$/.test(host)) {
      const code = url.pathname.split('/').filter(Boolean)[0];
      if (!code) throw new Error('esse link pin.it veio sem código. copia de novo lá no pinterest.');
      return {
        url: 'https://pin.it/' + code,
        key: 'short:' + code.toLowerCase(),
        short: true
      };
    }

    if (host === 'api.pinterest.com' && url.pathname.indexOf('/url_shortener/') === 0) {
      const match = url.pathname.match(/^\/url_shortener\/([^/]+)\/redirect\/?$/);
      if (!match) throw new Error('esse link curto do pinterest veio incompleto. copia de novo.');
      return {
        url: 'https://api.pinterest.com/url_shortener/' + match[1] + '/redirect/',
        key: 'short:' + match[1].toLowerCase(),
        short: true
      };
    }

    if (!/(^|\.)pinterest\.com$/i.test(host)) {
      throw new Error('por enquanto eu só abro links do pinterest.');
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2 || /^pin$/i.test(parts[0]) || /^(ideas|search|today)$/i.test(parts[0])) {
      throw new Error('esse link é de um pin. pra importar a pasta inteira, abre a pasta e copia o link que aparece com o nome dela.');
    }
    const boardSlug = parts[1].replace(/\.rss$/i, '');
    return {
      url: 'https://www.pinterest.com/' + parts[0] + '/' + boardSlug + '/',
      key: 'pinterest:' + parts[0].toLowerCase() + '/' + boardSlug.toLowerCase(),
      short: false
    };
  }

  async function fetchText(url, timeout) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, timeout || 15000) : null;
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) throw new Error('status ' + response.status);
      const text = await response.text();
      if (!text || text.length < 400) throw new Error('resposta vazia');
      return text;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function looksLikePinterest(text) {
    return text.indexOf('__PWS_INITIAL_PROPS__') !== -1
      || /<rss[\s>]/i.test(text)
      || text.indexOf('i.pinimg.com') !== -1;
  }

  async function fetchPinterestText(url) {
    if (window.api && typeof window.api.fetchPinterest === 'function') {
      const result = await window.api.fetchPinterest(url);
      if (result && result.text && looksLikePinterest(result.text)) {
        return {
          text: result.text,
          appVersion: result.appVersion || pinterestAppVersion(result.text),
          connected: Boolean(result.connected),
          username: result.username || ''
        };
      }
      throw new Error((result && result.error) || 'o pinterest não devolveu a página dessa pasta.');
    }

    const plugin = capacitorHttp();
    if (plugin) {
      try {
        const response = await plugin.request({
          url: url,
          method: 'GET',
          headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
          responseType: 'text'
        });
        if (response && response.status >= 200 && response.status < 300) {
          const text = String(response.data || '');
          if (looksLikePinterest(text)) {
            return { text: text, appVersion: pinterestAppVersion(text), connected: false, username: '' };
          }
        }
      } catch (error) {
        void error;
      }
    }

    try {
      const direct = await fetchText(url, 10000);
      if (looksLikePinterest(direct)) {
        return { text: direct, appVersion: pinterestAppVersion(direct), connected: false, username: '' };
      }
    } catch (error) {
    }

    const proxies = [
      function (target) { return 'https://api.allorigins.win/raw?url=' + encodeURIComponent(target); },
      function (target) { return 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target); },
      function (target) { return 'https://corsproxy.io/?url=' + encodeURIComponent(target); }
    ];
    for (const proxy of proxies) {
      try {
        const text = await fetchText(proxy(url), 18000);
        if (looksLikePinterest(text)) {
          return { text: text, appVersion: pinterestAppVersion(text), connected: false, username: '' };
        }
      } catch (error) {
      }
    }
    throw new Error('o pinterest bloqueou a leitura automática aqui. tenta de novo, importa uma pasta de imagens ou usa o app do computador.');
  }

  function metaContent(html, property) {
    const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
      new RegExp('<meta[^>]+(?:property|name)=["\']' + escaped + '["\'][^>]*content=["\']([^"\']*)["\']', 'i'),
      new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + escaped + '["\']', 'i')
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match) return SMA.decodeEntities(match[1]);
    }
    return '';
  }

  function scriptJson(html, id) {
    const pattern = new RegExp('<script[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)<\\/script>', 'i');
    const match = html.match(pattern);
    if (!match) return null;
    try {
      return JSON.parse(match[1].replace(/^\uFEFF/, ''));
    } catch (error) {
      return null;
    }
  }

  function pinterestAppVersion(html) {
    const data = scriptJson(html, '__PWS_DATA__');
    if (data && data.appVersion) return String(data.appVersion);
    const match = String(html || '').match(/"appVersion"\s*:\s*"([^"]+)"/);
    return match ? match[1] : '';
  }

  function cleanTitle(value) {
    return String(value || '')
      .replace(/\s*[|·]\s*Pinterest\s*$/i, '')
      .replace(/\s*\(\d[\d,.]*\s*pins?\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function titleFromSlug(slug) {
    let value = slug;
    try { value = decodeURIComponent(slug); } catch (error) { value = slug; }
    value = value.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : 'pasta do pinterest';
  }

  function boardPathFromUrl(value) {
    let raw = String(value || '');
    try {
      if (/^https?:/i.test(raw)) raw = new URL(raw).pathname;
    } catch (error) {
      return '';
    }
    raw = raw.split('?')[0].replace(/\/+$/, '');
    if (!/^\/[^/]+\/[^/]+$/.test(raw)) return '';
    return raw + '/';
  }

  function mapPinterestPin(pin) {
    if (!pin) return null;
    const id = pin.id || pin.pin_id || pin.entity_id;
    if (!id) return null;
    const images = pin.images || (pin.image && pin.image.images) || {};
    const best = images['736x'] || images['474x'] || images['orig'] || images['236x']
      || images['736x-webp'] || images['474x-webp'] || (pin.image && pin.image.url ? pin.image : null);
    let image = httpUrl(best && best.url);
    if (image && image.indexOf('//') === 0) image = 'https:' + image;
    if (!image) return null;
    return {
      key: 'pinterest:' + id,
      title: cleanTitle(pin.title || pin.grid_title || pin.description || ''),
      imageUrl: image,
      sourceUrl: 'https://www.pinterest.com/pin/' + id + '/',
      width: Number(best.width) || 0,
      height: Number(best.height) || 0
    };
  }

  function pinterestItems(data) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];
    if (Array.isArray(data.results)) return data.results;
    if (Array.isArray(data.pins)) return data.pins;
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.data)) return data.data;
    if (data.id || data.pin_id || data.entity_id) return [data];
    const entities = [];
    Object.keys(data).forEach(function (key) {
      const item = data[key];
      if (!item || typeof item !== 'object') return;
      if (item.id || item.pin_id || item.entity_id) {
        entities.push(item);
      } else if (item.images || item.image || item.type === 'pin') {
        entities.push(Object.assign({ id: key }, item));
      }
    });
    return entities;
  }

  function optionValueFromResourceKey(key, name) {
    try {
      const pairs = JSON.parse(key);
      if (!Array.isArray(pairs)) return '';
      const found = pairs.find(function (pair) {
        return Array.isArray(pair) && pair[0] === name;
      });
      return found ? String(found[1] == null ? '' : found[1]) : '';
    } catch (error) {
      return '';
    }
  }

  function pinterestBookmark(response, json) {
    const raw = (response && response.bookmark) || (json && json.bookmark);
    if (Array.isArray(raw)) return raw[0] || '';
    return raw ? String(raw) : '';
  }

  function canUsePinterestApi() {
    return Boolean(
      (window.api && typeof window.api.fetchPinterestResource === 'function')
      || capacitorHttp()
      || typeof fetch === 'function'
    );
  }

  function capacitorHttp() {
    if (!window.Capacitor || !window.Capacitor.Plugins) return null;
    return window.Capacitor.Plugins.CapacitorHttp || null;
  }

  async function fetchPinterestResource(url, sourcePath, handler, appVersion) {
    if (window.api && typeof window.api.fetchPinterestResource === 'function') {
      const result = await window.api.fetchPinterestResource({
        url: url,
        sourcePath: sourcePath,
        handler: handler,
        appVersion: appVersion || ''
      });
      if (result && result.text) return result.text;
      throw new Error((result && result.error) || 'o pinterest não devolveu a lista de pins.');
    }

    const headers = {
      accept: 'application/json, text/javascript, */*, q=0.01',
      'accept-language': 'pt-BR,pt;q=0.9,en;q=0.7',
      'x-requested-with': 'XMLHttpRequest',
      'x-pinterest-appstate': 'active',
      'x-pinterest-pws-handler': handler,
      'x-pinterest-source-url': sourcePath,
      'x-csrftoken': 'undefined',
      referer: 'https://www.pinterest.com' + sourcePath,
      origin: 'https://www.pinterest.com'
    };
    if (appVersion) headers['x-app-version'] = appVersion;

    const plugin = capacitorHttp();
    if (plugin) {
      try {
        const response = await plugin.request({ url: url, method: 'GET', headers: headers, responseType: 'text' });
        if (response && response.status >= 200 && response.status < 300) return String(response.data || '');
      } catch (error) {
        void error;
      }
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
    try {
      const response = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
        headers: headers
      });
      if (!response.ok) throw new Error('status ' + response.status);
      return await response.text();
    } catch (error) {
      const proxies = [
        function (target) { return 'https://api.allorigins.win/raw?url=' + encodeURIComponent(target); },
        function (target) { return 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target); }
      ];
      for (const proxy of proxies) {
        try {
          const text = await fetchText(proxy(url), 22000);
          if (text && text.indexOf('resource_response') !== -1) return text;
        } catch (proxyError) {
          void proxyError;
        }
      }
      throw error;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchPinterestFeed(resource, sourcePath, handler, baseOptions, boardId, appVersion, pageLimit) {
    const pins = [];
    const seen = new Set();
    let bookmark = '';
    const limit = pageLimit || 140;
    for (let page = 0; page < limit; page += 1) {
      const options = Object.assign({ bookmarks: [] }, baseOptions);
      if (bookmark) options.bookmarks = [bookmark];
      const data = encodeURIComponent(JSON.stringify({ options: options, context: {} }));
      const url = 'https://www.pinterest.com/resource/' + resource + '/get/?source_url='
        + encodeURIComponent(sourcePath) + '&data=' + data;
      let text = '';
      let retries = 0;
      while (retries < 3 && !text) {
        try {
          text = await fetchPinterestResource(url, sourcePath, handler, appVersion);
        } catch (error) {
          retries += 1;
          await new Promise(function (resolve) { setTimeout(resolve, 500 * retries); });
        }
      }
      if (!text) break;
      let json = null;
      try {
        json = JSON.parse(text);
      } catch (error) {
        break;
      }
      const response = json && json.resource_response;
      if (!response) break;
      const items = pinterestItems(response.data);
      items.forEach(function (item) {
        if (!item) return;
        if (item.type && item.type !== 'pin' && item.type !== 'story') return;
        if (boardId && item.board && String(item.board.id) !== String(boardId)) return;
        const pin = mapPinterestPin(item);
        if (!pin || seen.has(pin.key)) return;
        seen.add(pin.key);
        pins.push(pin);
      });
      const next = pinterestBookmark(response, json);
      if (!next || next === '-end-' || !items.length) break;
      bookmark = next;
      await new Promise(function (resolve) { setTimeout(resolve, 240 + Math.floor(Math.random() * 160)); });
    }
    return pins;
  }

  function addPinterestSection(list, section) {
    if (!section || !section.id) return;
    const existing = list.find(function (item) { return item.id === String(section.id); });
    if (existing) {
      if (!existing.title && section.title) existing.title = section.title;
      if (!existing.slug && section.slug) existing.slug = section.slug;
      return;
    }
    list.push({
      id: String(section.id),
      title: cleanTitle(section.title || section.slug || ''),
      slug: String(section.slug || '')
    });
  }

  async function fetchBoardSections(parsed, boardPath, appVersion) {
    if (!parsed.boardId || !boardPath) return;
    if (parsed.sectionCount && parsed.sections.length >= parsed.sectionCount) return;
    const sourcePath = boardPath;
    const handler = 'www/[username]/[slug].js';
    const attempts = [
      { board_id: parsed.boardId, field_set_key: 'board_sections', page_size: 50, redux_normalize_feed: true, bookmarks: [] },
      { board_id: parsed.boardId, page_size: 50, redux_normalize_feed: true, bookmarks: [] }
    ];
    for (const options of attempts) {
      const data = encodeURIComponent(JSON.stringify({ options: options, context: {} }));
      const url = 'https://www.pinterest.com/resource/BoardSectionsResource/get/?source_url='
        + encodeURIComponent(sourcePath) + '&data=' + data;
      try {
        const text = await fetchPinterestResource(url, sourcePath, handler, appVersion);
        if (!text) continue;
        const json = JSON.parse(text);
        const response = json && json.resource_response;
        if (!response) continue;
        const items = pinterestItems(response.data);
        items.forEach(function (item) {
          if (!item || item.type === 'pin') return;
          addPinterestSection(parsed.sections, item);
        });
        if (parsed.sections.length) return;
      } catch (error) {
        void error;
      }
    }
  }

  async function crawlBoardPages(parsed, normalized, collected, add, report) {
    if (!parsed.boardPath) return 0;
    const base = 'https://www.pinterest.com' + parsed.boardPath;
    const target = parsed.pinCount || 0;
    const maxPages = target > 1200 ? 70 : 96;
    const stagnantLimit = target > 400 ? 14 : 10;
    let stagnant = 0;
    let added = 0;
    for (let page = 2; page <= maxPages; page += 1) {
      if (target && collected.size >= target) break;
      let result = null;
      try {
        result = await fetchPinterestText(base + '?page=' + page);
      } catch (error) {
        stagnant += 1;
        if (stagnant >= 5) break;
        continue;
      }
      const boardPage = parseBoardPage(result.text, normalized);
      boardPage.sections.forEach(function (section) {
        addPinterestSection(parsed.sections, section);
      });
      const before = collected.size;
      add(boardPage.pins, null);
      const gained = collected.size - before;
      added += gained;
      if (gained) stagnant = 0;
      else stagnant += 1;
      report('página ' + page + ' ‧ ' + collected.size + (target ? ' de ' + target : '') + ' pins…', target ? Math.min(1, collected.size / target) : null);
      if (stagnant >= stagnantLimit) break;
      await new Promise(function (resolve) { setTimeout(resolve, 180 + Math.floor(Math.random() * 120)); });
    }
    return added;
  }

  async function collectAllBoardPins(parsed, normalized, appVersion, options) {
    const opts = options || {};
    const report = typeof opts.report === 'function' ? opts.report : function () {};
    const full = opts.full !== false;
    let boardPath = parsed.boardPath;
    if (!boardPath && !normalized.short) {
      try {
        boardPath = new URL(normalized.url).pathname.replace(/\/+$/, '') + '/';
      } catch (error) {
        boardPath = '';
      }
    }
    if (!parsed.boardId || !boardPath || !canUsePinterestApi()) return null;

    const collected = new Map();
    let worked = false;
    const add = function (pins, section) {
      pins.forEach(function (pin) {
        const existing = collected.get(pin.key);
        if (existing) {
          if (section) {
            existing.sectionId = section.id;
            existing.sectionTitle = section.title;
          }
          return;
        }
        collected.set(pin.key, Object.assign({}, pin, {
          sectionId: section ? section.id : '',
          sectionTitle: section ? section.title : ''
        }));
      });
    };

    const baseOptions = {
      board_id: parsed.boardId,
      field_set_key: 'react_grid_pin',
      filter_section_pins: false,
      sort: 'default',
      layout: 'default',
      page_size: 25,
      redux_normalize_feed: true
    };
    const target = parsed.pinCount || 0;

    try {
      const mainPins = await fetchPinterestFeed('BoardFeedResource', boardPath, 'www/[username]/[slug].js', baseOptions, parsed.boardId, appVersion);
      if (mainPins.length) {
        worked = true;
        add(mainPins, null);
      }

      if (!worked || (target && collected.size < target)) {
        const widePins = await fetchPinterestFeed('BoardFeedResource', boardPath, 'www/[username]/[slug].js', Object.assign({}, baseOptions, {
          page_size: 50,
          filter_section_pins: false
        }), parsed.boardId, appVersion);
        if (widePins.length) {
          worked = true;
          add(widePins, null);
        }
      }

      if (target && collected.size < target) {
        const sectionedPins = await fetchPinterestFeed('BoardFeedResource', boardPath, 'www/[username]/[slug].js', Object.assign({}, baseOptions, {
          page_size: 50,
          filter_section_pins: true
        }), parsed.boardId, appVersion);
        if (sectionedPins.length) {
          worked = true;
          add(sectionedPins, null);
        }
      }

      if (!parsed.sections.length || (target && collected.size < target)) {
        await fetchBoardSections(parsed, boardPath, appVersion);
      }

      for (const section of parsed.sections) {
        if (!section.id) continue;
        const sectionPath = section.slug ? boardPath + section.slug + '/' : boardPath;
        const sectionOptions = {
          board_id: parsed.boardId,
          section_id: section.id,
          field_set_key: 'react_grid_pin',
          filter_section_pins: true,
          sort: 'default',
          layout: 'default',
          page_size: 25,
          redux_normalize_feed: true
        };
        let sectionPins = [];
        try {
          sectionPins = await fetchPinterestFeed(
            'BoardSectionPinsResource',
            sectionPath,
            'www/[username]/[slug]/[section_slug].js',
            sectionOptions,
            parsed.boardId,
            appVersion
          );
        } catch (error) {
          sectionPins = [];
        }
        if (!sectionPins.length) {
          try {
            sectionPins = await fetchPinterestFeed(
              'BoardFeedResource',
              sectionPath,
              'www/[username]/[slug].js',
              sectionOptions,
              parsed.boardId,
              appVersion
            );
          } catch (error) {
            sectionPins = [];
          }
        }
        if (sectionPins.length) {
          worked = true;
          add(sectionPins, section);
        }
      }
    } catch (error) {
      if (!worked) return null;
    }

    if (full && target && collected.size < target) {
      const before = collected.size;
      await crawlBoardPages(parsed, normalized, collected, add, report);
      if (collected.size > before) worked = true;
    }

    if (!worked) return null;
    parsed.pins.forEach(function (pin) {
      if (!collected.has(pin.key)) {
        collected.set(pin.key, Object.assign({}, pin, {
          sectionId: pin.sectionId || '',
          sectionTitle: pin.sectionTitle || ''
        }));
      }
    });
    return Array.from(collected.values());
  }

  function parseBoardPage(html, normalized) {
    const props = scriptJson(html, '__PWS_INITIAL_PROPS__');
    let board = null;
    let pins = [];
    let boardPath = '';
    let boardId = '';
    let sections = [];
    let pinCount = 0;
    let sectionCount = 0;
    if (props && props.initialReduxState) {
      const data = props.initialReduxState;
      const boards = data.boards ? Object.keys(data.boards).map(function (key) { return data.boards[key]; }) : [];
      const wanted = normalized.url.replace(/\/$/, '').toLowerCase();
      board = boards.find(function (item) {
        if (!item || !item.url) return false;
        const candidate = String(item.url).replace(/\/$/, '').toLowerCase();
        return candidate === wanted || wanted.indexOf(candidate) === wanted.length - candidate.length;
      }) || boards[0] || null;
      const sourcePins = data.pins || {};
      if (board) {
        boardPath = boardPathFromUrl(board.url);
        boardId = String(board.id || '');
        pinCount = Number(board.pin_count) || 0;
        sectionCount = Number(board.section_count) || 0;

        const sectionMap = data.boardsections || data.boardSections || {};
        Object.keys(sectionMap).forEach(function (key) {
          addPinterestSection(sections, sectionMap[key]);
        });

        const resources = data.resources || {};
        Object.keys(resources.BoardSectionsResource || {}).forEach(function (key) {
          const entry = resources.BoardSectionsResource[key];
          if (!entry) return;
          pinterestItems(entry.data).forEach(function (item) {
            addPinterestSection(sections, item);
          });
        });

        const sectionById = new Map();
        sections.forEach(function (section) {
          if (section && section.id) sectionById.set(section.id, section);
        });

        const pushFeedPins = function (feed, sectionId) {
          if (!Array.isArray(feed)) return;
          const section = sectionId ? sectionById.get(String(sectionId)) : null;
          feed.forEach(function (item) {
            if (!item) return;
            const source = item.type === 'pin' && item.id ? sourcePins[item.id] : item;
            const mapped = mapPinterestPin(source);
            if (!mapped) return;
            if (sectionId) {
              mapped.sectionId = String(sectionId);
              mapped.sectionTitle = section ? section.title : '';
            }
            pins.push(mapped);
          });
        };

        const sectionIdFromFeedKey = function (key) {
          const text = String(key || '');
          if (text.indexOf('boardfeed:') !== 0) return '';
          const parts = text.split(':').slice(1).filter(Boolean);
          for (let index = parts.length - 1; index >= 0; index -= 1) {
            if (sectionById.has(parts[index])) return parts[index];
          }
          return '';
        };

        Object.keys(data.feeds || {}).forEach(function (key) {
          pushFeedPins(data.feeds[key], sectionIdFromFeedKey(key));
        });
        if (!pins.length) {
          Object.keys(sourcePins).forEach(function (key) {
            const mapped = mapPinterestPin(sourcePins[key]);
            if (mapped) pins.push(mapped);
          });
        }

        const pushResourcePins = function (resource, key) {
          if (!resource) return;
          const sectionId = optionValueFromResourceKey(key, 'section_id');
          const section = sectionId ? sectionById.get(sectionId) : null;
          pinterestItems(resource.data).forEach(function (item) {
            const source = item && item.id && !item.images && !item.image && sourcePins[item.id]
              ? sourcePins[item.id]
              : item;
            const mapped = mapPinterestPin(source);
            if (!mapped) return;
            if (sectionId) {
              mapped.sectionId = sectionId;
              mapped.sectionTitle = section ? section.title : '';
            }
            pins.push(mapped);
          });
        };

        Object.keys(resources.BoardFeedResource || {}).forEach(function (key) {
          pushResourcePins(resources.BoardFeedResource[key], key);
        });
        Object.keys(resources.BoardSectionPinsResource || {}).forEach(function (key) {
          pushResourcePins(resources.BoardSectionPinsResource[key], key);
        });
      }
      const resourceBoards = data.resources && data.resources.BoardResource;
      if (!board && resourceBoards) {
        Object.keys(resourceBoards).forEach(function (key) {
          const item = resourceBoards[key] && resourceBoards[key].data;
          if (item && item.type === 'board') board = item;
        });
      }
    }
    if (!boardId) {
      const idMatch = html.match(/"board_id"\s*:\s*"(\d+)"/);
      if (idMatch) boardId = idMatch[1];
    }
    if (!boardPath && !normalized.short) {
      boardPath = boardPathFromUrl(normalized.url);
    }

    const title = cleanTitle((board && board.name) || metaContent(html, 'og:title') || '');
    const description = cleanTitle((board && board.description) || metaContent(html, 'og:description') || '');
    const fallbackTitle = boardPath
      ? titleFromSlug(boardPath.split('/').filter(Boolean).pop())
      : (normalized.short ? 'pasta do pinterest' : titleFromSlug(normalized.key.split('/').pop()));
    const unique = [];
    const seen = new Map();
    pins.forEach(function (pin) {
      const existing = seen.get(pin.key);
      if (existing) {
        if (!existing.sectionId && pin.sectionId) {
          existing.sectionId = pin.sectionId;
          existing.sectionTitle = pin.sectionTitle || '';
        }
        return;
      }
      seen.set(pin.key, pin);
      unique.push(pin);
    });
    return {
      title: title || fallbackTitle,
      description: description,
      pins: unique,
      boardPath: boardPath,
      boardId: boardId,
      pinCount: pinCount,
      sectionCount: sectionCount,
      sections: sections,
      appVersion: pinterestAppVersion(html)
    };
  }

  function parseBoardRss(xml, normalized) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.querySelector('parsererror')) {
      throw new Error('o feed dessa pasta veio quebrado.');
    }
    const channel = doc.querySelector('channel');
    const title = channel ? cleanTitle(channel.querySelector('title') ? channel.querySelector('title').textContent : '') : '';
    const channelLink = channel && channel.querySelector('link') ? channel.querySelector('link').textContent.trim() : '';
    const boardPath = boardPathFromUrl(channelLink);
    const fallbackTitle = boardPath
      ? titleFromSlug(boardPath.split('/').filter(Boolean).pop())
      : (normalized.short ? 'pasta do pinterest' : titleFromSlug(normalized.key.split('/').pop()));
    const pins = [];
    const seen = new Set();
    SMA.selectAll('item', doc).forEach(function (item) {
      const link = item.querySelector('link') ? item.querySelector('link').textContent.trim() : '';
      const description = item.querySelector('description') ? item.querySelector('description').textContent : '';
      const imageMatch = description.match(/<img[^>]+src=["']([^"']+)["']/i) || description.match(/https:\/\/i\.pinimg\.com\/[^"'\s<]+/i);
      if (!imageMatch) return;
      let image = httpUrl(SMA.decodeEntities(imageMatch[1] || imageMatch[0]));
      if (!image) return;
      image = image.replace(/\/236x\//, '/736x/').replace(/\/474x\//, '/736x/');
      const idMatch = link.match(/\/pin\/([^/]+)/);
      const key = idMatch ? 'pinterest:' + idMatch[1] : 'pinterest:' + image;
      if (seen.has(key)) return;
      seen.add(key);
      const itemTitle = item.querySelector('title') ? cleanTitle(item.querySelector('title').textContent) : '';
      pins.push({
        key: key,
        title: itemTitle,
        imageUrl: image,
        sourceUrl: httpUrl(link) || '',
        width: 0,
        height: 0
      });
    });
    return {
      title: title || fallbackTitle,
      description: '',
      pins: pins,
      boardPath: boardPath
    };
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    const meta = parts[0] || '';
    const payload = parts[1] || '';
    const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    try {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return new Blob([bytes], { type: mime });
    } catch (error) {
      return null;
    }
  }

  async function downloadPinterestImage(url) {
    const safe = httpUrl(url);
    if (!safe) return null;
    if (window.api && typeof window.api.fetchPinterestImage === 'function') {
      try {
        const result = await window.api.fetchPinterestImage(safe);
        if (result && result.dataUrl) {
          const blob = dataUrlToBlob(result.dataUrl);
          if (blob && blob.size) return blob;
        }
      } catch (error) {
      }
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
        try {
          const response = await fetch(safe, {
            mode: 'cors',
            credentials: 'omit',
            cache: 'force-cache',
            signal: controller ? controller.signal : undefined
          });
          if (!response.ok) {
            if (response.status === 429 || response.status >= 500) {
              await new Promise(function (resolve) { setTimeout(resolve, 500 * (attempt + 1)); });
              continue;
            }
            return null;
          }
          const blob = await response.blob();
          return blob && blob.size ? blob : null;
        } finally {
          if (timer) clearTimeout(timer);
        }
      } catch (error) {
        if (attempt === 2) return null;
        await new Promise(function (resolve) { setTimeout(resolve, 500 * (attempt + 1)); });
      }
    }
    return null;
  }

  async function insertPinterestPin(boardId, folderId, sourcePin, blob, order) {
    const pin = {
      id: uid('pin'),
      boardId: boardId,
      folderId: folderId || null,
      title: sourcePin.title || '',
      key: sourcePin.key,
      source: 'pinterest',
      sourceUrl: sourcePin.sourceUrl || '',
      width: Number(sourcePin.width) || 0,
      height: Number(sourcePin.height) || 0,
      hasImage: false,
      remoteUrl: '',
      order: Number(order) || 1,
      createdAt: now(),
      updatedAt: now()
    };
    let compressed = null;
    if (blob) {
      compressed = await compressImage(blob, MAX_PIN_SIZE);
    }
    if (compressed) {
      pin.width = compressed.width;
      pin.height = compressed.height;
      pin.hasImage = true;
    } else {
      pin.remoteUrl = sourcePin.imageUrl || '';
      if (!pin.remoteUrl) return false;
    }
    try {
      if (compressed) await SMA.moodStore.putImage(pin.id, compressed.blob);
      await SMA.moodStore.savePin(pin);
      return true;
    } catch (error) {
      if (compressed) {
        try { await SMA.moodStore.removeImage(pin.id); } catch (cleanupError) { void cleanupError; }
      }
      throw error;
    }
  }

  function pinterestBridge() {
    const api = window.api;
    if (!api || typeof api.pinterestConnect !== 'function' || typeof api.pinterestStatus !== 'function') return null;
    return api;
  }

  function paintPinterestConnect() {
    const bridge = pinterestBridge();
    const dot = document.getElementById('mood-pinterest-dot');
    const title = document.getElementById('mood-pinterest-connect-title');
    const sub = document.getElementById('mood-pinterest-connect-sub');
    const connect = document.getElementById('mood-pinterest-connect');
    const disconnect = document.getElementById('mood-pinterest-disconnect');
    const account = document.getElementById('mood-pinterest-account');
    const accountName = document.getElementById('mood-pinterest-account-name');
    const autoRow = document.getElementById('mood-pinterest-auto-sync-row');
    const auto = document.getElementById('mood-pinterest-auto-sync');
    const autoImportRow = document.getElementById('mood-pinterest-auto-import-row');
    const autoImport = document.getElementById('mood-pinterest-auto-import');
    const connected = Boolean(state.pinterest.connected && state.pinterest.username);

    if (dot) dot.classList.toggle('is-on', connected);
    if (!bridge) {
      if (title) title.textContent = 'pinterest pelo link';
      if (sub) sub.textContent = 'conectar a conta fica no app do computador; aqui você cola o link da pasta';
      if (connect) connect.hidden = true;
      if (disconnect) disconnect.hidden = true;
      if (account) account.hidden = true;
      if (autoRow) autoRow.hidden = true;
      if (autoImportRow) autoImportRow.hidden = true;
      return;
    }


    if (connected) {
      if (title) title.textContent = 'pinterest conectado';
      if (sub) sub.textContent = 'suas pastas podem entrar sozinhas, sem copiar link';
      if (connect) connect.hidden = true;
      if (disconnect) disconnect.hidden = false;
      if (account) account.hidden = false;
      if (accountName) accountName.textContent = '@' + state.pinterest.username;
      if (autoRow) autoRow.hidden = false;
      if (auto) auto.checked = Boolean(state.pinterest.autoSync);
      if (autoImportRow) autoImportRow.hidden = true;
    } else {
      if (title) title.textContent = 'conectar pinterest';
      if (sub) sub.textContent = 'entra uma vez e suas pastas entram sozinhas';
      if (connect) connect.hidden = false;
      if (disconnect) disconnect.hidden = true;
      if (account) account.hidden = true;
      if (autoRow) autoRow.hidden = true;
      if (autoImportRow) autoImportRow.hidden = false;
      if (autoImport) autoImport.checked = Boolean(state.pinterest.autoImport);
    }
  }

  async function refreshPinterestStatus() {
    const bridge = pinterestBridge();
    if (!bridge) {
      paintPinterestConnect();
      return;
    }
    try {
      const result = await bridge.pinterestStatus();
      state.pinterest.connected = Boolean(result && result.connected);
      state.pinterest.username = result && result.username ? result.username : '';
      state.pinterest.name = result && result.name ? result.name : '';
    } catch (error) {
      state.pinterest.connected = false;
    }
    paintPinterestConnect();
  }

  function renderPinterestBoards() {
    const box = document.getElementById('mood-pinterest-boards');
    const list = document.getElementById('mood-pinterest-board-list');
    if (!box || !list) return;
    if (!state.pinterest.boards.length) {
      box.hidden = true;
      list.innerHTML = '';
      return;
    }
    box.hidden = false;
    list.innerHTML = state.pinterest.boards.map(function (board) {
      const meta = [
        plural(board.pinCount || 0, 'pin', 'pins'),
        board.sectionCount ? plural(board.sectionCount, 'subpasta', 'subpastas') : '',
        board.private ? 'oculta' : ''
      ].filter(Boolean).join(' ‧ ');
      return ''
        + '<label class="mood-board-row">'
        + '  <input type="checkbox" value="' + esc(board.id) + '" checked>'
        + '  <span class="mood-board-row-info">'
        + '    <span class="mood-board-row-name">' + esc(board.title) + '</span>'
        + '    <span class="mood-board-row-meta">' + esc(meta) + '</span>'
        + '  </span>'
        + '</label>';
    }).join('');
  }

  async function loadPinterestBoards() {
    const bridge = pinterestBridge();
    if (!bridge || state.pinterest.loading) return;
    state.pinterest.loading = true;
    const button = document.getElementById('mood-pinterest-load-boards');
    if (button) button.disabled = true;
    setStatus('buscando suas pastas no pinterest…', '', null);
    try {
      const result = await bridge.pinterestBoards();
      if (!result || !result.ok) throw new Error((result && result.error) || 'não consegui listar suas pastas.');
      state.pinterest.boards = Array.isArray(result.boards) ? result.boards : [];
      state.pinterest.username = result.username || state.pinterest.username;
      state.pinterest.name = result.name || state.pinterest.name;
      paintPinterestConnect();
      renderPinterestBoards();
      setStatus(
        state.pinterest.boards.length
          ? state.pinterest.boards.length + ' pastas encontradas ‧ escolhe e importa'
          : 'não encontrei pastas nessa conta.',
        state.pinterest.boards.length ? 'success' : 'error',
        state.pinterest.boards.length ? 1 : 1
      );
    } catch (error) {
      setStatus(error && error.message ? error.message : 'não consegui listar suas pastas.', 'error', 1);
    } finally {
      state.pinterest.loading = false;
      if (button) button.disabled = false;
    }
  }

  async function connectPinterest() {
    const bridge = pinterestBridge();
    if (!bridge) return;
    const button = document.getElementById('mood-pinterest-connect');
    if (button) button.disabled = true;
    setStatus('abrindo o pinterest pra você entrar…', '', null);
    try {
      const result = await bridge.pinterestConnect();
      await refreshPinterestStatus();
      if (state.pinterest.connected) {
        setStatus('conectado como @' + state.pinterest.username + ' ‧ buscando suas pastas…', 'success', null);
        await loadPinterestBoards();
        if (state.pinterest.autoImport && state.pinterest.boards.length) {
          await importSelectedPinterestBoards({ auto: true });
        }
      } else {
        setStatus((result && result.error) || 'não consegui conectar sua conta do pinterest.', 'error', 1);
      }
    } catch (error) {
      setStatus('não consegui abrir o login do pinterest agora.', 'error', 1);
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function disconnectPinterest() {
    const bridge = pinterestBridge();
    if (!bridge) return;
    if (!window.confirm('desconectar a conta do pinterest? as pastas que você já importou continuam aqui.')) return;
    try {
      await bridge.pinterestDisconnect();
    } catch (error) {
      void error;
    }
    state.pinterest.connected = false;
    state.pinterest.username = '';
    state.pinterest.name = '';
    state.pinterest.boards = [];
    paintPinterestConnect();
    renderPinterestBoards();
    setStatus('desconectado do pinterest.', 'success', 1);
    SMA.toast('pinterest desconectado');
  }

  function pinterestBoardUrl(board) {
    if (board && board.sourceUrl) return board.sourceUrl;
    const key = String((board && board.sourceKey) || '');
    if (key.indexOf('pinterest:') === 0) {
      const path = key.slice('pinterest:'.length).replace(/^\/+/, '');
      if (path) return 'https://www.pinterest.com/' + path;
    }
    return '';
  }

  async function importPinterestBoard(rawUrl, options) {
    const opts = options || {};
    const report = typeof opts.report === 'function' ? opts.report : function () {};
    const normalized = normalizePinterestUrl(rawUrl);

    let parsed = null;
    let appVersion = '';
    try {
      const page = await fetchPinterestText(normalized.url);
      appVersion = page.appVersion || '';
      parsed = parseBoardPage(page.text, normalized);
      parsed.appVersion = appVersion;
    } catch (error) {
      parsed = null;
    }

    if (!parsed || !parsed.pins.length) {
      try {
        const boardPath = parsed && parsed.boardPath
          ? parsed.boardPath
          : (!normalized.short ? new URL(normalized.url).pathname : '');
        if (boardPath) {
          const rss = await fetchPinterestText('https://www.pinterest.com' + boardPath.replace(/\/+$/, '') + '.rss');
          const rssBoard = parseBoardRss(rss.text, normalized);
          if (!parsed) {
            parsed = {
              title: rssBoard.title,
              description: '',
              pins: rssBoard.pins,
              boardPath: rssBoard.boardPath,
              boardId: '',
              pinCount: rssBoard.pins.length,
              sectionCount: 0,
              sections: [],
              appVersion: rss.appVersion || ''
            };
          } else if (rssBoard.pins.length) {
            parsed.pins = rssBoard.pins;
          }
        }
      } catch (error) {
        void error;
      }
    }

    if (parsed && parsed.boardId && canUsePinterestApi()) {
      report('puxando todas as páginas da pasta…', null);
      const allPins = await collectAllBoardPins(parsed, normalized, appVersion || parsed.appVersion, {
        report: report,
        full: opts.full !== false
      });
      if (allPins && allPins.length) parsed.pins = allPins;
    }

    if (parsed && parsed.pins.length && opts.full !== false && parsed.boardPath
      && (!parsed.pinCount || parsed.pins.length < parsed.pinCount)) {
      const collected = new Map(parsed.pins.map(function (pin) { return [pin.key, pin]; }));
      const add = function (pins) {
        pins.forEach(function (pin) {
          if (pin && !collected.has(pin.key)) collected.set(pin.key, pin);
        });
      };
      report('conferindo as próximas páginas da pasta…', null);
      await crawlBoardPages(parsed, normalized, collected, add, report);
      parsed.pins = Array.from(collected.values());
    }

    if (!parsed || !parsed.pins.length) {
      if (normalized.short) {
        throw new Error('não achei uma pasta nesse link curto. no celular, abre a pasta no pinterest (não um pin) → ⋯ → compartilhar → copiar link, e cola aqui. o pin.it da pasta funciona.');
      }
      throw new Error('não achei pins nessa pasta. confere se ela é pública e se o link é o da pasta, não do perfil.');
    }

    const boardPath = parsed.boardPath || (!normalized.short ? normalized.key.replace(/^pinterest:/, '') : '');
    const sourceKey = boardPath
      ? 'pinterest:' + boardPath.replace(/^\/+|\/+$/g, '').toLowerCase()
      : normalized.key;
    const sourceUrl = boardPath ? 'https://www.pinterest.com' + boardPath : normalized.url;

    const privateBox = document.getElementById('mood-import-private');
    const makePrivate = typeof opts.private === 'boolean' ? opts.private : Boolean(privateBox && privateBox.checked);
    let board = state.boards.find(function (item) { return item.sourceKey === sourceKey; }) || null;
    if (!board) {
      board = {
        id: uid('board'),
        title: parsed.title || 'pasta do pinterest',
        private: makePrivate,
        source: 'pinterest',
        sourceKey: sourceKey,
        sourceUrl: sourceUrl,
        pinCount: parsed.pinCount || 0,
        sectionCount: parsed.sectionCount || parsed.sections.length,
        createdAt: now(),
        updatedAt: now()
      };
      await SMA.moodStore.saveBoard(board);
      state.boards.push(board);
    } else {
      board.sourceUrl = sourceUrl;
      board.pinCount = parsed.pinCount || board.pinCount || 0;
      board.sectionCount = parsed.sectionCount || parsed.sections.length;
      board.updatedAt = now();
      await SMA.moodStore.saveBoard(board);
    }

    const sectionFolders = new Map();
    for (const section of parsed.sections) {
      if (!section.id || !section.title) continue;
      let folder = state.folders.find(function (item) {
        return item.boardId === board.id && !item.parentId && item.title.toLowerCase() === section.title.toLowerCase();
      });
      if (!folder) {
        folder = await createFolder(board.id, null, section.title);
        state.folders.push(folder);
      }
      sectionFolders.set(section.id, folder.id);
    }

    const existingPins = state.pins.filter(function (pin) { return pin.boardId === board.id; });
    const existingKeys = new Set(existingPins.map(function (pin) { return pin.key; }));
    const byKey = new Map(existingPins.map(function (pin) { return [pin.key, pin]; }));
    const fresh = parsed.pins.filter(function (pin) { return !existingKeys.has(pin.key); });
    const folderForPin = new Map();
    parsed.pins.forEach(function (pin) {
      folderForPin.set(pin.key, pin.sectionId ? sectionFolders.get(pin.sectionId) || null : null);
    });

    const moves = [];
    parsed.pins.forEach(function (pin) {
      const existing = byKey.get(pin.key);
      if (!existing || !pin.sectionId) return;
      const folderId = sectionFolders.get(pin.sectionId);
      if (folderId && existing.folderId !== folderId) {
        existing.folderId = folderId;
        existing.updatedAt = now();
        moves.push(SMA.moodStore.savePin(existing));
      }
    });
    if (moves.length) await Promise.all(moves);

    const orderForPin = new Map();
    const groups = new Map();
    fresh.forEach(function (pin) {
      const folderId = folderForPin.get(pin.key) || null;
      if (!groups.has(folderId)) groups.set(folderId, []);
      groups.get(folderId).push(pin);
    });
    groups.forEach(function (group, folderId) {
      let base = 0;
      state.pins.forEach(function (pin) {
        if (pin.boardId === board.id && (pin.folderId || null) === (folderId || null) && Number.isFinite(pin.order)) {
          base = Math.max(base, pin.order);
        }
      });
      group.forEach(function (pin, index) {
        orderForPin.set(pin.key, base + group.length - index);
      });
    });

    let saved = 0;
    let remote = 0;
    let failed = 0;
    let cursor = 0;
    const total = fresh.length;
    const workers = [];
    const workerCount = Math.min(3, total);
    for (let w = 0; w < workerCount; w += 1) {
      workers.push((async function () {
        while (cursor < total) {
          const index = cursor;
          cursor += 1;
          const sourcePin = fresh[index];
          let blob = null;
          try {
            blob = await downloadPinterestImage(sourcePin.imageUrl);
          } catch (error) {
            blob = null;
          }
          const folderId = folderForPin.get(sourcePin.key) || null;
          try {
            const ok = await insertPinterestPin(board.id, folderId, sourcePin, blob, orderForPin.get(sourcePin.key) || 1);
            if (ok) {
              saved += 1;
              if (!blob) remote += 1;
            } else {
              failed += 1;
            }
          } catch (error) {
            failed += 1;
          }
          report('guardando ' + Math.min(cursor, total) + ' de ' + total + ' fotos…', total ? Math.min(cursor, total) / total : 1);
        }
      })());
    }
    await Promise.all(workers);

    await touchBoard(board.id);
    return {
      board: board,
      saved: saved,
      remote: remote,
      failed: failed,
      total: parsed.pins.length,
      fresh: fresh.length,
      pinCount: parsed.pinCount || 0,
      sections: parsed.sections.length
    };
  }

  async function runPinterestImport(rawUrl) {
    const button = document.getElementById('mood-pinterest-go');
    const input = document.getElementById('mood-pinterest-url');
    if (button) button.disabled = true;
    if (input) input.blur();
    setStatus('abrindo a pasta no pinterest…', '', null);

    try {
      const result = await importPinterestBoard(rawUrl, {
        report: function (text, progress) {
          setStatus(text, '', progress);
        }
      });
      await refresh();
      state.filter = result.board.private ? 'private' : 'public';
      closeImportModal();
      openBoard(result.board.id);

      if (result.saved) {
        let message = plural(result.saved, 'pin novo', 'pins novos') + ' ‧°✧';
        if (result.remote) message += ' (' + result.remote + ' só aparece com internet)';
        if (result.failed) message += ' ‧ ' + result.failed + ' não puderam ser salvas';
        SMA.toast(message);
      } else if (result.failed) {
        SMA.toast(result.failed + ' fotos não puderam ser salvas ‧ tente novamente');
      } else {
        SMA.toast('essa pasta já tava em dia ‧ nenhum pin novo');
      }
    } catch (error) {
      await refresh();
      setStatus(error && error.message ? error.message : 'não consegui importar essa pasta agora.', 'error', 1);
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function importSelectedPinterestBoards(options) {
    const opts = options || {};
    const ids = SMA.selectAll('#mood-pinterest-board-list input[type="checkbox"]:checked').map(function (input) {
      return input.value;
    });
    const selected = state.pinterest.boards.filter(function (board) {
      return ids.indexOf(board.id) !== -1;
    });
    if (!selected.length) {
      setStatus('marca pelo menos uma pasta pra importar.', 'error', 1);
      return;
    }
    if (selected.length > 40 && !window.confirm('você marcou ' + selected.length + ' pastas. importar todas agora pode demorar. continuar?')) {
      setStatus('tudo bem ‧ escolhe as pastas e toca em importar selecionadas.', '', 1);
      return;
    }
    const button = document.getElementById('mood-pinterest-import-selected');
    if (button) button.disabled = true;
    let saved = 0;
    let failed = 0;
    try {
      for (let index = 0; index < selected.length; index += 1) {
        const board = selected[index];
        setStatus('pasta ' + (index + 1) + ' de ' + selected.length + ' ‧ ' + board.title, '', index / selected.length);
        try {
          const result = await importPinterestBoard(board.url, {
            private: board.private,
            report: function (text, progress) {
              const base = index / selected.length;
              setStatus('pasta ' + (index + 1) + ' de ' + selected.length + ' ‧ ' + text, '', base + (progress == null ? 0 : progress / selected.length));
            }
          });
          saved += result.saved;
        } catch (error) {
          failed += 1;
        }
      }
      await refresh();
      closeImportModal();
      state.filter = 'public';
      render();
      let message = saved ? plural(saved, 'pin novo', 'pins novos') + ' ‧°✧' : 'nenhum pin novo por aqui';
      if (failed) message += ' ‧ ' + plural(failed, 'pasta falhou', 'pastas falharam');
      SMA.toast(message);
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function syncPinterestBoards(options) {
    if (pinterestSyncing) return;
    const opts = options || {};
    const boards = state.boards.filter(function (board) {
      return board.source === 'pinterest' && Boolean(pinterestBoardUrl(board));
    });
    if (!boards.length) {
      if (!opts.quiet) SMA.toast('nenhuma pasta do pinterest pra sincronizar ainda');
      return;
    }
    pinterestSyncing = true;
    let saved = 0;
    let failed = 0;
    const report = function (text, progress) {
      if (importModalOpen()) setStatus(text, '', progress);
      else setBusy(text);
    };
    try {
      for (let index = 0; index < boards.length; index += 1) {
        const board = boards[index];
        try {
          const result = await importPinterestBoard(pinterestBoardUrl(board), {
            full: false,
            report: function (text, progress) {
              const base = index / boards.length;
              report('sincronizando ' + (index + 1) + ' de ' + boards.length + ' ‧ ' + board.title + ' ‧ ' + text, base + (progress == null ? 0 : progress / boards.length));
            }
          });
          saved += result.saved;
        } catch (error) {
          failed += 1;
        }
      }
      SMA.writeText('sma_pinterest_last_sync', String(Date.now()));
      await refresh();
      render();
      if (saved) {
        SMA.toast(plural(saved, 'pin novo', 'pins novos') + ' chegaram do pinterest ‧°✧');
      } else if (!opts.quiet) {
        SMA.toast(failed ? 'algumas pastas não sincronizaram agora' : 'tudo em dia no pinterest ✧');
      }
    } finally {
      pinterestSyncing = false;
      finishReport();
    }
  }

  async function syncPinterestBoard(board) {
    const url = pinterestBoardUrl(board);
    if (!url) {
      SMA.toast('essa pasta não tem um link do pinterest salvo');
      return;
    }
    setBusy('sincronizando “' + board.title + '”…');
    try {
      const result = await importPinterestBoard(url, {
        report: function (text) {
          setBusy('sincronizando “' + board.title + '” ‧ ' + text);
        }
      });
      await refresh();
      render();
      if (result.saved) SMA.toast(plural(result.saved, 'pin novo', 'pins novos') + ' ‧°✧');
      else SMA.toast('essa pasta já tava em dia ✧');
    } catch (error) {
      SMA.toast(error && error.message ? error.message : 'não consegui sincronizar essa pasta agora', 'error');
    } finally {
      finishReport();
    }
  }

  function maybeAutoSyncPinterest() {
    if (!state.pinterest.connected || !state.pinterest.autoSync) return;
    const boards = state.boards.filter(function (board) {
      return board.source === 'pinterest' && Boolean(pinterestBoardUrl(board));
    });
    if (!boards.length) return;
    const last = Number(SMA.readText('sma_pinterest_last_sync', '0')) || 0;
    if (Date.now() - last < 30 * 60 * 1000) return;
    setTimeout(function () {
      syncPinterestBoards({ quiet: true, auto: true });
    }, 1400);
  }

  function imageFilesFrom(list) {
    return Array.prototype.slice.call(list || [])
      .filter(function (file) {
        const type = String(file && file.type || '');
        const name = String(file && file.name || '');
        return file && (type.indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(name));
      });
  }

  function imageKey(file) {
    return 'file:' + (file.webkitRelativePath || file.name) + ':' + file.size;
  }

  async function saveLocalPin(boardId, folderId, file, key, title, order) {
    const compressed = await compressImage(file, MAX_PIN_SIZE);
    if (!compressed) return false;
    const pin = {
      id: uid('pin'),
      boardId: boardId,
      folderId: folderId || null,
      title: title || '',
      key: key,
      source: 'local',
      sourceUrl: '',
      width: compressed.width,
      height: compressed.height,
      hasImage: true,
      remoteUrl: '',
      order: Number(order) || Date.now(),
      createdAt: now(),
      updatedAt: now()
    };
    try {
      await SMA.moodStore.putImage(pin.id, compressed.blob);
      await SMA.moodStore.savePin(pin);
      return pin.id;
    } catch (error) {
      try { await SMA.moodStore.removeImage(pin.id); } catch (cleanupError) { void cleanupError; }
      throw error;
    }
  }

  function chooseHeaderFromGallery(board) {
    let input = document.getElementById('mood-header-image-input');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'mood-header-image-input';
      input.accept = 'image/*';
      input.hidden = true;
      document.body.appendChild(input);
    }
    input.onchange = async function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file || !imageFilesFrom([file]).length) return;
      const previousIcon = Array.isArray(board.iconPinIds) && board.iconPinIds.length
        ? board.iconPinIds.slice()
        : pinsDirect(board.id, null).slice(0, 3).map(function (pin) { return pin.id; });
      const id = await saveLocalPin(board.id, null, file, 'header:' + uid('image'), SMA.fileNameTitle(file.name), now());
      if (!id) {
        SMA.toast('não consegui guardar essa imagem');
        return;
      }
      board.coverPinId = id;
      board.iconPinIds = previousIcon;
      board.updatedAt = now();
      await SMA.moodStore.saveBoard(board);
      await refresh();
      render();
      SMA.toast('cabeçalho atualizado ✧');
    };
    input.click();
  }

  async function importLooseImages(files) {
    const images = imageFilesFrom(files);
    if (!images.length) {
      if (importModalOpen()) setStatus('não achei imagens nesses arquivos.', 'error', 1);
      else SMA.toast('não achei imagens nesses arquivos');
      return;
    }

    let boardId = state.boardId;
    let folderId = state.folderId;
    let created = false;

    if (!boardId) {
      closeImportModal();
      const name = await askName({
        title: 'nova pasta de imagens',
        subtitle: 'escolhe um nome pra guardar essas imagens.',
        value: 'novos pins',
        confirm: 'criar pasta'
      });
      if (!name) return;
      const board = await createBoard(name, 'local');
      boardId = board.id;
      folderId = null;
      created = true;
    }

    const existing = new Set(state.pins
      .filter(function (pin) { return pin.boardId === boardId; })
      .map(function (pin) { return pin.key; }));
    let saved = 0;
    let failed = 0;
    let skipped = 0;
    for (let index = 0; index < images.length; index += 1) {
      const file = images[index];
      report('guardando ' + (index + 1) + ' de ' + images.length + ' imagens…', (index + 1) / images.length);
      const key = imageKey(file);
      if (existing.has(key)) {
        skipped += 1;
        continue;
      }
      existing.add(key);
      const title = SMA.fileNameTitle(file.name);
      try {
        if (await saveLocalPin(boardId, folderId, file, key, title, Date.now() - index)) saved += 1;
        else failed += 1;
      } catch (error) {
        failed += 1;
      }
    }

    await touchBoard(boardId);
    await refresh();
    finishReport();
    if (importModalOpen()) setStatus('', '');
    closeImportModal();
    if (created) openBoard(boardId); else render();
    SMA.toast(plural(saved, 'imagem guardada', 'imagens guardadas') + (failed ? ' ‧ ' + failed + ' não puderam ser salvas' : '') + (skipped ? ' ‧ ' + skipped + ' já estavam na pasta' : '') + ' ✧');
  }

  async function importFolder(files) {
    const images = imageFilesFrom(files);
    if (!images.length) {
      if (importModalOpen()) setStatus('não achei imagens nessa pasta.', 'error', 1);
      else SMA.toast('não achei imagens nessa pasta');
      return;
    }

    const firstRelative = images[0].webkitRelativePath || images[0].name;
    const rootName = (firstRelative.split('/')[0] || 'pasta importada').trim();
    let boardId = state.boardId;
    let baseFolderId = state.folderId;
    let createdBoard = false;

    if (!boardId) {
      closeImportModal();
      const board = await createBoard(rootName, 'local');
      boardId = board.id;
      baseFolderId = null;
      createdBoard = true;
    } else {
      const sameName = childFolders(boardId, baseFolderId).find(function (folder) {
        return folder.title.toLowerCase() === rootName.toLowerCase();
      });
      if (sameName) {
        baseFolderId = sameName.id;
      } else {
        const parent = await createFolder(boardId, baseFolderId, rootName);
        baseFolderId = parent.id;
      }
    }

    const existing = new Set(state.pins
      .filter(function (pin) { return pin.boardId === boardId; })
      .map(function (pin) { return pin.key; }));
    const folderCache = new Map();
    if (!createdBoard) {
      boardFolders(boardId).forEach(function (folder) {
        folderCache.set((folder.parentId || 'root') + '|' + folder.title.toLowerCase(), folder.id);
      });
    }
    let saved = 0;
    let failed = 0;
    let skipped = 0;

    for (let index = 0; index < images.length; index += 1) {
      const file = images[index];
      report('guardando ' + (index + 1) + ' de ' + images.length + ' imagens…', (index + 1) / images.length);
      const relative = file.webkitRelativePath || file.name;
      const parts = relative.split('/').filter(Boolean);
      const dirs = parts.slice(1, -1);
      let parentId = baseFolderId;
      for (const dir of dirs) {
        const cacheKey = (parentId || 'root') + '|' + dir.toLowerCase();
        if (!folderCache.has(cacheKey)) {
          const folder = await createFolder(boardId, parentId, dir);
          folderCache.set(cacheKey, folder.id);
        }
        parentId = folderCache.get(cacheKey);
      }
      const key = imageKey(file);
      if (existing.has(key)) {
        skipped += 1;
        continue;
      }
      existing.add(key);
      const title = SMA.fileNameTitle(file.name);
      try {
        if (await saveLocalPin(boardId, parentId, file, key, title, Date.now() - index)) saved += 1;
        else failed += 1;
      } catch (error) {
        failed += 1;
      }
    }

    await touchBoard(boardId);
    await refresh();
    finishReport();
    closeImportModal();
    if (createdBoard) {
      openBoard(boardId);
    } else if (baseFolderId) {
      openFolder(baseFolderId);
    } else {
      render();
    }
    SMA.toast(plural(saved, 'imagem guardada', 'imagens guardadas') + (failed ? ' ‧ ' + failed + ' não puderam ser salvas' : '') + (skipped ? ' ‧ ' + skipped + ' já estavam na pasta' : '') + ' ✧');
  }

  async function compressImage(blob, limit) {
    if (!blob) return null;
    const original = { blob: blob, width: 0, height: 0 };
    const type = String(blob.type || '');
    const canFallback = blob.size <= 25 * 1024 * 1024;
    // Keep animated GIFs (and vector art) intact instead of flattening them.
    if (type === 'image/gif' || type === 'image/svg+xml') return original;
    let source = null;
    try {
      source = await createImageBitmap(blob);
    } catch (error) {
      source = await loadImageBlob(blob);
    }
    if (!source) return canFallback ? original : null;
    const width0 = source.width || (source.naturalWidth || 0);
    const height0 = source.height || (source.naturalHeight || 0);
    if (!width0 || !height0) {
      if (source.close) source.close();
      return canFallback ? original : null;
    }
    const scale = Math.min(1, (limit || MAX_PIN_SIZE) / Math.max(width0, height0));
    const width = Math.max(1, Math.round(width0 * scale));
    const height = Math.max(1, Math.round(height0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    if (typeof source.close === 'function') source.close();
    const output = await new Promise(function (resolve) {
      canvas.toBlob(resolve, 'image/jpeg', 0.86);
    });
    if (!output) return canFallback ? original : null;
    return { blob: output, width: width, height: height };
  }

  function loadImageBlob(blob) {
    return new Promise(function (resolve) {
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      image.src = url;
    });
  }

  function askName(options) {
    const modal = document.getElementById('modal-mood-name');
    const title = document.getElementById('mood-name-title');
    const subtitle = document.getElementById('mood-name-sub');
    const input = document.getElementById('mood-name-input');
    const save = document.getElementById('mood-name-save');
    if (!modal || !input) return Promise.resolve(null);
    if (nameResolve) {
      nameResolve(null);
      nameResolve = null;
    }
    if (title) title.textContent = options.title || 'nova pasta';
    if (subtitle) {
      subtitle.textContent = options.subtitle || '';
      subtitle.hidden = !options.subtitle;
    }
    input.value = options.value || '';
    input.placeholder = options.placeholder || 'escreve um nome…';
    if (save) save.textContent = options.confirm || 'salvar';
    modal.classList.add('open');
    setTimeout(function () {
      input.focus();
      input.select();
    }, 60);
    return new Promise(function (resolve) {
      nameResolve = resolve;
    });
  }

  function settleName(value) {
    const resolve = nameResolve;
    nameResolve = null;
    const modal = document.getElementById('modal-mood-name');
    if (modal) modal.classList.remove('open');
    if (resolve) resolve(value == null ? null : String(value).trim().slice(0, 80) || null);
  }

  function onRootClick(event) {
    const actionEl = event.target.closest('[data-mood-act]');
    if (!actionEl) return;
    const action = actionEl.dataset.moodAct;
    const id = actionEl.dataset.id;

    if (action === 'open-board') {
      if (event.target.closest('.mood-card-more')) return;
      openBoard(id);
      return;
    }
    if (action === 'open-folder') {
      if (event.target.closest('.mood-card-more')) return;
      openFolder(id);
      return;
    }
    if (action === 'pin-open') {
      if (event.target.closest('.mood-pin-more')) return;
      const pin = pinById(id);
      if (pin) openLightbox(pin);
      return;
    }
    if (action === 'filter') {
      state.filter = actionEl.dataset.filter === 'private' ? 'private' : 'public';
      render();
      return;
    }
    if (action === 'clear-search') {
      state.query = '';
      render();
      return;
    }
    if (action === 'go-shelf') { openShelf(); return; }
    if (action === 'go-board') { openBoard(id); return; }
    if (action === 'go-folder') { openFolder(id); return; }
    if (action === 'back') { goBack(); return; }
    if (action === 'new-board') { askNewBoard(); return; }
    if (action === 'new-folder') { askNewFolder(); return; }
    if (action === 'open-import') { openImportModal(); return; }
    if (action === 'sync-pinterest') { syncPinterestBoards(); return; }
    if (action === 'toggle-organize') {
      state.organize = !state.organize;
      state.dragPinId = null;
      render();
      return;
    }
    if (action === 'pin-move') {
      const pin = pinById(id);
      if (pin) movePinBy(pin, Number(actionEl.dataset.dir) || 0);
      return;
    }
    if (action === 'add-images') {
      const board = boardById(state.boardId);
      if (!board) { openImportModal(); return; }
      document.getElementById('mood-images-input').click();
      return;
    }
    if (action === 'header-gallery') {
      const board = boardById(state.boardId);
      if (board) chooseHeaderFromGallery(board);
      return;
    }
    if (action === 'board-menu') {
      const board = boardById(id);
      if (board) boardMenu(actionEl, board);
      return;
    }
    if (action === 'folder-menu') {
      const folder = folderById(id);
      if (folder) folderMenu(actionEl, folder);
      return;
    }
    if (action === 'pin-menu') {
      const pin = pinById(id);
      if (pin) pinMenu(actionEl, pin);
    }
  }

  function onRootKeydown(event) {
    if (event.key !== 'Enter') return;
    const card = event.target.closest('.mood-pin, .mood-board-card, .mood-folder-card');
    if (!card || event.target.closest('button')) return;
    event.preventDefault();
    card.click();
  }

  function onRootInput(event) {
    if (event.target.id !== 'mood-search') return;
    state.query = event.target.value;
    const grid = document.getElementById('mood-shelf');
    if (grid) {
      grid.innerHTML = shelfGridHtml();
      hydrateImages();
    }
    const count = document.getElementById('mood-shelf-count');
    if (count) count.textContent = plural(visibleBoards().length, 'pasta', 'pastas');
  }

  function onRootDragOver(event) {
    if (!state.boardId) return;
    if (!event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types || [], 'Files') === -1) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    root.classList.add('is-dropping');
  }

  function onRootDragLeave(event) {
    if (event.target === root || !root.contains(event.relatedTarget)) {
      root.classList.remove('is-dropping');
    }
  }

  function onRootDrop(event) {
    root.classList.remove('is-dropping');
    if (!state.boardId) return;
    const files = event.dataTransfer && event.dataTransfer.files;
    if (!files || !files.length) return;
    event.preventDefault();
    importLooseImages(files);
  }

  function onTileDragStart(event) {
    const tile = event.target.closest('.mood-organize-tile');
    if (!tile) return;
    state.dragPinId = tile.dataset.moodPinId || null;
    tile.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', state.dragPinId || '');
    }
  }

  function onTileDragOver(event) {
    if (!state.dragPinId) return;
    const tile = event.target.closest('.mood-organize-tile');
    if (!tile) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    SMA.selectAll('.mood-organize-tile.is-drop-target', root).forEach(function (item) {
      item.classList.remove('is-drop-target');
    });
    if (tile.dataset.moodPinId !== state.dragPinId) tile.classList.add('is-drop-target');
  }

  function onTileDrop(event) {
    if (!state.dragPinId) return;
    const tile = event.target.closest('.mood-organize-tile');
    if (!tile) return;
    event.preventDefault();
    const dragId = state.dragPinId;
    const targetId = tile.dataset.moodPinId;
    state.dragPinId = null;
    SMA.selectAll('.mood-organize-tile.is-drop-target', root).forEach(function (item) {
      item.classList.remove('is-drop-target');
    });
    reorderPinDrag(dragId, targetId);
  }

  function onTileDragEnd() {
    state.dragPinId = null;
    SMA.selectAll('.mood-organize-tile.is-dragging, .mood-organize-tile.is-drop-target', root).forEach(function (item) {
      item.classList.remove('is-dragging');
      item.classList.remove('is-drop-target');
    });
  }

  function init() {
    if (initialized) return;
    root = document.getElementById('mood-root');
    if (!root) return;
    initialized = true;

    root.addEventListener('click', onRootClick);
    root.addEventListener('keydown', onRootKeydown);
    root.addEventListener('input', onRootInput);
    root.addEventListener('dragover', onRootDragOver);
    root.addEventListener('dragover', onTileDragOver);
    root.addEventListener('dragleave', onRootDragLeave);
    root.addEventListener('drop', onRootDrop);
    root.addEventListener('dragstart', onTileDragStart);
    root.addEventListener('dragend', onTileDragEnd);
    root.addEventListener('drop', onTileDrop);

    document.addEventListener('pointerdown', function (event) {
      if (menu && !menu.contains(event.target) && !event.target.closest('[data-mood-act$="-menu"]')) {
        closeMenu();
        removeMenuListeners();
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeMenu();
        removeMenuListeners();
        closeLightbox();
        if (nameResolve) settleName(null);
      }
    });

    const importModal = document.getElementById('modal-mood-import');
    if (importModal) {
      importModal.addEventListener('click', function (event) {
        if (event.target === importModal) closeImportModal();
      });
    }
    const importClose = document.getElementById('mood-import-close');
    if (importClose) importClose.addEventListener('click', closeImportModal);
    const importCancel = document.getElementById('mood-import-cancel');
    if (importCancel) importCancel.addEventListener('click', closeImportModal);
    SMA.selectAll('[data-mood-import-tab]').forEach(function (button) {
      button.addEventListener('click', function () { setImportTab(button.dataset.moodImportTab); });
    });
    const connect = document.getElementById('mood-pinterest-connect');
    if (connect) connect.addEventListener('click', connectPinterest);
    const disconnect = document.getElementById('mood-pinterest-disconnect');
    if (disconnect) disconnect.addEventListener('click', disconnectPinterest);
    const loadBoards = document.getElementById('mood-pinterest-load-boards');
    if (loadBoards) loadBoards.addEventListener('click', loadPinterestBoards);
    const syncAll = document.getElementById('mood-pinterest-sync-all');
    if (syncAll) syncAll.addEventListener('click', function () { syncPinterestBoards(); });
    const selectAll = document.getElementById('mood-pinterest-select-all');
    if (selectAll) selectAll.addEventListener('click', function () {
      const inputs = SMA.selectAll('#mood-pinterest-board-list input[type="checkbox"]');
      const allChecked = inputs.length > 0 && inputs.every(function (input) { return input.checked; });
      inputs.forEach(function (input) { input.checked = !allChecked; });
    });
    const importSelected = document.getElementById('mood-pinterest-import-selected');
    if (importSelected) importSelected.addEventListener('click', importSelectedPinterestBoards);
    const autoSync = document.getElementById('mood-pinterest-auto-sync');
    if (autoSync) {
      autoSync.addEventListener('change', function () {
        state.pinterest.autoSync = Boolean(autoSync.checked);
        SMA.writeJSON('sma_pinterest_auto_sync', state.pinterest.autoSync);
        if (state.pinterest.autoSync) maybeAutoSyncPinterest();
      });
    }
    const autoImport = document.getElementById('mood-pinterest-auto-import');
    if (autoImport) {
      autoImport.addEventListener('change', function () {
        state.pinterest.autoImport = Boolean(autoImport.checked);
        SMA.writeJSON('sma_pinterest_auto_import', state.pinterest.autoImport);
      });
    }

    const go = document.getElementById('mood-pinterest-go');
    const urlInput = document.getElementById('mood-pinterest-url');
    if (go) {
      go.addEventListener('click', function () {
        runPinterestImport(urlInput ? urlInput.value : '');
      });
    }
    if (urlInput) {
      urlInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          runPinterestImport(urlInput.value);
        }
      });
    }
    const pickFolder = document.getElementById('mood-pick-folder');
    if (pickFolder) pickFolder.addEventListener('click', function () {
      document.getElementById('mood-folder-input').click();
    });
    const pickImages = document.getElementById('mood-pick-images');
    if (pickImages) pickImages.addEventListener('click', function () {
      document.getElementById('mood-images-input').click();
    });
    const folderInput = document.getElementById('mood-folder-input');
    if (folderInput) folderInput.addEventListener('change', function () {
      const files = Array.prototype.slice.call(folderInput.files || []);
      folderInput.value = '';
      importFolder(files);
    });
    const imagesInput = document.getElementById('mood-images-input');
    if (imagesInput) imagesInput.addEventListener('change', function () {
      const files = Array.prototype.slice.call(imagesInput.files || []);
      imagesInput.value = '';
      importLooseImages(files);
    });

    const nameModal = document.getElementById('modal-mood-name');
    if (nameModal) {
      nameModal.addEventListener('click', function (event) {
        if (event.target === nameModal) settleName(null);
      });
    }
    const nameSave = document.getElementById('mood-name-save');
    if (nameSave) nameSave.addEventListener('click', function () {
      const input = document.getElementById('mood-name-input');
      settleName(input ? input.value : '');
    });
    const nameCancel = document.getElementById('mood-name-cancel');
    if (nameCancel) nameCancel.addEventListener('click', function () { settleName(null); });
    const nameInput = document.getElementById('mood-name-input');
    if (nameInput) {
      nameInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          settleName(nameInput.value);
        }
      });
    }

    const moveModal = document.getElementById('modal-mood-move');
    if (moveModal) {
      moveModal.addEventListener('click', function (event) {
        if (event.target === moveModal) {
          moveModal.classList.remove('open');
          movingPin = null;
          movingFolder = null;
        }
      });
    }
    const moveSave = document.getElementById('mood-move-save');
    if (moveSave) moveSave.addEventListener('click', savePinMove);
    const moveCancel = document.getElementById('mood-move-cancel');
    if (moveCancel) moveCancel.addEventListener('click', function () {
      document.getElementById('modal-mood-move').classList.remove('open');
      movingPin = null;
      movingFolder = null;
    });

    refresh().then(function () {
      render();
      paintPinterestConnect();
      refreshPinterestStatus().then(function () {
        if (state.view === 'shelf') render();
        maybeAutoSyncPinterest();
      });
    }).catch(function () {
      render();
    });
  }

  SMA.Moodboard = { init: init };
})();
