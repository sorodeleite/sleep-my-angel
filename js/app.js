(function () {
  const SMA = window.SMA;

  function setPlatform() {
    const platform = SMA.platform();
    document.documentElement.classList.add('platform-' + platform);
    document.body.classList.add('platform-' + platform);
    if (platform === 'web') document.body.classList.add('is-web');
    const title = SMA.select('#titlebar-title');
    if (title) {
      title.textContent = platform === 'desktop'
        ? 'odette.exe ‧ sleep my angel'
        : platform === 'android'
          ? 'sleep my angel ‧ app'
          : 'sleep my angel ‧ web';
    }
  }

  function initWindowControls() {
    const api = window.api;
    if (!api) return;
    SMA.select('#btn-close')?.addEventListener('click', function () {
      api.windowControl('close');
    });
    SMA.select('#btn-min')?.addEventListener('click', function () {
      api.windowControl('minimize');
    });
    SMA.select('#btn-max')?.addEventListener('click', function () {
      api.windowControl('maximize');
    });
  }

  function initTheme() {
    const button = document.getElementById('btn-theme-switch');
    if (!button) return;
    const moon = '<path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.7 8.7 0 1 0 20.2 15.4Z"></path>';
    const sun = '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path>';
    function applyTheme(theme) {
      const dark = theme === 'dark';
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17151b' : '#f4f4f5');
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (dark ? sun : moon) + '</svg>';
      button.setAttribute('aria-pressed', String(dark));
      button.setAttribute('aria-label', dark ? 'desativar tema escuro' : 'ativar tema escuro');
      button.title = dark ? 'apagar modo escuro' : 'acender modo escuro';
    }
    let theme = SMA.readText('sma_theme', 'light') === 'dark' ? 'dark' : 'light';
    applyTheme(theme);
    button.addEventListener('click', function () {
      theme = theme === 'dark' ? 'light' : 'dark';
      SMA.writeText('sma_theme', theme);
      button.classList.remove('is-switching');
      void button.offsetWidth;
      button.classList.add('is-switching');
      applyTheme(theme);
      window.setTimeout(function () { button.classList.remove('is-switching'); }, 520);
    });
  }

  function initDate() {
    const label = SMA.select('#date-text');
    if (label) label.textContent = SMA.todayLabel();
  }

  const lazyTabs = {
    'tab-books': function () { return SMA.Books.init(); },
    'tab-moodboard': function () { return SMA.Moodboard.init(); },
    'tab-scripts': function () { return SMA.Scripts.init(); },
    'tab-planner': function () { return SMA.PersonalPlanner.init(); }
  };
  const lazyStarted = Object.create(null);

  function ensureTab(tabId) {
    const loader = lazyTabs[tabId];
    if (!loader || lazyStarted[tabId]) return;
    lazyStarted[tabId] = true;
    try {
      const result = loader();
      if (result && typeof result.catch === 'function') {
        result.catch(function () {
          lazyStarted[tabId] = false;
        });
      }
    } catch (error) {
      lazyStarted[tabId] = false;
    }
  }

  function initTabs() {
    const buttons = SMA.selectAll('.nav-tab-btn');
    const panes = SMA.selectAll('.tab-pane');
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        buttons.forEach(function (item) {
          item.classList.toggle('active', item === button);
        });
        panes.forEach(function (pane) {
          pane.classList.toggle('active', pane.id === button.dataset.tab);
        });
        const area = SMA.select('.tab-content-area');
        if (area && window.innerWidth < 769) area.scrollTop = 0;
        ensureTab(button.dataset.tab);
      });
    });
    const active = buttons.find(function (button) { return button.classList.contains('active'); });
    if (active) {
      ensureTab(active.dataset.tab);
    }
  }

  function initProfileFields() {
    ['user-name-input', 'user-mood-input', 'user-goal-input'].forEach(function (id) {
      const input = document.getElementById(id);
      if (!input) return;
      const saved = SMA.readText(id, '');
      if (saved) input.value = saved;
      input.addEventListener('input', function () {
        SMA.writeText(id, input.value);
      });
    });
  }

  function initAvatar() {
    const container = SMA.select('#avatar-container');
    const input = SMA.select('#avatar-file-input');
    const image = SMA.select('#profile-avatar-img');
    if (!container || !input || !image) return;

    const saved = SMA.readText('user_avatar', '');
    if (saved && saved.indexOf('data:image/') === 0) image.src = saved;

    let editor = null;
    let bitmap = null;
    let objectUrl = '';
    let zoom = 1;
    let offsetX = 0;
    let offsetY = 0;
    let baseScale = 1;
    let pointer = null;

    function closeEditor() {
      if (editor) editor.remove();
      editor = null;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = '';
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      bitmap = null;
      pointer = null;
    }

    function drawPreview() {
      if (!editor || !bitmap) return;
      const stage = editor.querySelector('.avatar-crop-stage');
      const preview = editor.querySelector('.avatar-crop-image');
      const size = stage.clientWidth || 260;
      const scale = baseScale * zoom;
      const width = (bitmap.naturalWidth || bitmap.width) * scale;
      const height = (bitmap.naturalHeight || bitmap.height) * scale;
      const minX = size - width;
      const minY = size - height;
      offsetX = Math.min(0, Math.max(minX, offsetX));
      offsetY = Math.min(0, Math.max(minY, offsetY));
      preview.style.width = width + 'px';
      preview.style.height = height + 'px';
      preview.style.left = offsetX + 'px';
      preview.style.top = offsetY + 'px';
      editor.querySelector('.avatar-crop-zoom-value').textContent = Math.round(zoom * 100) + '%';
    }

    function saveCrop() {
      if (!bitmap || !editor) return;
      const stage = editor.querySelector('.avatar-crop-stage');
      const preview = editor.querySelector('.avatar-crop-image');
      const stageRect = stage.getBoundingClientRect();
      const imageRect = preview.getBoundingClientRect();
      const outputSize = 512;
      const naturalWidth = bitmap.naturalWidth || bitmap.width;
      const naturalHeight = bitmap.naturalHeight || bitmap.height;
      const scaleX = naturalWidth / imageRect.width;
      const scaleY = naturalHeight / imageRect.height;
      const sourceX = Math.max(0, (stageRect.left - imageRect.left) * scaleX);
      const sourceY = Math.max(0, (stageRect.top - imageRect.top) * scaleY);
      const sourceWidth = Math.min(naturalWidth - sourceX, stageRect.width * scaleX);
      const sourceHeight = Math.min(naturalHeight - sourceY, stageRect.height * scaleY);
      if (!(sourceWidth > 0 && sourceHeight > 0)) {
        SMA.toast('não consegui calcular o enquadramento dessa foto', 'error');
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext('2d');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        bitmap,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        outputSize,
        outputSize
      );
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      if (!SMA.writeText('user_avatar', dataUrl)) {
        SMA.toast('essa foto é grande demais para guardar', 'error');
        return;
      }
      image.src = dataUrl;
      closeEditor();
      SMA.toast('foto de perfil atualizada 𖹭');
    }

    function openEditor(file) {
      closeEditor();
      objectUrl = URL.createObjectURL(file);
      const loadedImage = new Image();
      loadedImage.onload = function () {
        bitmap = loadedImage;
        editor = document.createElement('div');
        editor.className = 'avatar-crop-backdrop';
        editor.innerHTML = '<section class="avatar-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title"><header class="avatar-crop-heading"><div><span>sleep my angel</span><h3 id="avatar-crop-title">ajustar foto</h3></div><button type="button" class="avatar-crop-close" aria-label="fechar">×</button></header><p class="avatar-crop-hint">arraste a imagem para escolher o enquadramento ♡</p><div class="avatar-crop-stage"><img class="avatar-crop-image" alt="prévia da foto"><span class="avatar-crop-mask"></span></div><label class="avatar-crop-zoom">zoom <strong class="avatar-crop-zoom-value">100%</strong><input class="avatar-crop-range" type="range" min="1" max="3" step="0.01" value="1"></label><div class="avatar-crop-actions"><button type="button" class="avatar-crop-cancel">cancelar</button><button type="button" class="avatar-crop-save">salvar foto</button></div></section>';
        document.body.appendChild(editor);

        const stage = editor.querySelector('.avatar-crop-stage');
        const preview = editor.querySelector('.avatar-crop-image');
        const slider = editor.querySelector('.avatar-crop-range');
        const stageSize = stage.clientWidth || 260;
        const naturalWidth = bitmap.naturalWidth || bitmap.width;
        const naturalHeight = bitmap.naturalHeight || bitmap.height;
        baseScale = Math.max(stageSize / naturalWidth, stageSize / naturalHeight);
        zoom = 1;
        offsetX = (stageSize - naturalWidth * baseScale) / 2;
        offsetY = (stageSize - naturalHeight * baseScale) / 2;
        preview.src = objectUrl;
        drawPreview();

        slider.addEventListener('input', function () {
          const oldScale = baseScale * zoom;
          const centerX = stageSize / 2;
          const centerY = stageSize / 2;
          const relativeX = (centerX - offsetX) / oldScale;
          const relativeY = (centerY - offsetY) / oldScale;
          zoom = Number(slider.value);
          const newScale = baseScale * zoom;
          offsetX = centerX - relativeX * newScale;
          offsetY = centerY - relativeY * newScale;
          drawPreview();
        });

        stage.addEventListener('pointerdown', function (event) {
          pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, left: offsetX, top: offsetY };
          stage.setPointerCapture(event.pointerId);
        });
        stage.addEventListener('pointermove', function (event) {
          if (!pointer || pointer.id !== event.pointerId) return;
          offsetX = pointer.left + event.clientX - pointer.x;
          offsetY = pointer.top + event.clientY - pointer.y;
          drawPreview();
        });
        stage.addEventListener('pointerup', function () { pointer = null; });
        stage.addEventListener('pointercancel', function () { pointer = null; });
        editor.querySelector('.avatar-crop-close').addEventListener('click', closeEditor);
        editor.querySelector('.avatar-crop-cancel').addEventListener('click', closeEditor);
        editor.querySelector('.avatar-crop-save').addEventListener('click', saveCrop);
        editor.addEventListener('click', function (event) {
          if (event.target === editor) closeEditor();
        });
      };
      loadedImage.onerror = function () {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = '';
        SMA.toast('não consegui abrir essa foto', 'error');
      };
      loadedImage.src = objectUrl;
    }

    function chooseFile() {
      input.click();
    }

    container.addEventListener('click', chooseFile);
    container.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        chooseFile();
      }
    });

    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      openEditor(file);
    });
  }

  function initModals() {
    SMA.selectAll('.modal-backdrop').forEach(function (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal) modal.classList.remove('open');
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      SMA.selectAll('.modal-backdrop.open').forEach(function (modal) {
        modal.classList.remove('open');
      });
    });
  }

  function initKeyboard(player) {
    document.addEventListener('keydown', function (event) {
      const target = event.target;
      if (target && target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
      if (event.code === 'Space') {
        event.preventDefault();
        player.toggle();
      }
      if (event.code === 'ArrowRight') {
        event.preventDefault();
        player.next();
      }
      if (event.code === 'ArrowLeft') {
        event.preventDefault();
        player.prev();
      }
    });
  }

  function bindPlayer(player, library) {
    document.querySelector('.bottom-player')?.classList.add('is-empty');
    const playButton = SMA.select('#btn-play');
    const playIcon = SMA.select('#play-icon');
    const progressBar = SMA.select('#progress-bar');
    const progressFill = SMA.select('#progress-fill');
    const currentLabel = SMA.select('#current-time');
    const totalLabel = SMA.select('#total-duration');
    const volumeSlider = SMA.select('#volume-slider');
    const nowTitle = SMA.select('#now-title');
    const nowArtist = SMA.select('#now-artist');
    const nowCover = SMA.select('#now-cover');
    const bottomPlayer = SMA.select('.bottom-player');
    const shuffleButton = SMA.select('#btn-shuffle');
    const loopButton = SMA.select('#btn-loop');
    const categoryNames = {
      meditacao: 'meditação',
      ondas: 'ondas & frequências',
      custom: 'importado',
      playlists: 'playlist'
    };

    const playIconMarkup = '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
    const pauseIconMarkup = '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>';

    function paintPlayButton(playing) {
      if (!playIcon) return;
      playIcon.innerHTML = playing ? pauseIconMarkup : playIconMarkup;
      if (playButton) {
        playButton.setAttribute('aria-label', playing ? 'pausar' : 'tocar');
        playButton.classList.toggle('is-playing', playing);
      }
    }

    function resetProgress() {
      if (progressBar) progressBar.classList.remove('is-ambient');
      if (progressFill) progressFill.style.width = '0%';
      if (currentLabel) currentLabel.textContent = '0:00';
      if (totalLabel) totalLabel.textContent = '0:00';
    }

    function handleTrack(detail) {
      const track = detail.track;
      if (!track) return;
      bottomPlayer?.classList.remove('is-empty');
      if (nowTitle) nowTitle.textContent = track.title;
      if (nowArtist) {
        nowArtist.textContent = track.isPlaylist
          ? 'sleep my angel ‧ playlist'
          : (track.artist || 'sleep my angel ‧ ' + (categoryNames[track.category] || track.category));
      }
      if (nowCover && track.cover) nowCover.src = track.cover;
      updateExpandedPlayer(track);
      document.title = track.title + ' ‧ sleep my angel';
      resetProgress();
      library.markPlaying(null);
    }

    function updateExpandedPlayer(track) {
      let panel = document.getElementById('expanded-player');
      if (!panel) {
        panel = document.createElement('div');
        panel.id = 'expanded-player';
        panel.className = 'expanded-player';
        panel.innerHTML = '<button class="expanded-close" type="button" aria-label="fechar">×</button><div class="expanded-art-wrap"><img class="expanded-art" alt="capa do áudio"></div><div class="expanded-info"><h2></h2><p></p></div><div class="expanded-progress"><span class="expanded-current">0:00</span><div class="expanded-track"><i></i></div><span class="expanded-total">0:00</span></div><div class="expanded-volume"><div class="expanded-volume-head"><span>volume do áudio</span><output class="expanded-volume-value">80%</output></div><input class="expanded-volume-slider" type="range" min="0" max="2" step="0.01" value="0.8" aria-label="volume do áudio"></div><div class="expanded-controls"><button data-player="prev" aria-label="anterior">◀◀</button><button data-player="toggle" class="expanded-toggle" aria-label="pausar">Ⅱ</button><button data-player="next" aria-label="próximo">▶▶</button></div><section class="expanded-queue"><div class="expanded-queue-head"><strong>fila</strong><button type="button" data-player="clear-queue">limpar fila</button></div><div class="expanded-queue-list" aria-live="polite"></div></section></div>';
        document.body.appendChild(panel);
        panel.querySelector('.expanded-close').addEventListener('click', () => panel.classList.remove('open'));
        const expandedVolume = panel.querySelector('.expanded-volume-slider');
        const expandedVolumeValue = panel.querySelector('.expanded-volume-value');
        expandedVolume.value = String(player.userVolume);
        expandedVolumeValue.textContent = Math.round(player.userVolume * 100) + '%';
        expandedVolume.addEventListener('input', function () {
          player.setVolume(Number(expandedVolume.value));
        });
        panel.addEventListener('click', event => {
          const actionButton = event.target.closest('[data-player]');
          const action = actionButton?.dataset.player;
          const queueIndex = Number(event.target.closest('[data-queue-index]')?.dataset.queueIndex);
          if (action === 'prev') player.prev();
          if (action === 'next') player.next();
          if (action === 'toggle') player.toggle();
          if (action === 'clear-queue') player.clearUpcoming();
          if (action === 'remove-queue') player.removeFromQueue(queueIndex);
          if (action === 'toggle-loop') {
            const track = player.queue[queueIndex];
            player.setTrackLoop(queueIndex, !(track && track.loop));
          }
          if (action === 'queue-up') player.moveQueueItem(queueIndex, queueIndex - 1);
          if (action === 'queue-down') player.moveQueueItem(queueIndex, queueIndex + 1);
        });
      }
      panel.querySelector('.expanded-art').src = track.cover || '';
      panel.querySelector('.expanded-info h2').textContent = track.title || '';
      panel.querySelector('.expanded-info p').textContent = track.artist || 'sleep my angel';
      const expandedVolume = panel.querySelector('.expanded-volume-slider');
      const expandedVolumeValue = panel.querySelector('.expanded-volume-value');
      if (expandedVolume) expandedVolume.value = String(player.userVolume);
      if (expandedVolumeValue) expandedVolumeValue.textContent = Math.round(player.userVolume * 100) + '%';
      const image = panel.querySelector('.expanded-art');
      image.onload = function () {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, 1, 1);
          const pixel = context.getImageData(0, 0, 1, 1).data;
          panel.style.setProperty('--player-tint', 'rgb(' + pixel[0] + ' ' + pixel[1] + ' ' + pixel[2] + ')');
        } catch (error) { panel.style.setProperty('--player-tint', '#dce8ed'); }
      };
      panel.classList.add('has-track');
      const left = document.querySelector('.player-left');
      if (left && !left.dataset.expandedBound) {
        left.dataset.expandedBound = '1';
        left.addEventListener('click', () => panel.classList.add('open'));
      }
    }

    function handleTime(detail) {
      const expanded = document.getElementById('expanded-player');
      if (expanded) {
        const current = expanded.querySelector('.expanded-current');
        const total = expanded.querySelector('.expanded-total');
        const fill = expanded.querySelector('.expanded-track i');
        if (current) current.textContent = SMA.formatTime(detail.currentTime);
        if (total) total.textContent = detail.synth ? '∞' : SMA.formatTime(Number.isFinite(detail.duration) ? detail.duration : 0);
        if (fill) fill.style.width = detail.synth ? '100%' : (detail.duration > 0 ? Math.min(100, detail.currentTime / detail.duration * 100) : 0) + '%';
      }
      if (!progressFill || !currentLabel || !totalLabel) return;
      if (detail.synth) {
        progressBar?.classList.add('is-ambient');
        progressFill.style.width = '100%';
        currentLabel.textContent = SMA.formatTime(detail.currentTime);
        totalLabel.textContent = '∞';
        return;
      }
      progressBar?.classList.remove('is-ambient');
      const duration = Number.isFinite(detail.duration) ? detail.duration : 0;
      const ratio = duration > 0 ? Math.min(1, detail.currentTime / duration) : 0;
      progressFill.style.width = ratio * 100 + '%';
      currentLabel.textContent = SMA.formatTime(detail.currentTime);
      totalLabel.textContent = SMA.formatTime(duration);
    }

    function renderExpandedQueue(detail) {
      const panel = document.querySelector('.expanded-queue-list');
      if (!panel) return;
      panel.textContent = '';
      const queue = detail && Array.isArray(detail.queue) ? detail.queue : player.queue;
      const currentIndex = detail && Number.isInteger(detail.index) ? detail.index : player.index;
      const upcoming = queue.slice(currentIndex + 1);
      if (!upcoming.length) {
        const empty = document.createElement('p');
        empty.className = 'expanded-queue-empty';
        empty.textContent = 'nenhum áudio na fila';
        panel.appendChild(empty);
        return;
      }
      upcoming.forEach(function (track, offset) {
        const queueIndex = currentIndex + 1 + offset;
        const row = document.createElement('div');
        row.className = 'expanded-queue-item' + (track.loop ? ' is-looping' : '');
        const title = document.createElement('span');
        title.className = 'queue-title';
        title.textContent = track.title;

        const loop = document.createElement('button');
        loop.type = 'button';
        loop.dataset.player = 'toggle-loop';
        loop.dataset.queueIndex = String(queueIndex);
        loop.textContent = '⟳';
        loop.title = 'repetir só este áudio';
        loop.classList.toggle('is-active', Boolean(track.loop));
        loop.setAttribute('aria-pressed', track.loop ? 'true' : 'false');
        loop.setAttribute('aria-label', (track.loop ? 'parar de repetir ' : 'repetir ') + track.title);

        const up = document.createElement('button');
        up.type = 'button';
        up.dataset.player = 'queue-up';
        up.dataset.queueIndex = String(queueIndex);
        up.textContent = '↑';
        up.title = 'mover para cima';
        up.disabled = offset === 0;
        up.setAttribute('aria-label', 'mover ' + track.title + ' para cima');

        const down = document.createElement('button');
        down.type = 'button';
        down.dataset.player = 'queue-down';
        down.dataset.queueIndex = String(queueIndex);
        down.textContent = '↓';
        down.title = 'mover para baixo';
        down.disabled = offset === upcoming.length - 1;
        down.setAttribute('aria-label', 'mover ' + track.title + ' para baixo');

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.dataset.player = 'remove-queue';
        remove.dataset.queueIndex = String(queueIndex);
        remove.textContent = '×';
        remove.setAttribute('aria-label', 'remover ' + track.title + ' da fila');

        row.appendChild(title);
        row.appendChild(loop);
        row.appendChild(up);
        row.appendChild(down);
        row.appendChild(remove);
        panel.appendChild(row);
      });
    }

    document.addEventListener('player:track', function (event) {
      handleTrack(event.detail);
      renderExpandedQueue();
    });
    document.addEventListener('player:queue', function (event) {
      renderExpandedQueue(event.detail);
    });
    document.addEventListener('player:queue-ended', function () {
      bottomPlayer?.classList.add('is-empty');
      if (nowTitle) nowTitle.textContent = '';
      if (nowArtist) nowArtist.textContent = '';
      if (nowCover) nowCover.src = 'assets/readme-photos/tumblr_db6ab36987b578f88c6ed96f4578a05c_fcb8ffe3_400.png';
      const panel = document.getElementById('expanded-player');
      if (panel) panel.classList.remove('has-track');
      resetProgress();
    });
    document.addEventListener('player:state', function (event) {
      const playing = Boolean(event.detail.playing);
      paintPlayButton(playing);
      const expandedToggle = document.querySelector('.expanded-toggle');
      if (expandedToggle) expandedToggle.textContent = playing ? 'Ⅱ' : '▶';
      library.markPlaying(playing ? player.current() : null);
    });
    document.addEventListener('player:time', function (event) {
      handleTime(event.detail);
    });
    let fallbackNoticeAt = 0;
    document.addEventListener('player:fallback', function () {
      library.markPlaying(player.current());
      if (Date.now() - fallbackNoticeAt < 12000) return;
      fallbackNoticeAt = Date.now();
      SMA.toast('essa faixa não veio no app ‧ tocando um som gerado parecido');
    });
    document.addEventListener('player:error', function (event) {
      library.markPlaying(null);
      SMA.toast(event.detail.message || 'algo saiu do tom');
    });
    document.addEventListener('player:mode', function (event) {
      shuffleButton?.classList.toggle('active', Boolean(event.detail.shuffle));
      loopButton?.classList.toggle('active', Boolean(event.detail.loop));
    });
    document.addEventListener('player:volume', function (event) {
      if (volumeSlider && document.activeElement !== volumeSlider) {
        volumeSlider.value = String(event.detail.volume);
      }
      const expandedVolume = document.querySelector('.expanded-volume-slider');
      const expandedVolumeValue = document.querySelector('.expanded-volume-value');
      if (expandedVolume && document.activeElement !== expandedVolume) expandedVolume.value = String(event.detail.volume);
      if (expandedVolumeValue) expandedVolumeValue.textContent = Math.round(event.detail.volume * 100) + '%';
    });

    playButton?.addEventListener('click', function () {
      if (player.queue.length === 0 && library.tracks.length > 0) {
        library.playTrack(library.tracks[0]);
        return;
      }
      player.toggle();
    });

    SMA.select('#btn-prev')?.addEventListener('click', function () {
      player.prev();
    });
    SMA.select('#btn-next')?.addEventListener('click', function () {
      player.next();
    });
    shuffleButton?.addEventListener('click', function () {
      player.setShuffle(!player.shuffle);
    });
    loopButton?.addEventListener('click', function () {
      player.setLoop(!player.loop);
    });

    let dragging = false;
    function seekAt(event) {
      if (!progressBar || player.isSynth) return;
      const rect = progressBar.getBoundingClientRect();
      if (!rect.width) return;
      player.seek((event.clientX - rect.left) / rect.width);
    }
    progressBar?.addEventListener('pointerdown', function (event) {
      if (player.isSynth) {
        SMA.toast('esse som é contínuo, não tem linha do tempo');
        return;
      }
      dragging = true;
      progressBar.setPointerCapture(event.pointerId);
      seekAt(event);
    });
    progressBar?.addEventListener('pointermove', function (event) {
      if (dragging) seekAt(event);
    });
    progressBar?.addEventListener('pointerup', function (event) {
      dragging = false;
      if (progressBar.hasPointerCapture(event.pointerId)) {
        progressBar.releasePointerCapture(event.pointerId);
      }
    });
    progressBar?.addEventListener('pointercancel', function () {
      dragging = false;
    });
    progressBar?.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.stopPropagation();
      if (player.isSynth) return;
      const duration = player.audio.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 10 : -10;
      player.seek((player.audio.currentTime + step) / duration);
    });

    if (volumeSlider) {
      volumeSlider.value = String(player.userVolume);
      volumeSlider.addEventListener('input', function () {
        player.setVolume(Number(volumeSlider.value));
      });
    }

    paintPlayButton(false);
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (SMA.platform() !== 'web') return;
    if (location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  async function boot() {
    setPlatform();
    initWindowControls();
    initDate();
    initTheme();
    initTabs();
    try {
      if (SMA.PersonalPlanner) SMA.PersonalPlanner.init();
    } catch (error) {
      console.error('não foi possível iniciar Calendar:', error);
      const root = document.getElementById('planner-root');
      if (root) root.innerHTML = '<div class="planner-error"><strong>não consegui abrir Calendar</strong><p>feche e abra a página novamente. se continuar, me avise.</p></div>';
    }
    initProfileFields();
    initAvatar();
    initModals();
    if (SMA.Reminders) SMA.Reminders.init();

    const player = new SMA.Player();
    const library = new SMA.Library(player);
    await library.init();
    const timer = new SMA.SleepTimer(player);
    timer.init();

    await SMA.Affirmations.init();
    SMA.Recipes.init();
    bindPlayer(player, library);
    initKeyboard(player);
    initServiceWorker();

    if (SMA.Updater) {
      try {
        const updater = SMA.Updater.init();
        if (updater && typeof updater.catch === 'function') updater.catch(function () {});
      } catch (error) {
      }
    }

    SMA.App = {
      player: player,
      library: library,
      timer: timer
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
