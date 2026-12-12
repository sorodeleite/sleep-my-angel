(function () {
  const SMA = window.SMA;

  const COVERS = [
    'assets/readme-photos/tumblr_095bd1f9adbbfc70eabb0168b575af87_0802485b_1280.jpg',
    'assets/readme-photos/tumblr_3627acec240809122de5d5afa6912f5b_16b02d5f_1280.webp',
    'assets/readme-photos/tumblr_91662fd1300010d18e42efd98b8460b6_324119a2_1280.jpg',
    'assets/readme-photos/tumblr_bd8e9efc0a9c6fd799342197e304508b_3adc1fa5_1280.jpg',
    'assets/readme-photos/tumblr_db6ab36987b578f88c6ed96f4578a05c_fcb8ffe3_400.png'
  ];

  const CARD_THUMB_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10" r="1.5"></circle><path d="m21 15-5-5L5 19"></path></svg>';

  const DEMO_TRACKS = [
    {
      id: 'meditacao-demo-apenas-seja',
      title: 'Adyashanti - Apenas Seja',
      category: 'meditacao',
      type: 'pink'
    },
    {
      id: 'meditacao-demo-relaxe',
      title: 'Thich Nhat Hanh - Relaxe seu Corpo',
      category: 'meditacao',
      type: 'theta'
    },
    {
      id: 'ondas-demo-theta',
      title: 'Theta Wave - frequência pura',
      category: 'ondas',
      type: 'theta'
    },
    {
      id: 'ondas-demo-pink',
      title: 'Pink Noise - tela preta',
      category: 'ondas',
      type: 'pink'
    },
    {
      id: 'ondas-demo-marrom',
      title: 'Brown Noise - sono profundo',
      category: 'ondas',
      type: 'brown'
    }
  ];

  const AUDIO_FILES = /\.(m4a|mp3|wav|ogg|flac|opus|aac)$/i;
  const CATEGORY_LABELS = {
    meditacao: 'meditação',
    ondas: 'ondas & frequências',
    custom: 'importado',
    playlists: 'playlist'
  };
  const CATEGORY_COVERS = {
    meditacao: 'assets/images/default_meditacao.jpg'
  };
  const OVERRIDES_KEY = 'sma_track_overrides';
  const AVULSAS_KEY = 'sma_avulsas_track_ids';
  const PLAYLIST_ORDER_KEY = 'sma_playlist_order';
  const CORVO_SECO = {
    id: 'corvo-seco',
    name: 'corvo seco',
    color: '#e6e1d8'
  };

  function imageFromFile(file) {
    return new Promise(function (resolve) {
      const url = URL.createObjectURL(file);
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

  async function prepareCoverMedia(file) {
    if (!file) return null;
    const type = String(file.type || '');
    const original = { blob: file, type: type || 'image/jpeg', name: file.name || 'capa' };
    if (type.indexOf('image/') !== 0 || type === 'image/gif' || type === 'image/svg+xml') return original;
    let source = null;
    try {
      source = await createImageBitmap(file);
    } catch (error) {
      source = await imageFromFile(file);
    }
    if (!source) return original;
    const width0 = source.width || source.naturalWidth || 0;
    const height0 = source.height || source.naturalHeight || 0;
    if (!width0 || !height0) {
      if (typeof source.close === 'function') source.close();
      return original;
    }
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(width0, height0));
    if (scale === 1 && file.size < 900 * 1024) {
      if (typeof source.close === 'function') source.close();
      return original;
    }
    const width = Math.max(1, Math.round(width0 * scale));
    const height = Math.max(1, Math.round(height0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      if (typeof source.close === 'function') source.close();
      return original;
    }
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    if (typeof source.close === 'function') source.close();
    const blob = await new Promise(function (resolve) {
      canvas.toBlob(resolve, 'image/jpeg', 0.9);
    });
    if (!blob || !blob.size) return original;
    const baseName = String(file.name || 'capa').replace(/\.[^.]+$/, '') || 'capa';
    return { blob: blob, type: 'image/jpeg', name: baseName + '.jpg' };
  }

  class Library {
    constructor(player) {
      this.player = player;
      this.tracks = [];
      this.playlists = [];
      this.avulsas = SMA.readJSON(AVULSAS_KEY, []);
      if (!Array.isArray(this.avulsas)) this.avulsas = [];
      this.playlistOrder = SMA.readJSON(PLAYLIST_ORDER_KEY, []);
      if (!Array.isArray(this.playlistOrder)) this.playlistOrder = [];
      this.reordering = false;
      this.filter = 'all';
      this.search = '';
      this.activePlaylistId = null;
      this.selectedColor = '#e2ece0';
      this.playlistCoverDraft = null;
      this.playlistCoverUrl = '';
      this.editingPlaylistId = null;
      this.grid = SMA.select('#music-grid');
      this.countLabel = SMA.select('#track-count-label');
      this.searchInput = SMA.select('#library-search');
      this.fileInput = SMA.select('#mobile-audio-input');
      this.context = SMA.select('#library-context');
      this.contextName = SMA.select('#library-context-name');
      this.contextCount = SMA.select('#library-context-count');
      this.playlistModal = SMA.select('#modal-playlist');
      this.youtubeImportBusy = false;
      this.playlistName = SMA.select('#playlist-name-input');
      this.playlistTracks = SMA.select('#playlist-track-list');
      this.playlistHint = SMA.select('#playlist-selection-hint');
      this.overrides = SMA.readJSON(OVERRIDES_KEY, {});
      if (!this.overrides || typeof this.overrides !== 'object' || Array.isArray(this.overrides)) {
        this.overrides = {};
      }
      this.trackModal = SMA.select('#modal-track');
      this.editingTrack = null;
      this.coverDraft = null;
      this.coverPreviewUrl = '';
      this.pendingAudioId = '';
      this.pendingAudioName = '';
    }

    async init() {
      this.playlists = this.normalizePlaylists(SMA.readJSON('custom_playlists', []));
      for (const playlist of this.playlists) {
        if (!playlist.coverMediaId) continue;
        const record = await SMA.audioStore.get(playlist.coverMediaId);
        if (record && record.blob) playlist.cover = SMA.audioStore.url(playlist.coverMediaId, record.blob);
      }
      this.bind();
      await this.loadTracks();
      await this.loadImports();
      await this.loadPlaylistOfflineAudio();
      await this.applyOverrides();
      this.ensureCorvoSeco();
      this.prunePlaylistOrder();
      this.render();
    }

    prunePlaylistOrder() {
      const ids = new Set(this.playlists.map(function (playlist) { return playlist.id; }));
      const previousLength = this.playlistOrder.length;
      this.playlistOrder = this.playlistOrder.filter(function (id) { return ids.has(String(id)); }).map(String);
      if (this.playlistOrder.length !== previousLength) this.persistPlaylistOrder();
    }

    orderedPlaylists() {
      const rank = new Map();
      this.playlistOrder.forEach(function (id, index) { rank.set(String(id), index); });
      return this.playlists.slice().sort(function (a, b) {
        const rankA = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
        const rankB = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
        return rankA - rankB;
      });
    }

    persistPlaylistOrder() {
      if (!SMA.writeJSON(PLAYLIST_ORDER_KEY, this.playlistOrder)) {
        SMA.toast('não consegui guardar a ordem das playlists');
      }
    }

    movePlaylist(playlistId, delta) {
      const list = this.orderedPlaylists();
      const index = list.findIndex(function (playlist) { return playlist.id === playlistId; });
      if (index < 0) return;
      const target = index + delta;
      if (target < 0 || target >= list.length) return;
      const moved = list.splice(index, 1)[0];
      list.splice(target, 0, moved);
      this.playlistOrder = list.map(function (playlist) { return playlist.id; });
      this.persistPlaylistOrder();
      this.render();
    }

    ensureCorvoSeco() {
      if (SMA.readText('corvo_seco_hidden', '') === '1') return;
      const meditationIds = this.tracks
        .filter(function (track) { return track.category === 'meditacao'; })
        .map(function (track) { return track.id; });
      let playlist = this.playlists.find(function (item) {
        return item.id === CORVO_SECO.id || String(item.name || '').toLowerCase() === CORVO_SECO.name;
      });
      if (!playlist) {
        playlist = {
          id: CORVO_SECO.id,
          name: CORVO_SECO.name,
          color: CORVO_SECO.color,
          trackIds: meditationIds,
          builtin: true
        };
        this.playlists.unshift(playlist);
      } else {
        playlist.id = CORVO_SECO.id;
        playlist.builtin = true;
        playlist.name = playlist.name || CORVO_SECO.name;
        playlist.color = playlist.color || CORVO_SECO.color;
        // Preserve the user's existing Corvo Seco selection. New tracks are
        // intentionally not added automatically; they can be chosen for Avulsas.
      }
      this.persistPlaylists();
    }

    normalizePlaylists(value) {
      if (!Array.isArray(value)) return [];
      return value
        .filter(function (playlist) {
          return playlist && typeof playlist.name === 'string';
        })
        .map(function (playlist) {
          return {
            id: String(playlist.id || Date.now() + Math.random()),
            name: playlist.name.slice(0, 60),
            color: playlist.color || '#e2ece0',
            coverMediaId: String(playlist.coverMediaId || ''),
            cover: '',
            trackIds: Array.isArray(playlist.trackIds) ? playlist.trackIds.map(String) : [],
            youtubePlaylistId: String(playlist.youtubePlaylistId || ''),
            youtubeItems: Array.isArray(playlist.youtubeItems) ? playlist.youtubeItems.filter((item) => item && item.videoId).map((item) => ({ title: String(item.title || 'vídeo'), videoId: String(item.videoId), author: String(item.author || ''), offlineAudioId: String(item.offlineAudioId || ''), fileName: String(item.fileName || ''), coverMediaId: String(item.coverMediaId || ''), fileUrl: '', coverUrl: '' })) : []
          };
        });
    }

    async loadTracks() {
      let tracks = [];
      const platform = SMA.platform();
      if (platform === 'desktop' && window.api) {
        try {
          tracks = await window.api.getAudios();
        } catch (error) {
          tracks = [];
        }
      } else if (platform === 'web') {
        tracks = await this.fetchSiteTracks();
      }
      if ((!tracks || tracks.length === 0) && platform !== 'web') {
        tracks = await this.fetchManifestTracks();
      }
      if (!tracks || tracks.length === 0) {
        tracks = await this.fetchManifestTracks();
      }
      if (!tracks || tracks.length === 0) {
        tracks = DEMO_TRACKS.slice();
      }
      this.tracks = tracks
        .filter(function (track) { return track.category !== 'chuva'; })
        .map((track, index) => this.decorate(track, index));
    }

    async fetchSiteTracks() {
      try {
        const response = await fetch('api/tracks', { cache: 'no-store' });
        if (!response.ok) return [];
        const data = await response.json();
        return Array.isArray(data) ? data : [];
      } catch (error) {
        return [];
      }
    }

    async fetchManifestTracks() {
      try {
        const response = await fetch('assets/audio-manifest.json', { cache: 'no-store' });
        if (!response.ok) return [];
        const data = await response.json();
        return data && Array.isArray(data.tracks) ? data.tracks : [];
      } catch (error) {
        return [];
      }
    }

    async loadPlaylistOfflineAudio() {
      for (const playlist of this.playlists) {
        for (const item of playlist.youtubeItems || []) {
          if (item.offlineAudioId) {
            const record = await SMA.audioStore.get(item.offlineAudioId);
            if (record && record.blob && record.kind !== 'cover') {
              item.fileUrl = SMA.audioStore.url(item.offlineAudioId, record.blob);
              item.fileName = record.name || '';
            } else {
              item.offlineAudioId = '';
            }
          }
          if (item.coverMediaId) {
            const coverRecord = await SMA.audioStore.get(item.coverMediaId);
            if (coverRecord && coverRecord.blob && coverRecord.kind === 'cover') {
              item.coverUrl = SMA.audioStore.url(item.coverMediaId, coverRecord.blob);
            } else {
              item.coverMediaId = '';
            }
          }
        }
      }
    }

    async loadImports() {
      const records = await SMA.audioStore.all();
      if (!records.length) return;
      const existing = new Set(this.tracks.map((track) => track.id));
      records.forEach((record) => {
        if (!record.blob || record.kind === 'cover' || existing.has(record.id)) return;
        this.tracks.push(this.decorate({
          id: record.id,
          title: this.cleanTitle(record.name || 'áudio importado'),
          category: 'custom',
          fileName: record.name || '',
          imported: true,
          fileUrl: SMA.audioStore.url(record.id, record.blob)
        }, this.tracks.length));
      });
    }

    decorate(track, coverIndex) {
      const id = String(track.id || 'track-' + SMA.hash((track.title || '') + (track.fileUrl || '')));
      const category = track.category || 'custom';
      const cover = track.cover || this.defaultCover(category, id, coverIndex);
      const parsed = SMA.splitTrackName
        ? SMA.splitTrackName(track.fileName || track.title || '', category)
        : { title: track.title || '', artist: '' };
      const resolvedTitle = track.title || parsed.title || 'áudio sem nome';
      const resolvedArtist = track.artist != null && track.artist !== ''
        ? track.artist
        : (parsed.artist || '');
      const resolvedFileUrl = track.fileUrl || '';
      return {
        id: id,
        baseId: track.baseId || id,
        title: resolvedTitle,
        originalTitle: track.originalTitle || resolvedTitle,
        artist: resolvedArtist,
        originalArtist: track.originalArtist != null ? track.originalArtist : resolvedArtist,
        category: category,
        fileName: track.fileName || '',
        originalFileName: track.originalFileName || track.fileName || '',
        fileUrl: resolvedFileUrl,
        originalFileUrl: track.originalFileUrl || resolvedFileUrl,
        type: track.type || 'pink',
        synth: Boolean(track.synth),
        originalSynth: Boolean(track.synth),
        cover: cover,
        coverMediaType: track.coverMediaType || '',
        coverMediaId: track.coverMediaId || '',
        originalCover: track.originalCover || cover,
        usingDefaultCover: track.usingDefaultCover != null
          ? Boolean(track.usingDefaultCover)
          : (!track.cover && Boolean(CATEGORY_COVERS[category])),
        imported: Boolean(track.imported)
      };
    }

    defaultCover(category, id, coverIndex) {
      if (CATEGORY_COVERS[category]) return CATEGORY_COVERS[category];
      if (category === 'custom') {
        return Number.isInteger(coverIndex) ? COVERS[coverIndex % COVERS.length] : this.coverFor(id);
      }
      return Number.isInteger(coverIndex) ? COVERS[coverIndex % COVERS.length] : this.coverFor(id);
    }

    coverFor(key) {
      return COVERS[SMA.hash(key) % COVERS.length];
    }

    async applyOverrides() {
      const ids = Object.keys(this.overrides);
      for (const id of ids) {
        const track = this.tracks.find(function (item) { return item.id === id; });
        if (!track) continue;
        const override = this.overrides[id] || {};
        if (override.title) track.title = override.title;
        if (override.artist !== undefined) {
          track.artist = override.artist || '';
        }
        if (override.coverMediaId) {
          const mediaRecord = await SMA.audioStore.get(override.coverMediaId);
          if (mediaRecord && mediaRecord.blob && mediaRecord.kind === 'cover') {
            track.cover = SMA.audioStore.url(override.coverMediaId, mediaRecord.blob);
            track.coverMediaType = mediaRecord.type || override.coverMediaType || '';
            track.coverMediaId = override.coverMediaId;
          }
          track.usingDefaultCover = false;
        } else if (override.cover) {
          track.cover = override.cover;
          track.usingDefaultCover = false;
        }
        if (override.fileId) {
          const record = await SMA.audioStore.get(override.fileId);
          if (record && record.blob) {
            track.fileUrl = SMA.audioStore.url(override.fileId, record.blob);
            track.fileName = record.name || track.fileName;
            track.replaced = true;
            track.synth = false;
            track.failedUrl = '';
          }
        }
      }
    }

    persistOverrides() {
      if (!SMA.writeJSON(OVERRIDES_KEY, this.overrides)) {
        SMA.toast('não consegui guardar as personalizações (memória cheia)');
      }
    }

    cleanTitle(fileName) {
      return String(fileName)
        .replace(AUDIO_FILES, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    bind() {
      const self = this;

      if (this.searchInput) {
        this.searchInput.addEventListener('input', SMA.debounce(function () {
          self.search = self.searchInput.value.trim().toLowerCase();
          self.render();
        }, 120));
      }

      SMA.selectAll('.filter-pill').forEach(function (pill) {
        pill.addEventListener('click', function () {
          SMA.selectAll('.filter-pill').forEach(function (item) {
            item.classList.remove('active');
          });
          pill.classList.add('active');
          self.filter = pill.dataset.filter || 'all';
          self.activePlaylistId = null;
          self.render();
        });
      });

      SMA.select('#btn-add-playlist')?.addEventListener('click', function () {
        self.openPlaylistAddMenu();
      });

      SMA.select('#btn-reorder-library')?.addEventListener('click', function () {
        self.reordering = !self.reordering;
        if (self.reordering) {
          self.activePlaylistId = null;
          self.filter = 'playlists';
          SMA.selectAll('.filter-pill').forEach(function (pill) {
            pill.classList.toggle('active', pill.dataset.filter === 'playlists');
          });
        }
        self.render();
        SMA.toast(self.reordering ? 'use as setinhas pra ordenar suas playlists' : 'ordem salva ♡');
      });

      SMA.select('#modal-cancel-playlist')?.addEventListener('click', function () {
        self.playlistModal.classList.remove('open');
      });

      SMA.select('#modal-save-playlist')?.addEventListener('click', function () {
        self.savePlaylist();
      });

      this.playlistCoverEditInput = SMA.select('#playlist-cover-edit-input');
      this.playlistCoverEditInput?.addEventListener('change', async function (event) {
        const file = event.target.files && event.target.files[0];
        const playlistId = event.target.dataset.playlistId;
        event.target.value = '';
        const playlist = self.playlists.find(function (item) { return item.id === playlistId; });
        if (!file || !playlist || !file.type.startsWith('image/')) return;
        if (file.size > 15 * 1024 * 1024) {
          SMA.toast('a capa precisa ter até 15 MB');
          return;
        }
        let coverId = '';
        try {
          const previousId = playlist.coverMediaId;
          const prepared = await prepareCoverMedia(file);
          coverId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
          playlist.coverMediaId = coverId;
          playlist.cover = SMA.audioStore.url(coverId, prepared.blob);
          this.persistPlaylists();
          if (previousId) await SMA.audioStore.remove(previousId).catch(function () {});
          this.render();
          SMA.toast('capa da playlist atualizada ♡');
        } catch (error) {
          if (coverId) await SMA.audioStore.remove(coverId).catch(function () {});
          SMA.toast('não consegui atualizar essa capa');
        }
      }.bind(this));

      this.playlistCoverInput = SMA.select('#playlist-cover-input');
      this.playlistCoverInput?.addEventListener('change', function (event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file || !file.type.startsWith('image/')) return;
        if (file.size > 15 * 1024 * 1024) {
          SMA.toast('a capa precisa ter até 15 MB');
          return;
        }
        if (self.playlistCoverUrl) URL.revokeObjectURL(self.playlistCoverUrl);
        self.playlistCoverDraft = file;
        self.playlistCoverUrl = URL.createObjectURL(file);
        const preview = SMA.select('#playlist-cover-preview');
        if (preview) {
          preview.textContent = '';
          const image = document.createElement('img');
          image.src = self.playlistCoverUrl;
          image.alt = 'prévia da capa da playlist';
          preview.appendChild(image);
        }
      });

      SMA.select('#btn-playlist-cover')?.addEventListener('click', function () {
        self.playlistCoverInput?.click();
      });

      SMA.selectAll('.color-option').forEach(function (option) {
        option.addEventListener('click', function () {
          SMA.selectAll('.color-option').forEach(function (item) {
            item.classList.remove('selected');
          });
          option.classList.add('selected');
          self.selectedColor = option.dataset.color || '#e2ece0';
        });
      });

      SMA.select('#btn-open-folder')?.addEventListener('click', function () {
        self.import();
      });

      this.fileInput?.addEventListener('change', function (event) {
        self.importFiles(Array.from(event.target.files || []));
        event.target.value = '';
      });

      SMA.select('#btn-close-playlist')?.addEventListener('click', function () {
        self.closePlaylist();
      });

      SMA.select('#btn-play-playlist')?.addEventListener('click', function () {
        self.playActivePlaylist();
      });

      SMA.select('#modal-cancel-track')?.addEventListener('click', function () {
        self.closeTrackEditor();
      });

      SMA.select('#modal-save-track')?.addEventListener('click', function () {
        self.saveTrackEditor();
      });

      SMA.select('#btn-track-cover')?.addEventListener('click', function () {
        self.coverInput?.click();
      });

      SMA.select('#btn-track-video-cover')?.addEventListener('click', function () {
        self.videoCoverInput?.click();
      });

      SMA.select('#btn-track-replace')?.addEventListener('click', function () {
        self.audioReplaceInput?.click();
      });

      this.coverInput = SMA.select('#track-cover-input');
      this.videoCoverInput = SMA.select('#track-video-cover-input');
      this.coverInput?.addEventListener('change', function (event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (file) self.selectCoverMedia(file, 'image');
      });
      this.videoCoverInput?.addEventListener('change', function (event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (file) self.selectCoverMedia(file, 'video');
      });

      this.audioReplaceInput = SMA.select('#track-audio-input');
      this.audioReplaceInput?.addEventListener('change', async function (event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        let id;
        try {
          id = await SMA.audioStore.put(file);
        } catch (error) {
          SMA.toast('não consegui guardar esse áudio. confira o espaço disponível e tente novamente.', 'error');
          return;
        }
        if (!id) {
          SMA.toast('não consegui guardar esse áudio', 'error');
          return;
        }
        self.pendingAudioId = id;
        self.pendingAudioName = file.name;
        const label = SMA.select('#track-file-label');
        if (label) label.textContent = file.name;
      });

      SMA.select('#btn-track-reset')?.addEventListener('click', function () {
        self.resetTrackOverrides();
      });

      if (this.grid) {
        this.grid.addEventListener('dragover', function (event) {
          event.preventDefault();
          self.grid.classList.add('is-dragging');
        });
        this.grid.addEventListener('dragleave', function () {
          self.grid.classList.remove('is-dragging');
        });
        this.grid.addEventListener('drop', function (event) {
          event.preventDefault();
          self.grid.classList.remove('is-dragging');
          const files = Array.from(event.dataTransfer?.files || []);
          if (files.length) self.importFiles(files);
        });
      }
    }


    openPlaylistAddMenu() {
      if (document.getElementById('playlist-add-menu')) return;
      const overlay = document.createElement('div');
      overlay.id = 'playlist-add-menu';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(35,25,30,.42);backdrop-filter:blur(4px);';
      const panel = document.createElement('section');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', 'Adicionar à biblioteca');
      panel.style.cssText = 'width:min(100%,360px);padding:20px;border-radius:20px;background:var(--card-bg,#fff);color:var(--text-color,#3f3540);box-shadow:0 18px 60px rgba(0,0,0,.2);';
      const heading = document.createElement('h2');
      heading.textContent = 'Adicionar à biblioteca';
      heading.style.cssText = 'margin:0 0 14px;font-size:18px;';
      const create = document.createElement('button');
      create.type = 'button';
      create.className = 'btn-secondary';
      create.textContent = '＋ Criar playlist';
      create.style.cssText = 'display:block;width:100%;margin-bottom:9px;text-align:left;padding:13px 15px;';
      const youtube = document.createElement('button');
      youtube.type = 'button';
      youtube.className = 'btn-secondary';
      youtube.textContent = '▶ Importar playlist do YouTube';
      youtube.style.cssText = 'display:block;width:100%;text-align:left;padding:13px 15px;';
      const close = () => overlay.remove();
      create.addEventListener('click', () => { close(); this.openPlaylistModal(); });
      youtube.addEventListener('click', () => { close(); this.importYouTubePlaylist(); });
      overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
      panel.append(heading, create, youtube);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
    }

    async importYouTubePlaylist() {
      if (this.youtubeImportBusy || document.getElementById('youtube-playlist-import-dialog')) return;
      const overlay = document.createElement('div');
      overlay.id = 'youtube-playlist-import-dialog';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(35,25,30,.48);backdrop-filter:blur(5px);';
      const panel = document.createElement('section');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'youtube-import-title');
      panel.style.cssText = 'width:min(100%,440px);padding:25px;border-radius:22px;background:var(--card-bg,#fff);color:var(--text-color,#3f3540);box-shadow:0 18px 60px rgba(0,0,0,.22);';
      const heading = document.createElement('h2');
      heading.id = 'youtube-import-title';
      heading.textContent = 'Importar playlist do YouTube';
      heading.style.cssText = 'margin:0 0 8px;font-size:20px;';
      const help = document.createElement('p');
      help.textContent = 'Copie o link da playlist no YouTube e cole aqui embaixo.';
      help.style.cssText = 'margin:0 0 18px;line-height:1.5;opacity:.78;font-size:14px;';
      const label = document.createElement('label');
      label.textContent = 'Link da playlist';
      label.style.cssText = 'display:block;font-size:13px;font-weight:600;margin-bottom:7px;';
      const input = document.createElement('input');
      input.type = 'url';
      input.id = 'youtube-playlist-url-input';
      input.placeholder = 'https://www.youtube.com/playlist?list=...';
      input.autocomplete = 'url';
      input.inputMode = 'url';
      input.style.cssText = 'box-sizing:border-box;width:100%;min-height:48px;padding:12px 14px;border:1px solid var(--border-color,#e7dce2);border-radius:12px;background:var(--input-bg,#fff);color:inherit;font:inherit;font-size:14px;';
      label.appendChild(input);
      const hint = document.createElement('p');
      hint.textContent = 'A playlist precisa ser pública. Os vídeos serão listados no app e abertos no YouTube.';
      hint.style.cssText = 'margin:9px 0 20px;font-size:12px;line-height:1.45;opacity:.68;';
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Cancelar';
      cancel.className = 'btn-secondary';
      const submit = document.createElement('button');
      submit.type = 'button';
      submit.textContent = 'Importar playlist';
      submit.className = 'btn-secondary';
      submit.style.cssText = 'font-weight:700;';
      actions.append(cancel, submit);
      panel.append(heading, help, label, hint, actions);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
      const close = () => overlay.remove();
      cancel.addEventListener('click', close);
      overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
      const onKey = (event) => { if (event.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
      document.addEventListener('keydown', onKey);
      input.addEventListener('keydown', (event) => { if (event.key === 'Enter') submit.click(); });
      input.focus();
      submit.addEventListener('click', async () => {
        const rawUrl = input.value.trim();
        if (!rawUrl) { input.focus(); SMA.toast('cole o link da playlist primeiro', 'error'); return; }
        let playlistId = '';
        try { playlistId = new URL(rawUrl).searchParams.get('list') || ''; }
        catch (error) { SMA.toast('esse link não parece válido', 'error'); return; }
        if (!/^[A-Za-z0-9_-]{10,}$/.test(playlistId)) { SMA.toast('não encontrei o código da playlist nesse link', 'error'); return; }
        close();
        document.removeEventListener('keydown', onKey);
        await this.fetchYouTubePlaylist(playlistId);
      });
    }

    async fetchYouTubePlaylist(playlistId) {
      if (this.youtubeImportBusy) return;
      this.youtubeImportBusy = true;
      SMA.toast('conectando diretamente ao YouTube…');
      let data = null;
      const nativeHttp = window.Capacitor?.Plugins?.CapacitorHttp || window.CapacitorHttp;

      const requestText = async (url) => {
        if (nativeHttp && typeof nativeHttp.get === 'function') {
          const response = await nativeHttp.get({ url, headers: { Accept: 'text/html,application/json' }, responseType: 'text', connectTimeout: 20000, readTimeout: 20000 });
          if (response.status < 200 || response.status >= 300) throw new Error('HTTP ' + response.status);
          return typeof response.data === 'string' ? response.data : String(response.data || '');
        }
        const response = await fetch(url, { headers: { Accept: 'text/html,application/json' }, cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.text();
      };

      const requestBrowse = async (url, payload) => {
        if (nativeHttp && typeof nativeHttp.post === 'function') {
          const response = await nativeHttp.post({
            url,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-YouTube-Client-Name': '1', 'X-YouTube-Client-Version': payload.context.client.clientVersion },
            data: payload,
            connectTimeout: 20000,
            readTimeout: 20000
          });
          if (response.status < 200 || response.status >= 300) throw new Error('YouTube HTTP ' + response.status);
          return typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
        }
        const response = await fetch(url, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-YouTube-Client-Name': '1', 'X-YouTube-Client-Version': payload.context.client.clientVersion },
          body: JSON.stringify(payload),
          cache: 'no-store'
        });
        if (!response.ok) throw new Error('YouTube HTTP ' + response.status);
        return response.json();
      };

      const parseAssignedJson = (source, marker) => {
        const markerIndex = source.indexOf(marker);
        if (markerIndex < 0) return null;
        const begin = source.indexOf('{', markerIndex + marker.length);
        if (begin < 0) return null;
        let depth = 0;
        let inString = false;
        let escaped = false;
        for (let i = begin; i < source.length; i += 1) {
          const ch = source[i];
          if (inString) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') inString = false;
            continue;
          }
          if (ch === '"') inString = true;
          else if (ch === '{') depth += 1;
          else if (ch === '}') {
            depth -= 1;
            if (depth === 0) {
              try { return JSON.parse(source.slice(begin, i + 1)); } catch (error) { return null; }
            }
          }
        }
        return null;
      };

      const textValue = (value) => {
        if (!value) return '';
        if (typeof value === 'string') return value;
        if (value.content) return String(value.content);
        if (value.simpleText) return String(value.simpleText);
        if (Array.isArray(value.runs)) return value.runs.map((run) => run.text || '').join('');
        return '';
      };

      const findFirst = (root, predicate) => {
        const stack = [root];
        const seen = new Set();
        while (stack.length) {
          const current = stack.pop();
          if (!current || typeof current !== 'object' || seen.has(current)) continue;
          seen.add(current);
          if (predicate(current)) return current;
          if (Array.isArray(current)) {
            for (let i = current.length - 1; i >= 0; i -= 1) stack.push(current[i]);
          } else {
            Object.keys(current).forEach((key) => stack.push(current[key]));
          }
        }
        return null;
      };

      const videoFromRenderer = (item) => {
        const legacy = item && item.playlistVideoRenderer;
        if (legacy) {
          return {
            videoId: String(legacy.videoId || ''),
            title: textValue(legacy.title) || 'vídeo sem título',
            author: textValue(legacy.shortBylineText) || ''
          };
        }
        const lockup = item && item.lockupViewModel;
        if (lockup && lockup.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' && lockup.contentId) {
          const metadata = lockup.metadata?.lockupMetadataViewModel || {};
          const rows = metadata.metadata?.contentMetadataViewModel?.metadataRows || [];
          const author = rows[0]?.metadataParts?.[0]?.text;
          return {
            videoId: String(lockup.contentId),
            title: textValue(metadata.title) || 'vídeo sem título',
            author: textValue(author)
          };
        }
        return null;
      };

      const continuationFrom = (items) => {
        if (!Array.isArray(items)) return '';
        for (let i = items.length - 1; i >= 0; i -= 1) {
          const item = items[i] || {};
          const oldToken = item.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
          const newToken = item.continuationItemViewModel?.continuationCommand?.innertubeCommand?.continuationCommand?.token
            || item.continuationItemViewModel?.continuationCommand?.token;
          if (oldToken || newToken) return String(oldToken || newToken);
        }
        return '';
      };

      const extractInitialPage = (response) => {
        const section = findFirst(response, (node) => node.itemSectionRenderer && Array.isArray(node.itemSectionRenderer.contents));
        if (!section) return { videos: [], continuation: '' };
        const sectionItems = section.itemSectionRenderer.contents;
        const list = sectionItems.find((item) => item && item.playlistVideoListRenderer)?.playlistVideoListRenderer?.contents || sectionItems;
        return {
          videos: list.map(videoFromRenderer).filter(Boolean),
          continuation: continuationFrom(list) || continuationFrom(sectionItems)
        };
      };

      const extractContinuationPage = (response) => {
        const action = findFirst(response, (node) => node.appendContinuationItemsAction && Array.isArray(node.appendContinuationItemsAction.continuationItems));
        let items = action?.appendContinuationItemsAction?.continuationItems || [];
        if (!items.length) {
          const continuation = findFirst(response, (node) => node.playlistVideoListContinuation && Array.isArray(node.playlistVideoListContinuation.contents));
          items = continuation?.playlistVideoListContinuation?.contents || [];
        }
        return { videos: items.map(videoFromRenderer).filter(Boolean), continuation: continuationFrom(items) };
      };

      try {
        const playlistPage = await requestText('https://www.youtube.com/playlist?list=' + encodeURIComponent(playlistId));
        const apiKey = playlistPage.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/)?.[1];
        const clientVersion = playlistPage.match(/"INNERTUBE_CONTEXT_CLIENT_VERSION"\s*:\s*"([^"]+)"/)?.[1] || '2.20261208.01.00';
        if (!apiKey) throw new Error('Não foi possível obter a chave pública da página do YouTube.');
        const initialData = parseAssignedJson(playlistPage, 'ytInitialData');
        const endpoint = 'https://www.youtube.com/youtubei/v1/browse?key=' + encodeURIComponent(apiKey) + '&prettyPrint=false';
        const context = { client: { clientName: 'WEB', clientVersion, hl: 'pt-BR', gl: 'BR' } };
        let response = await requestBrowse(endpoint, { context, browseId: 'VL' + playlistId });
        const firstPage = extractInitialPage(response);
        const allVideos = [];
        const seenIds = new Set();
        const appendVideos = (videos) => {
          videos.forEach((video) => {
            if (!video.videoId || seenIds.has(video.videoId)) return;
            seenIds.add(video.videoId);
            allVideos.push(video);
          });
        };
        appendVideos(firstPage.videos);
        let continuation = firstPage.continuation;
        const seenTokens = new Set();
        while (continuation) {
          if (seenTokens.has(continuation)) throw new Error('O YouTube repetiu o token de continuação.');
          seenTokens.add(continuation);
          response = await requestBrowse(endpoint, { context, continuation });
          const nextPage = extractContinuationPage(response);
          appendVideos(nextPage.videos);
          continuation = nextPage.continuation;
          if (!nextPage.videos.length && !continuation) break;
        }
        if (continuation) throw new Error('A importação não chegou ao fim da playlist; nenhum resultado parcial será salvo.');
        const metadata = findFirst(initialData || response, (node) => node.playlistMetadataRenderer)?.playlistMetadataRenderer;
        const pageTitle = document.createElement('div');
        pageTitle.innerHTML = playlistPage.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
        const title = textValue(metadata?.title) || pageTitle.textContent.replace(/\s*-\s*YouTube\s*$/i, '').trim() || 'Playlist do YouTube';
        if (!allVideos.length) throw new Error('O YouTube não retornou vídeos na estrutura esperada.');
        data = { title, author: '', videos: allVideos };
      } catch (error) {
        console.warn('[YouTube playlist import]', error);
        data = null;
      } finally {
        this.youtubeImportBusy = false;
      }

      if (!data) {
        SMA.toast('não consegui ler a playlist diretamente do YouTube. tente novamente mais tarde; nada foi alterado.', 'error');
        return;
      }
      const items = data.videos.map((video) => ({ title: String(video.title || 'vídeo sem título'), videoId: String(video.videoId || video.video_id || video.id || ''), author: String(video.author || data.author || '') })).filter((video) => video.videoId);
      if (!items.length) { SMA.toast('essa playlist não retornou vídeos para importar', 'error'); return; }
      const name = String(data.title || 'Playlist do YouTube').slice(0, 60);
      const existing = this.playlists.find((item) => item.youtubePlaylistId === playlistId);
      const playlist = existing || { id: 'youtube-' + playlistId, name, color: '#fbe6eb', coverMediaId: '', cover: '', trackIds: [], youtubeItems: [], youtubePlaylistId: playlistId };
      playlist.name = name;
      playlist.youtubePlaylistId = playlistId;
      const savedOfflineAudio = new Map((playlist.youtubeItems || []).filter((item) => item.offlineAudioId).map((item) => [item.videoId, item.offlineAudioId]));
      playlist.youtubeItems = items.map((item) => Object.assign({}, item, {
        offlineAudioId: savedOfflineAudio.get(item.videoId) || '',
        fileUrl: ''
      }));
      await this.loadPlaylistOfflineAudio();
      if (!existing) this.playlists.push(playlist);
      if (!this.persistPlaylists()) {
        if (!existing) this.playlists.pop();
        SMA.toast('não consegui salvar essa playlist no aparelho', 'error');
        return;
      }
      this.filter = 'playlists';
      this.activePlaylistId = null;
      SMA.selectAll('.filter-pill').forEach((pill) => pill.classList.toggle('active', pill.dataset.filter === 'playlists'));
      this.render();
      SMA.toast(items.length + ' vídeos importados para a biblioteca ♡');
    }

    playlistCards() {
      const self = this;
      return this.orderedPlaylists().map(function (playlist) {
        return {
          id: 'playlist-' + playlist.id,
          playlistId: playlist.id,
          title: playlist.name,
          category: 'playlists',
          isPlaylist: true,
          builtin: Boolean(playlist.builtin) || playlist.id === CORVO_SECO.id,
          color: playlist.color,
          trackIds: playlist.trackIds,
          youtubeItems: playlist.youtubeItems || [],
          cover: playlist.cover || self.coverFor(playlist.id),
          fileUrl: ''
        };
      });
    }

    visibleTracks() {
      if (this.activePlaylistId) {
        const playlist = this.playlists.find((item) => item.id === this.activePlaylistId);
        if (!playlist) return [];
        return playlist.trackIds
          .map((id) => this.tracks.find((track) => track.id === id))
          .filter(Boolean)
          .filter((track) => {
            if (!this.search) return true;
            const haystack = (track.title + ' ' + (track.artist || '') + ' ' + (CATEGORY_LABELS[track.category] || '')).toLowerCase();
            return haystack.indexOf(this.search) !== -1;
          });
      }

      let cards;
      if (this.filter === 'all' || this.filter === 'playlists') {
        // The opening library is a collection of folders/playlists, not a wall
        // of every individual meditation and audio file.
        cards = this.playlistCards();
      } else if (this.filter === 'avulsas') {
        cards = this.avulsas
          .map((id) => this.tracks.find((track) => track.id === id))
          .filter(Boolean);
      } else {
        cards = this.tracks.filter((track) => track.category === this.filter);
      }

      return cards.filter((track) => {
        const haystack = (track.title + ' ' + (track.artist || '') + ' ' + (CATEGORY_LABELS[track.category] || '')).toLowerCase();
        const matchesSearch = !this.search || haystack.indexOf(this.search) !== -1;
        return matchesSearch;
      });
    }

    render() {
      if (!this.grid) return;
      this.grid.textContent = '';
      const visible = this.visibleTracks();
      const playlist = this.activePlaylistId
        ? this.playlists.find((item) => item.id === this.activePlaylistId)
        : null;

      if (this.countLabel) {
        this.countLabel.textContent = visible.length + (visible.length === 1 ? ' item' : ' itens');
      }

      const reorderButton = SMA.select('#btn-reorder-library');
      if (reorderButton) {
        reorderButton.classList.toggle('active', this.reordering);
        reorderButton.setAttribute('aria-pressed', this.reordering ? 'true' : 'false');
      }

      if (this.context) {
        this.context.hidden = !playlist;
        if (playlist) {
          this.contextName.textContent = playlist.name;
          const totalItems = playlist.trackIds.length + (playlist.youtubeItems || []).length;
          this.contextCount.textContent = totalItems + (totalItems === 1 ? ' item' : ' itens');
        }
      }

      if (visible.length === 0 && !(playlist && playlist.youtubeItems && playlist.youtubeItems.length)) {
        this.grid.appendChild(this.emptyState(playlist
          ? 'essa playlist ainda não tem sons'
          : 'nada por aqui ainda ‧°'));
        return;
      }

      visible.forEach((track) => {
        this.grid.appendChild(this.buildCard(track, playlist));
      });

      if (playlist && Array.isArray(playlist.youtubeItems)) {
        playlist.youtubeItems.forEach((item) => {
          this.grid.appendChild(this.youtubeCard(playlist, item));
        });
      }
      this.markPlaying(this.player.current());
    }

    youtubeCard(playlist, item) {
      const self = this;
      const card = document.createElement('article');
      card.className = 'music-card youtube-import-card';
      card.dataset.id = 'youtube-' + item.videoId;

      const cover = document.createElement('div');
      cover.className = 'card-cover playlist-cover';
      const coverSource = item.coverUrl || (item.videoId ? 'https://i.ytimg.com/vi/' + encodeURIComponent(item.videoId) + '/hqdefault.jpg' : '');
      if (coverSource) {
        const image = document.createElement('img');
        image.className = 'cover-img';
        image.src = coverSource;
        image.alt = '';
        image.loading = 'lazy';
        image.addEventListener('error', function () {
          image.remove();
          cover.textContent = '▶';
        });
        cover.appendChild(image);
      } else {
        cover.textContent = '▶';
      }
      card.appendChild(cover);

      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent = item.title;
      title.title = item.title;
      card.appendChild(title);

      const subtitle = document.createElement('div');
      subtitle.className = 'card-sub';
      const dot = document.createElement('span');
      dot.className = 'card-dot';
      dot.style.backgroundColor = '#f2c4cf';
      const text = document.createElement('span');
      text.textContent = item.author || 'YouTube';
      text.title = text.textContent;
      subtitle.appendChild(dot);
      subtitle.appendChild(text);
      card.appendChild(subtitle);

      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'play-hover-btn';
      play.setAttribute('aria-label', 'abrir ' + item.title + ' no youtube');
      play.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
      play.addEventListener('click', function (event) {
        event.stopPropagation();
        self.openYoutubeItem(playlist, item);
      });
      card.appendChild(play);

      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'card-thumb';
      thumb.setAttribute('aria-label', 'trocar thumb de ' + item.title);
      thumb.title = 'trocar thumb';
      thumb.innerHTML = CARD_THUMB_ICON;
      thumb.addEventListener('click', function (event) {
        event.stopPropagation();
        self.pickCardCover(null, { playlist: playlist, item: item });
      });
      card.appendChild(thumb);

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'card-edit';
      edit.textContent = '✎';
      edit.setAttribute('aria-label', 'editar vídeo do YouTube');
      edit.title = 'editar nome, capa e abrir no YouTube';
      edit.addEventListener('click', function (event) {
        event.stopPropagation();
        self.openYoutubeItemEditor(playlist, item);
      });
      card.appendChild(edit);

      card.addEventListener('click', function () {
        self.openYoutubeItem(playlist, item);
      });

      return card;
    }

    openYoutubeItem(playlist, item) {
      if (!item || !item.videoId) return;
      window.open('https://www.youtube.com/watch?v=' + encodeURIComponent(item.videoId), '_blank', 'noopener');
    }

    openYoutubeItemEditor(playlist, item) {
      if (!item) return;
      const self = this;
      const previous = document.getElementById('youtube-item-editor');
      if (previous) previous.remove();
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop open';
      backdrop.id = 'youtube-item-editor';
      const box = document.createElement('div');
      box.className = 'modal-box';
      box.innerHTML = ''
        + '<h3 class="modal-title">Editar vídeo do YouTube</h3>'
        + '<p class="book-edit-hint">o nome e a capa aparecem na biblioteca. o play abre o vídeo no YouTube.</p>'
        + '<div class="form-group"><label for="youtube-item-title">Nome</label><input type="text" id="youtube-item-title" class="form-input" maxlength="140"></div>'
        + '<div class="form-group"><label for="youtube-item-author">Autor / canal</label><input type="text" id="youtube-item-author" class="form-input" maxlength="120"></div>'
        + '<div class="youtube-item-actions">'
        + '  <button type="button" class="btn-secondary" data-youtube-act="cover">✎ trocar capa</button>'
        + '  <button type="button" class="btn-secondary" data-youtube-act="open">abrir no YouTube</button>'
        + '</div>'
        + '<div class="modal-buttons">'
        + '  <button type="button" class="btn-secondary" data-youtube-act="cancel">Cancelar</button>'
        + '  <button type="button" class="btn-primary" data-youtube-act="save">Salvar</button>'
        + '</div>';
      backdrop.appendChild(box);
      document.body.appendChild(backdrop);
      const titleInput = box.querySelector('#youtube-item-title');
      const authorInput = box.querySelector('#youtube-item-author');
      if (titleInput) titleInput.value = item.title || '';
      if (authorInput) authorInput.value = item.author || '';
      const close = function () { backdrop.remove(); };
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) close();
      });
      box.addEventListener('click', function (event) {
        const action = event.target.closest('[data-youtube-act]')?.dataset.youtubeAct;
        if (!action) return;
        if (action === 'cancel') { close(); return; }
        if (action === 'open') { self.openYoutubeItem(playlist, item); return; }
        if (action === 'cover') {
          close();
          self.pickCardCover(null, { playlist: playlist, item: item });
          return;
        }
        if (action === 'save') {
          const title = titleInput ? titleInput.value.trim() : '';
          if (!title) {
            SMA.toast('dá um nome pro vídeo primeiro');
            titleInput?.focus();
            return;
          }
          item.title = title.slice(0, 140);
          item.author = authorInput ? authorInput.value.trim().slice(0, 120) : '';
          if (!self.persistPlaylists()) {
            SMA.toast('não consegui salvar esse vídeo. tente novamente', 'error');
            return;
          }
          close();
          self.render();
          SMA.toast('vídeo atualizado ♡');
        }
      });
      setTimeout(function () {
        if (titleInput) {
          titleInput.focus();
          titleInput.select();
        }
      }, 60);
    }

    emptyState(message) {
      const box = document.createElement('div');
      box.className = 'empty-state';
      box.innerHTML = '<div class="empty-icon">☾</div><p></p><span>importe um áudio ou crie uma playlist para começar</span>';
      box.querySelector('p').textContent = message;
      return box;
    }

    buildCard(track, playlistContext) {
      const self = this;
      const card = document.createElement('article');
      card.className = 'music-card' + (track.isPlaylist ? ' is-playlist' : '');
      card.dataset.id = track.id;
      if (this.player.current() && this.player.current().id === track.id) {
        card.classList.add('is-playing');
      }

      const cover = document.createElement('div');
      cover.className = 'card-cover';
      if (track.isPlaylist) {
        cover.classList.add('playlist-cover');
        cover.style.backgroundColor = track.color;
        if (track.cover && track.cover !== this.coverFor(track.playlistId)) {
          const image = document.createElement('img');
          image.className = 'cover-img';
          image.src = track.cover;
          image.alt = '';
          image.loading = 'lazy';
          cover.appendChild(image);
        } else {
          cover.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>';
        }
      } else {
        if (track.coverMediaType && track.coverMediaType.startsWith('video/')) {
          const video = document.createElement('video');
          video.className = 'cover-video';
          video.src = track.cover;
          video.muted = true;
          video.loop = true;
          video.autoplay = true;
          video.playsInline = true;
          video.setAttribute('aria-hidden', 'true');
          cover.appendChild(video);
        } else {
          const image = document.createElement('img');
          image.className = 'cover-img' + (track.usingDefaultCover ? ' is-default-icon' : '');
          image.src = track.cover;
          image.alt = '';
          image.loading = 'lazy';
          if (track.usingDefaultCover) cover.classList.add('is-default-art');
          cover.appendChild(image);
        }
      }
      card.appendChild(cover);

      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent = track.title;
      title.title = track.title;
      card.appendChild(title);

      const subtitle = document.createElement('div');
      subtitle.className = 'card-sub';
      const dot = document.createElement('span');
      dot.className = 'card-dot';
      dot.style.backgroundColor = track.color || '#a1a1aa';
      const text = document.createElement('span');
      const playlistItemCount = (track.trackIds || []).length + (track.youtubeItems || []).length;
      text.textContent = track.isPlaylist
        ? playlistItemCount + (playlistItemCount === 1 ? ' item' : ' itens')
        : (track.artist || 'áudio ‧ ' + (CATEGORY_LABELS[track.category] || track.category));
      text.title = text.textContent;
      subtitle.appendChild(dot);
      subtitle.appendChild(text);
      card.appendChild(subtitle);

      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'play-hover-btn';
      play.setAttribute('aria-label', track.isPlaylist ? 'tocar playlist' : 'tocar áudio');
      play.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
      play.addEventListener('click', function (event) {
        event.stopPropagation();
        if (track.isPlaylist) {
          self.playPlaylist(track.playlistId);
        } else {
          self.playTrack(track);
        }
      });
      card.appendChild(play);

      if (!track.isPlaylist) {
        const queueButton = document.createElement('button');
        queueButton.type = 'button';
        queueButton.className = 'card-queue-btn';
        queueButton.textContent = '+';
        queueButton.setAttribute('aria-label', 'adicionar ' + track.title + ' à fila');
        queueButton.title = 'adicionar à fila';
        queueButton.addEventListener('click', function (event) {
          event.stopPropagation();
          self.player.addToQueue(track);
          SMA.toast('adicionada à fila ♡');
        });
        card.appendChild(queueButton);
      }

      if (track.isPlaylist) {
        const editCover = document.createElement('button');
        editCover.type = 'button';
        editCover.className = 'card-edit';
        editCover.textContent = '✎';
        editCover.setAttribute('aria-label', 'trocar capa da playlist');
        editCover.addEventListener('click', function (event) {
          event.stopPropagation();
          if (!self.playlistCoverEditInput) return;
          self.playlistCoverEditInput.dataset.playlistId = track.playlistId;
          self.playlistCoverEditInput.click();
        });
        card.appendChild(editCover);
        if (!track.builtin) {
          const manage = document.createElement('button');
          manage.type = 'button';
          manage.className = 'card-edit playlist-manage';
          manage.textContent = '+';
          manage.setAttribute('aria-label', 'editar músicas da playlist');
          manage.title = 'editar nome e adicionar áudios';
          manage.addEventListener('click', function (event) {
            event.stopPropagation();
            self.openPlaylistModal(track.playlistId);
          });
          card.appendChild(manage);
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'card-remove';
          remove.setAttribute('aria-label', 'apagar playlist');
          remove.textContent = '×';
          remove.addEventListener('click', function (event) {
            event.stopPropagation();
            self.removePlaylist(track.playlistId);
          });
          card.appendChild(remove);
        }
        if (self.reordering) {
          const order = document.createElement('div');
          order.className = 'card-order';
          const ordered = self.orderedPlaylists();
          const position = ordered.findIndex(function (playlist) { return playlist.id === track.playlistId; });
          const up = document.createElement('button');
          up.type = 'button';
          up.className = 'card-order-btn';
          up.textContent = '↑';
          up.title = 'mover para cima';
          up.setAttribute('aria-label', 'mover ' + track.title + ' para cima');
          up.disabled = position <= 0;
          up.addEventListener('click', function (event) {
            event.stopPropagation();
            self.movePlaylist(track.playlistId, -1);
          });
          const down = document.createElement('button');
          down.type = 'button';
          down.className = 'card-order-btn';
          down.textContent = '↓';
          down.title = 'mover para baixo';
          down.setAttribute('aria-label', 'mover ' + track.title + ' para baixo');
          down.disabled = position < 0 || position >= ordered.length - 1;
          down.addEventListener('click', function (event) {
            event.stopPropagation();
            self.movePlaylist(track.playlistId, 1);
          });
          order.appendChild(up);
          order.appendChild(down);
          card.appendChild(order);
        }
      } else {
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'card-thumb';
        thumb.setAttribute('aria-label', 'trocar thumb de ' + track.title);
        thumb.title = 'trocar thumb';
        thumb.innerHTML = CARD_THUMB_ICON;
        thumb.addEventListener('click', function (event) {
          event.stopPropagation();
          self.pickCardCover(track);
        });
        card.appendChild(thumb);
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'card-edit';
        edit.setAttribute('aria-label', 'editar áudio e capa');
        edit.title = 'editar áudio, capa e nome';
        edit.textContent = '✎';
        edit.addEventListener('click', function (event) {
          event.stopPropagation();
          self.openTrackEditor(track);
        });
        card.appendChild(edit);
      }

      card.addEventListener('click', function () {
        if (self.reordering && track.isPlaylist) return;
        if (track.isPlaylist) {
          self.openPlaylist(track.playlistId);
        } else {
          self.playTrack(track);
        }
      });

      if (playlistContext) {
        card.classList.add('in-playlist');
      }

      return card;
    }

    playableQueue(track) {
      if (this.activePlaylistId) {
        return this.visibleTracks();
      }
      const visible = this.visibleTracks().filter((item) => !item.isPlaylist);
      if (visible.some((item) => item.id === track.id)) return visible;
      return this.tracks.filter((item) => !item.isPlaylist);
    }

    playTrack(track) {
      const queue = this.playableQueue(track);
      const index = queue.findIndex((item) => item.id === track.id);
      this.player.setQueue(queue, index < 0 ? 0 : index);
    }

    async downloadYoutubeAudio(playlist, item, button) {
      if (item.downloading) return;
      if (SMA.platform() !== 'android') {
        SMA.toast('o download direto do YouTube está disponível nesta versão de teste para Android', 'error');
        return;
      }
      item.downloading = true;
      button.disabled = true;
      button.textContent = 'Preparando…';
      let audioId = '';
      let stage = 'preparando o download';
      const previousId = item.offlineAudioId || '';
      const previousFileUrl = item.fileUrl || '';
      const previousFileName = item.fileName || '';
      const previousCoverId = item.coverMediaId || '';
      const previousCoverUrl = item.coverUrl || '';
      try {
        const plugins = window.Capacitor && window.Capacitor.Plugins;
        const nativeDownloader = plugins && plugins.YoutubeAudio;
        if (!nativeDownloader || typeof nativeDownloader.download !== 'function') {
          throw new Error('o mecanismo nativo de download não está disponível nesta build');
        }
        button.textContent = 'Extraindo áudio no aparelho…';
        stage = 'baixando no aparelho';
        const nativeResult = await nativeDownloader.download({ videoId: item.videoId });
        if (!nativeResult || !nativeResult.path) {
          throw new Error('o mecanismo nativo não retornou o arquivo baixado');
        }
        if (!window.Capacitor || typeof window.Capacitor.convertFileSrc !== 'function') {
          throw new Error('não consegui abrir o arquivo salvo no armazenamento do aparelho');
        }
        button.textContent = 'Salvando na biblioteca…';
        stage = 'lendo o arquivo salvo';
        const localUrl = window.Capacitor.convertFileSrc(nativeResult.path);
        const response = await fetch(localUrl);
        if (!response.ok) throw new Error('não consegui ler o áudio salvo no aparelho (' + response.status + ')');
        const blob = await response.blob();
        if (!blob || !blob.size) throw new Error('o arquivo de áudio baixado está vazio');
        const mimeType = blob.type || nativeResult.mimeType || 'audio/mp4';
        const extension = /\.([a-z0-9]+)$/i.exec(nativeResult.name || '')?.[1] || (mimeType.includes('webm') ? 'webm' : 'm4a');
        const safeTitle = String(item.title || 'audio').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 90) || 'audio';
        const file = new File([blob], safeTitle + '.' + extension, { type: mimeType });
        const totalBytes = blob.size;
        stage = 'salvando na biblioteca';
        audioId = await SMA.audioStore.put(file);
        const record = await SMA.audioStore.get(audioId);
        if (!record || !record.blob || record.size !== totalBytes) throw new Error('não foi possível confirmar o áudio salvo no aparelho');
        item.offlineAudioId = audioId;
        item.fileUrl = SMA.audioStore.url(audioId, record.blob);
        item.fileName = record.name || file.name;
        await this.saveYoutubeThumbnail(item);
        stage = 'salvando a playlist';
        if (!this.persistPlaylists()) throw new Error('não consegui salvar a playlist no aparelho');
        if (previousId && previousId !== audioId) await SMA.audioStore.remove(previousId);
        item.downloading = false;
        this.render();
        SMA.toast('áudio baixado e salvo para ouvir offline ♡');
      } catch (error) {
        item.offlineAudioId = previousId;
        item.fileUrl = previousFileUrl;
        item.fileName = previousFileName;
        if (item.coverMediaId && item.coverMediaId !== previousCoverId) {
          await SMA.audioStore.remove(item.coverMediaId).catch(() => {});
        }
        item.coverMediaId = previousCoverId;
        item.coverUrl = previousCoverUrl;
        if (audioId) await SMA.audioStore.remove(audioId).catch(() => {});
        item.downloading = false;
        button.disabled = false;
        button.textContent = previousFileUrl ? 'Ouvir offline' : 'Tentar baixar novamente';
        console.warn('[YouTube audio download]', stage, error);
        SMA.toast('não consegui baixar este áudio (' + stage + '): ' + (error && error.message ? error.message : 'falha de conexão'), 'error');
      }
    }

    playYoutubeItem(playlist, item) {
      const offlineItems = (playlist.youtubeItems || []).filter((entry) => entry.fileUrl);
      const queue = offlineItems.map((entry) => ({
        id: 'youtube-offline-' + entry.videoId,
        title: entry.title,
        artist: entry.author || 'áudio salvo neste aparelho',
        category: 'custom',
        fileUrl: entry.fileUrl,
        fileName: entry.fileName || '',
        cover: entry.coverUrl || playlist.cover || this.coverFor(playlist.id),
        isPlaylist: false
      }));
      const index = queue.findIndex((track) => track.id === 'youtube-offline-' + item.videoId);
      if (index < 0) {
        SMA.toast('adicione um arquivo de áudio para ouvir esta faixa offline');
        return;
      }
      this.player.setQueue(queue, index);
    }

    playPlaylist(playlistId) {
      const playlist = this.playlists.find((item) => item.id === playlistId);
      if (!playlist) return;
      const localTracks = playlist.trackIds
        .map((id) => this.tracks.find((track) => track.id === id))
        .filter(Boolean);
      const offlineItems = (playlist.youtubeItems || []).filter((item) => item.fileUrl);
      const youtubeTracks = offlineItems.map((item) => ({
        id: 'youtube-offline-' + item.videoId,
        title: item.title,
        artist: item.author || 'áudio salvo neste aparelho',
        category: 'custom',
        fileUrl: item.fileUrl,
        fileName: item.fileName || '',
        cover: item.coverUrl || playlist.cover || this.coverFor(playlist.id),
        isPlaylist: false
      }));
      const queue = localTracks.concat(youtubeTracks);
      if (queue.length === 0) {
        SMA.toast(playlist.youtubeItems?.length ? 'adicione arquivos de áudio para ouvir esta playlist offline' : 'essa playlist ainda está vazia');
        return;
      }
      this.player.setQueue(queue, 0);
      const unavailable = (playlist.youtubeItems || []).length - offlineItems.length;
      if (unavailable > 0) SMA.toast(queue.length + ' faixas disponíveis offline · ' + unavailable + ' ainda sem arquivo local');
    }

    playActivePlaylist() {
      if (this.activePlaylistId) this.playPlaylist(this.activePlaylistId);
    }

    openPlaylist(playlistId) {
      const playlist = this.playlists.find((item) => item.id === playlistId);
      if (!playlist) return;
      this.activePlaylistId = playlistId;
      this.filter = 'all';
      SMA.selectAll('.filter-pill').forEach(function (pill) {
        pill.classList.toggle('active', pill.dataset.filter === 'all');
      });
      this.render();
      if (this.grid) this.grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    closePlaylist() {
      this.activePlaylistId = null;
      this.render();
    }

    markPlaying(track) {
      if (!this.grid) return;
      SMA.selectAll('.music-card', this.grid).forEach(function (card) {
        card.classList.toggle('is-playing', Boolean(track && card.dataset.id === track.id));
      });
    }

    openPlaylistModal(playlistId) {
      const editing = playlistId ? this.playlists.find((item) => item.id === playlistId) : null;
      this.editingPlaylistId = editing ? editing.id : null;
      this.playlistName.value = editing ? editing.name : '';
      this.selectedColor = editing ? editing.color : '#e2ece0';
      const modalTitle = this.playlistModal.querySelector('.modal-title');
      const saveButton = SMA.select('#modal-save-playlist');
      if (modalTitle) modalTitle.textContent = editing ? 'Editar Playlist' : 'Nova Playlist';
      if (saveButton) saveButton.textContent = editing ? 'Salvar alterações' : 'Criar';
      this.playlistCoverDraft = null;
      if (this.playlistCoverUrl) URL.revokeObjectURL(this.playlistCoverUrl);
      this.playlistCoverUrl = '';
      const preview = SMA.select('#playlist-cover-preview');
      if (preview) preview.textContent = '';
      if (this.playlistCoverInput) this.playlistCoverInput.value = '';
      SMA.selectAll('.color-option').forEach((option) => {
        option.classList.toggle('selected', option.dataset.color === this.selectedColor);
      });
      this.renderPlaylistPicker(editing ? editing.trackIds : []);
      this.playlistModal.classList.add('open');
      setTimeout(() => this.playlistName.focus(), 50);
    }

    renderPlaylistPicker(selectedIds) {
      if (!this.playlistTracks) return;
      this.playlistTracks.textContent = '';
      if (this.tracks.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'picker-empty';
        empty.textContent = 'importe alguns áudios antes de montar uma playlist';
        this.playlistTracks.appendChild(empty);
        this.updatePlaylistHint();
        return;
      }
      this.tracks.forEach((track) => {
        const row = document.createElement('label');
        row.className = 'picker-row';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = track.id;
        checkbox.checked = Array.isArray(selectedIds) && selectedIds.includes(track.id);
        checkbox.addEventListener('change', () => this.updatePlaylistHint());
        const text = document.createElement('span');
        text.className = 'picker-title';
        text.textContent = track.title;
        const meta = document.createElement('span');
        meta.className = 'picker-meta';
        meta.textContent = CATEGORY_LABELS[track.category] || track.category;
        row.appendChild(checkbox);
        row.appendChild(text);
        row.appendChild(meta);
        this.playlistTracks.appendChild(row);
      });
      this.updatePlaylistHint();
    }

    updatePlaylistHint() {
      if (!this.playlistHint) return;
      const total = this.playlistTracks
        ? this.playlistTracks.querySelectorAll('input[type="checkbox"]:checked').length
        : 0;
      this.playlistHint.textContent = total + (total === 1 ? ' som selecionado' : ' sons selecionados');
    }

    async savePlaylist() {
      const name = this.playlistName.value.trim();
      if (!name) {
        SMA.toast('dá um nome pra playlist primeiro');
        this.playlistName.focus();
        return;
      }
      const trackIds = SMA.selectAll('input[type="checkbox"]:checked', this.playlistTracks)
        .map((input) => input.value);
      // Playlists may be created empty so users can add downloaded audio later.
      let coverMediaId = '';
      let coverUrl = '';
      if (this.playlistCoverDraft) {
        try {
          const prepared = await prepareCoverMedia(this.playlistCoverDraft);
          coverMediaId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
          coverUrl = SMA.audioStore.url(coverMediaId, prepared.blob);
        } catch (error) {
          if (coverMediaId) await SMA.audioStore.remove(coverMediaId).catch(function () {});
          SMA.toast('não consegui guardar a capa da playlist');
          return;
        }
      }
      const previous = this.editingPlaylistId
        ? this.playlists.find((item) => item.id === this.editingPlaylistId)
        : null;
      const previousState = previous ? Object.assign({}, previous) : null;
      const previousCoverId = previous ? previous.coverMediaId : '';
      if (previous) {
        previous.name = name.slice(0, 60);
        previous.color = this.selectedColor;
        previous.trackIds = trackIds;
        if (coverMediaId) {
          previous.coverMediaId = coverMediaId;
          previous.cover = coverUrl;
        }
      } else {
        const createdId = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7);
        this.playlists.push({
          id: createdId,
          name: name.slice(0, 60),
          color: this.selectedColor,
          coverMediaId: coverMediaId,
          cover: coverMediaId ? coverUrl : '',
          trackIds: trackIds
        });
        this.playlistOrder.push(createdId);
        this.persistPlaylistOrder();
      }
      if (!this.persistPlaylists()) {
        if (previous && previousState) Object.assign(previous, previousState);
        else {
          const removed = this.playlists.pop();
          if (removed) this.playlistOrder = this.playlistOrder.filter(function (id) { return id !== removed.id; });
        }
        if (coverMediaId) await SMA.audioStore.remove(coverMediaId);
        SMA.toast('não consegui salvar a playlist. tente novamente', 'error');
        return;
      }
      if (coverMediaId && previousCoverId && previousCoverId !== coverMediaId) {
        await SMA.audioStore.remove(previousCoverId).catch(function () {});
      }
      this.playlistModal.classList.remove('open');
      this.editingPlaylistId = null;
      this.filter = 'playlists';
      this.activePlaylistId = null;
      SMA.selectAll('.filter-pill').forEach(function (pill) {
        pill.classList.toggle('active', pill.dataset.filter === 'playlists');
      });
      this.render();
      SMA.toast(previous ? 'playlist atualizada ♡' : 'playlist criada ‧°');
    }

    async removePlaylist(playlistId) {
      const playlist = this.playlists.find((item) => item.id === playlistId);
      if (!playlist) return;
      if (!window.confirm('apagar a playlist "' + playlist.name + '"?')) return;
      const previous = this.playlists;
      this.playlists = this.playlists.filter((item) => item.id !== playlistId);
      if (!this.persistPlaylists()) {
        this.playlists = previous;
        SMA.toast('não consegui apagar a playlist. ela continua salva', 'error');
        return;
      }
      if (playlistId === CORVO_SECO.id) SMA.writeText('corvo_seco_hidden', '1');
      if (playlist.coverMediaId) await SMA.audioStore.remove(playlist.coverMediaId);
      if (this.playlistOrder.includes(playlistId)) {
        this.playlistOrder = this.playlistOrder.filter(function (id) { return id !== playlistId; });
        this.persistPlaylistOrder();
      }
      if (this.activePlaylistId === playlistId) this.activePlaylistId = null;
      this.render();
      SMA.toast('playlist apagada');
    }

    persistPlaylists() {
      const saved = this.playlists.map((playlist) => ({
        id: playlist.id,
        name: playlist.name,
        color: playlist.color,
        coverMediaId: playlist.coverMediaId || '',
        trackIds: playlist.trackIds,
        youtubePlaylistId: playlist.youtubePlaylistId || '',
        youtubeItems: (playlist.youtubeItems || []).map((item) => ({ title: item.title, videoId: item.videoId, author: item.author || '', offlineAudioId: item.offlineAudioId || '', fileName: item.fileName || '', coverMediaId: item.coverMediaId || '' }))
      }));
      return SMA.writeJSON('custom_playlists', saved);
    }

    findTrack(trackId) {
      return this.tracks.find(function (track) { return track.id === trackId; }) || null;
    }

    pickCardCover(track, youtubeTarget) {
      const self = this;
      if (!this.cardCoverInput) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*,.gif';
        input.hidden = true;
        input.id = 'card-cover-input';
        input.addEventListener('change', function (event) {
          const file = event.target.files && event.target.files[0];
          event.target.value = '';
          if (file) self.applyCardCover(file);
        });
        document.body.appendChild(input);
        this.cardCoverInput = input;
      }
      this.cardCoverTarget = { track: track || null, youtube: youtubeTarget || null };
      this.cardCoverInput.click();
    }

    async applyCardCover(file) {
      const target = this.cardCoverTarget;
      this.cardCoverTarget = null;
      if (!target || !file) return;
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
      if (!allowed.includes(file.type)) {
        SMA.toast('use uma imagem jpg, png, webp, gif ou avif');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        SMA.toast('a imagem precisa ter até 15 MB');
        return;
      }
      let coverId = '';
      let prepared = null;
      try {
        prepared = await prepareCoverMedia(file);
        coverId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
      } catch (error) {
        if (coverId) await SMA.audioStore.remove(coverId).catch(function () {});
        SMA.toast('não consegui salvar essa thumb. confira o espaço disponível.', 'error');
        return;
      }
      const coverUrl = SMA.audioStore.url(coverId, prepared.blob);
      if (target.youtube && target.youtube.item) {
        const item = target.youtube.item;
        const previousId = item.coverMediaId || '';
        item.coverMediaId = coverId;
        item.coverUrl = coverUrl;
        if (!this.persistPlaylists()) {
          item.coverMediaId = previousId;
          item.coverUrl = '';
          await SMA.audioStore.remove(coverId).catch(function () {});
          SMA.toast('não consegui salvar a thumb. tente novamente', 'error');
          return;
        }
        if (previousId && previousId !== coverId) await SMA.audioStore.remove(previousId).catch(function () {});
        this.render();
      } else if (target.track) {
        const track = target.track;
        const override = this.overrides[track.id] || {};
        const previousId = override.coverMediaId || track.coverMediaId || '';
        track.cover = coverUrl;
        track.coverMediaType = prepared.type;
        track.coverMediaId = coverId;
        track.usingDefaultCover = false;
        override.coverMediaId = coverId;
        override.coverMediaType = prepared.type;
        delete override.cover;
        this.overrides[track.id] = override;
        this.persistOverrides();
        if (previousId && previousId !== coverId) await SMA.audioStore.remove(previousId).catch(function () {});
        this.render();
      }
      SMA.toast('thumb atualizada ♡');
    }

    async saveYoutubeThumbnail(item) {
      if (!item || item.coverMediaId || !item.videoId) return;
      let coverId = '';
      try {
        const response = await fetch('https://i.ytimg.com/vi/' + encodeURIComponent(item.videoId) + '/hqdefault.jpg', { cache: 'force-cache' });
        if (!response.ok) return;
        const blob = await response.blob();
        if (!blob || !blob.size) return;
        const file = new File([blob], 'thumb-' + item.videoId + '.jpg', { type: blob.type || 'image/jpeg' });
        const prepared = await prepareCoverMedia(file);
        coverId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
        item.coverMediaId = coverId;
        item.coverUrl = SMA.audioStore.url(coverId, prepared.blob);
      } catch (error) {
        if (coverId) await SMA.audioStore.remove(coverId).catch(function () {});
      }
    }

    selectCoverMedia(file, kind) {
      const isVideo = kind === 'video';
      const allowed = isVideo
        ? ['video/mp4', 'video/webm']
        : ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
      const maxSize = isVideo ? 30 * 1024 * 1024 : 15 * 1024 * 1024;
      if (!allowed.includes(file.type)) {
        SMA.toast(isVideo ? 'use um vídeo MP4 ou WebM' : 'use uma imagem JPG, PNG, WebP, GIF ou AVIF');
        return;
      }
      if (file.size > maxSize) {
        SMA.toast(isVideo ? 'o vídeo precisa ter até 30 MB' : 'a imagem precisa ter até 15 MB');
        return;
      }
      this.clearCoverPreviewUrl();
      this.coverDraft = { file: file, type: file.type, name: file.name };
      this.coverPreviewUrl = URL.createObjectURL(file);
      this.renderCoverPreview(this.coverPreviewUrl, file.type);
    }

    clearCoverPreviewUrl() {
      if (this.coverPreviewUrl) URL.revokeObjectURL(this.coverPreviewUrl);
      this.coverPreviewUrl = '';
    }

    renderCoverPreview(source, type) {
      const container = SMA.select('#track-cover-preview');
      if (!container) return;
      container.textContent = '';
      const media = document.createElement(type && type.startsWith('video/') ? 'video' : 'img');
      if (media.tagName === 'VIDEO') {
        media.muted = true;
        media.loop = true;
        media.autoplay = true;
        media.playsInline = true;
      } else {
        media.alt = 'prévia da capa do áudio';
      }
      media.src = source;
      container.appendChild(media);
    }

    openTrackEditor(track) {
      if (!track) return;
      this.editingTrack = track;
      this.clearCoverPreviewUrl();
      this.coverDraft = null;
      this.pendingAudioId = '';
      this.pendingAudioName = '';
      const titleInput = SMA.select('#track-title-input');
      const artistInput = SMA.select('#track-artist-input');
      const preview = SMA.select('#track-cover-preview');
      const label = SMA.select('#track-file-label');
      const resetButton = SMA.select('#btn-track-reset');
      const avulsaInput = SMA.select('#track-avulsa-input');
      if (avulsaInput) avulsaInput.checked = this.avulsas.includes(track.id);
      if (titleInput) titleInput.value = track.title;
      if (artistInput) artistInput.value = track.artist || '';
      if (preview) this.renderCoverPreview(track.cover || this.defaultCover(track.category, track.id), track.coverMediaType || 'image/jpeg');
      if (label) {
        label.textContent = track.replaced
          ? 'áudio trocado por você'
          : (track.fileName || 'áudio do app');
      }
      if (resetButton) {
        resetButton.textContent = track.category === 'custom' ? 'Apagar áudio' : 'Restaurar padrão';
        resetButton.classList.toggle('danger', track.category === 'custom');
      }
      this.trackModal?.classList.add('open');
      setTimeout(function () {
        if (titleInput) titleInput.focus();
      }, 60);
    }

    closeTrackEditor() {
      this.editingTrack = null;
      this.clearCoverPreviewUrl();
      this.coverDraft = null;
      this.pendingAudioId = '';
      this.pendingAudioName = '';
      this.trackModal?.classList.remove('open');
    }

    async saveTrackEditor() {
      const track = this.editingTrack;
      if (!track) return;
      const titleInput = SMA.select('#track-title-input');
      const artistInput = SMA.select('#track-artist-input');
      const title = titleInput ? titleInput.value.trim() : '';
      const artist = artistInput ? artistInput.value.trim() : track.artist || '';
      const avulsaInput = SMA.select('#track-avulsa-input');
      if (avulsaInput) {
        this.avulsas = avulsaInput.checked ? Array.from(new Set(this.avulsas.concat(track.id))) : this.avulsas.filter((id) => id !== track.id);
        SMA.writeJSON(AVULSAS_KEY, this.avulsas);
      }
      const override = this.overrides[track.id] || {};
      if (title && title !== track.title) {
        track.title = title;
        override.title = title;
      }
      if (artist !== track.artist) {
        track.artist = artist;
        override.artist = artist;
      }
      if (this.coverDraft) {
        let coverId = '';
        try {
          const previousCoverId = override.coverMediaId || track.coverMediaId;
          const prepared = await prepareCoverMedia(this.coverDraft.file);
          coverId = await SMA.audioStore.put(prepared.blob, { kind: 'cover' });
          track.cover = SMA.audioStore.url(coverId, prepared.blob);
          track.coverMediaType = prepared.type;
          track.coverMediaId = coverId;
          track.usingDefaultCover = false;
          override.coverMediaId = coverId;
          override.coverMediaType = prepared.type;
          delete override.cover;
          if (previousCoverId && previousCoverId !== coverId) {
            await SMA.audioStore.remove(previousCoverId).catch(function () {});
          }
        } catch (error) {
          if (coverId) await SMA.audioStore.remove(coverId).catch(function () {});
          SMA.toast('não consegui salvar a mídia. confira o espaço disponível.', 'error');
          return;
        }
      }
      if (this.pendingAudioId) {
        const record = await SMA.audioStore.get(this.pendingAudioId);
        if (record && record.blob) {
          track.fileUrl = SMA.audioStore.url(this.pendingAudioId, record.blob);
          track.fileName = record.name || this.pendingAudioName;
          track.replaced = true;
          track.synth = false;
          track.failedUrl = '';
          override.fileId = this.pendingAudioId;
          override.title = track.title;
        }
      }
      this.overrides[track.id] = override;
      this.persistOverrides();
      this.render();
      this.closeTrackEditor();
      SMA.toast('áudio atualizado ‧°');
    }

    async resetTrackOverrides() {
      const track = this.editingTrack;
      if (!track) return;
      if (track.category === 'custom') {
        if (!window.confirm('apagar "' + track.title + '" da sua biblioteca?')) return;
        const override = this.overrides[track.id];
        if (override && override.fileId && override.fileId !== track.id) {
          await SMA.audioStore.remove(override.fileId);
        }
        if (override && override.coverMediaId) await SMA.audioStore.remove(override.coverMediaId);
        await SMA.audioStore.remove(track.id);
        delete this.overrides[track.id];
        this.persistOverrides();
        this.tracks = this.tracks.filter(function (item) { return item.id !== track.id; });
        if (this.player.current() && this.player.current().id === track.id) {
          this.player.pause();
        }
        this.closeTrackEditor();
        this.render();
        SMA.toast('áudio apagado');
        return;
      }
      const previousOverride = this.overrides[track.id];
      if (previousOverride && previousOverride.coverMediaId) await SMA.audioStore.remove(previousOverride.coverMediaId);
      if (previousOverride && previousOverride.fileId) {
        await SMA.audioStore.remove(previousOverride.fileId);
      }
      delete this.overrides[track.id];
      this.persistOverrides();
      track.title = track.originalTitle;
      track.artist = track.originalArtist || '';
      track.fileName = track.originalFileName;
      track.cover = track.originalCover || this.defaultCover(track.category, track.id);
      track.coverMediaType = '';
      track.coverMediaId = '';
      track.usingDefaultCover = Boolean(CATEGORY_COVERS[track.category]);
      track.fileUrl = track.originalFileUrl;
      track.replaced = false;
      track.synth = Boolean(track.originalSynth);
      track.failedUrl = '';
      this.closeTrackEditor();
      this.render();
      SMA.toast('voltou ao padrão');
    }

    async import() {
      if (SMA.platform() === 'desktop' && window.api) {
        try {
          const tracks = await window.api.selectAudioFolder();
          if (tracks && tracks.length) {
            this.addTracks(tracks);
          }
        } catch (error) {
          SMA.toast('não consegui abrir essa pasta');
        }
        return;
      }
      this.fileInput?.click();
    }

    async importFiles(files) {
      const audioFiles = files.filter((file) => file.type.startsWith('audio/') || AUDIO_FILES.test(file.name));
      if (audioFiles.length === 0) {
        SMA.toast('nenhum áudio encontrado');
        return;
      }
      const added = [];
      let linked = 0;
      for (const file of audioFiles) {
        const existing = this.tracks.find(function (track) {
          if (track.category === 'custom' || track.isPlaylist) return false;
          return track.fileName === file.name || track.originalFileName === file.name;
        });
        let id = null;
        try {
          id = await SMA.audioStore.put(file);
        } catch (error) {
          SMA.toast('não consegui salvar ' + file.name + '. o arquivo ficará de fora.', 'error');
          continue;
        }
        if (existing && id) {
          existing.fileUrl = SMA.audioStore.url(id, file);
          existing.fileName = file.name;
          existing.replaced = true;
          existing.synth = false;
          existing.failedUrl = '';
          this.overrides[existing.id] = Object.assign({}, this.overrides[existing.id], {
            fileId: id
          });
          linked += 1;
          continue;
        }
        added.push(this.decorate({
          id: id || 'session-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          title: this.cleanTitle(file.name),
          category: 'custom',
          fileName: file.name,
          imported: true,
          fileUrl: id ? SMA.audioStore.url(id, file) : URL.createObjectURL(file)
        }));
      }
      if (linked > 0) this.persistOverrides();
      if (added.length > 0) this.addTracks(added);
      else this.render();
      if (linked > 0 && added.length > 0) {
        SMA.toast(linked + ' conectados ‧ ' + added.length + ' novos');
      } else if (linked > 0) {
        SMA.toast(linked + (linked === 1 ? ' áudio conectado à biblioteca' : ' áudios conectados à biblioteca'));
      } else {
        SMA.toast(added.length + (added.length === 1 ? ' áudio adicionado' : ' áudios adicionados'));
      }
    }

    addTracks(tracks) {
      const known = new Set(this.tracks.map((track) => track.fileUrl || track.id));
      tracks.forEach((track) => {
        const decorated = this.decorate(track, this.tracks.length);
        if (known.has(decorated.fileUrl || decorated.id)) return;
        known.add(decorated.fileUrl || decorated.id);
        this.tracks.push(decorated);
      });
      this.render();
    }
  }

  SMA.Library = Library;
  SMA.prepareCover = prepareCoverMedia;
})();
